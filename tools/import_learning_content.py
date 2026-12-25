from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path

from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph


ROOT = Path(__file__).resolve().parents[1]
SOURCE = (
    Path.home()
    / "Downloads"
    / "微观经济学学习工作台（高鸿业微观·知识点+图形+公式+题库）.docx"
)
OUTPUT = ROOT / "web" / "src" / "data" / "generated" / "content-catalog.json"

CHAPTER_RE = re.compile(r"^▍?\s*第\s*(\d+)\s*章\s*[　 ]*(.+)$")
QUESTION_RE = re.compile(r"^(\d+)[.．、]\s*(.+)$")
FORMULA_RE = re.compile(r"^\((\d+)-(\d+)\)\s*(.+)$")
OPTION_RE = re.compile(r"(?<![A-Za-z])([A-D])[.．]\s*")
JUDGE_SYMBOLS = {"√": True, "✓": True, "✕": False, "×": False, "✗": False}

TYPE_KEYS = {
    "名词解释": "term",
    "单项选择": "single",
    "判断题": "judge",
    "简答题": "short",
    "计算题": "calculation",
}

CHAPTER_ACCENTS = [
    ("#476d8b", "#e7eef3"),
    ("#2f6fa7", "#e3eef7"),
    ("#bb5b43", "#f2ddd6"),
    ("#7e6832", "#f3ecd9"),
    ("#8c5e35", "#f2e6d9"),
    ("#34715f", "#e2efe9"),
    ("#1f6b58", "#dcece6"),
    ("#6d53a5", "#e9e1f4"),
    ("#526b73", "#e7eef0"),
    ("#7b5b3d", "#efe5da"),
    ("#9a4c3b", "#f4e1dc"),
]


@dataclass
class Block:
    kind: str
    text: str = ""
    raw_text: str = ""
    rows: list[list[str]] = field(default_factory=list)
    style: str = ""


@dataclass
class Chapter:
    id: str
    number: int
    title: str
    short_title: str
    mainline: str
    accent: str
    accent_soft: str
    concepts: list[dict[str, str]] = field(default_factory=list)
    formulas: list[dict[str, str]] = field(default_factory=list)
    figures: list[dict[str, str]] = field(default_factory=list)
    pitfalls: list[dict[str, str]] = field(default_factory=list)
    exam_hint: str = ""


def clean_text(value: str) -> str:
    value = value.replace("\u00a0", " ").replace("\u3000", " ")
    return re.sub(r"\s+", " ", value).strip()


def safe_title(value: str) -> str:
    return re.sub(r"^▍\s*", "", clean_text(value))


def iter_blocks(document: Document) -> list[Block]:
    blocks: list[Block] = []
    for child in document.element.body.iterchildren():
        tag = child.tag.rsplit("}", 1)[-1]
        if tag == "p":
            paragraph = Paragraph(child, document)
            text = clean_text(paragraph.text)
            if text:
                blocks.append(
                    Block(
                        kind="paragraph",
                        text=text,
                        raw_text=paragraph.text,
                        style=paragraph.style.name if paragraph.style else "",
                    )
                )
        elif tag == "tbl":
            table = Table(child, document)
            rows = [
                [clean_text(cell.text) for cell in row.cells]
                for row in table.rows
            ]
            blocks.append(Block(kind="table", rows=rows))
    return blocks


def split_options(text: str) -> list[dict[str, str]]:
    matches = list(OPTION_RE.finditer(text))
    if len(matches) < 2:
        return []

    options: list[dict[str, str]] = []
    for index, match in enumerate(matches):
        start = match.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        options.append(
            {
                "key": match.group(1),
                "text": clean_text(text[start:end]),
            }
        )
    return options


def answer_payload(text: str) -> tuple[str, str]:
    match = re.match(r"^答[：:]\s*(.+)$", text)
    if not match:
        return "", text

    body = clean_text(match.group(1))
    parts = body.split(" ", 1)
    answer = parts[0].strip()
    explanation = clean_text(parts[1]) if len(parts) > 1 else ""
    return answer, explanation


def parse_questions(blocks: list[Block]) -> list[dict[str, object]]:
    questions: list[dict[str, object]] = []
    in_question_bank = False
    chapter_number = 0
    chapter_title = ""
    question_type = ""
    counters: dict[tuple[int, str], int] = {}
    current: dict[str, object] | None = None

    for block in blocks:
        if block.kind != "paragraph":
            continue

        text = block.text
        if block.style == "Heading 1" and "第四部分" in text:
            in_question_bank = True
            continue
        if block.style == "Heading 1" and "第五部分" in text:
            in_question_bank = False
            continue
        if not in_question_bank:
            continue

        chapter_match = CHAPTER_RE.match(text)
        if block.style == "Heading 2" and chapter_match:
            chapter_number = int(chapter_match.group(1))
            chapter_title = safe_title(chapter_match.group(2))
            question_type = ""
            current = None
            continue

        if block.style == "Heading 3":
            stripped = re.sub(r"^[一二三四五]、", "", text)
            question_type = TYPE_KEYS.get(stripped, "")
            current = None
            continue

        if not chapter_number or not question_type:
            continue

        match = QUESTION_RE.match(text)
        if not match:
            if current is not None:
                current["source_texts"].append(text)
            continue

        counters[(chapter_number, question_type)] = (
            counters.get((chapter_number, question_type), 0) + 1
        )
        number = counters[(chapter_number, question_type)]
        question_id = f"ch{chapter_number:02d}-{question_type}-{number:02d}"
        current = {
            "id": question_id,
            "chapter_number": chapter_number,
            "chapter_title": chapter_title,
            "type": question_type,
            "number": number,
            "stem": clean_text(match.group(2)),
            "options": [],
            "answer": "",
            "answer_text": "",
            "explanation": "",
            "source_texts": [],
        }
        questions.append(current)

    for question in questions:
        raw_blocks = list(question["source_texts"])
        question_type = str(question["type"])
        if question_type == "single":
            option_text = next(
                (item for item in raw_blocks if len(split_options(item)) >= 2),
                "",
            )
            answer_block = next(
                (item for item in raw_blocks if item.startswith("答：")),
                "",
            )
            question["options"] = split_options(option_text)
            answer, explanation = answer_payload(answer_block)
            question["answer"] = answer
            question["answer_text"] = answer
            question["explanation"] = explanation
        elif question_type == "judge":
            answer_block = next(
                (item for item in raw_blocks if item.startswith("答：")),
                "",
            )
            answer, explanation = answer_payload(answer_block)
            symbol = answer[:1]
            if symbol in JUDGE_SYMBOLS:
                question["answer"] = JUDGE_SYMBOLS[symbol]
                question["answer_text"] = "正确" if JUDGE_SYMBOLS[symbol] else "错误"
            else:
                question["answer"] = None
                question["answer_text"] = answer
            question["explanation"] = explanation
        else:
            answer_blocks = [
                re.sub(r"^答[：:]?\s*", "", item)
                for item in raw_blocks
                if item.startswith("答：") or item.startswith("解：")
            ]
            if not answer_blocks:
                answer_blocks = [
                    item for item in raw_blocks if not QUESTION_RE.match(item)
                ]
            answer_text = "\n".join(answer_blocks).strip()
            question["answer"] = answer_text
            question["answer_text"] = answer_text
            question["explanation"] = answer_text

        question.pop("source_texts", None)
        question.pop("chapter_title", None)

    return questions


def parse_chapters(blocks: list[Block]) -> list[Chapter]:
    chapters: list[Chapter] = []
    current: Chapter | None = None
    section = ""
    concept_rows_seen = set()
    in_knowledge_section = False

    for block in blocks:
        if block.kind == "paragraph" and block.style == "Heading 1":
            if "第二部分" in block.text:
                in_knowledge_section = True
                continue
            if "第三部分" in block.text:
                in_knowledge_section = False
                current = None
                continue

        if not in_knowledge_section:
            continue

        if block.kind == "table":
            if current is not None and section == "核心概念" and block.rows:
                key = json.dumps(block.rows, ensure_ascii=False)
                if key not in concept_rows_seen:
                    concept_rows_seen.add(key)
                    for row in block.rows[1:]:
                        if len(row) < 2 or not row[0]:
                            continue
                        current.concepts.append(
                            {
                                "term": row[0],
                                "definition": row[1],
                                "hint": row[2] if len(row) > 2 else "",
                            }
                        )
            continue

        text = block.text
        if block.style == "Heading 2":
            match = CHAPTER_RE.match(text)
            if match:
                number = int(match.group(1))
                accent, accent_soft = CHAPTER_ACCENTS[number - 1]
                title = safe_title(match.group(2))
                current = Chapter(
                    id=f"ch{number:02d}",
                    number=number,
                    title=title,
                    short_title=title,
                    mainline="",
                    accent=accent,
                    accent_soft=accent_soft,
                )
                chapters.append(current)
                section = ""
                continue

        if current is None:
            continue

        if text.startswith("本章主线"):
            current.mainline = clean_text(re.sub(r"^本章主线\s*", "", text))
            continue

        if block.style == "Heading 3":
            section = text
            continue

        formula_match = FORMULA_RE.match(text)
        if formula_match and "公式" in section:
            chapter_number = int(formula_match.group(1))
            formula_number = int(formula_match.group(2))
            formula_id = f"{chapter_number}-{formula_number}"
            raw_rest = re.sub(
                r"^\(\d+-\d+\)[\s\u3000]*",
                "",
                block.raw_text,
            ).strip()
            pieces = re.split(r"[\s\u3000]{2,}", raw_rest, maxsplit=1)
            expression = clean_text(pieces[0])
            note = clean_text(pieces[1]) if len(pieces) > 1 else ""
            current.formulas.append(
                {
                    "id": formula_id,
                    "chapter": current.id,
                    "expression": expression,
                    "note": note,
                }
            )
            continue

        if text.startswith("图 ") and "图形" in section:
            current.figures.append({"title": text})
            continue

        if text.startswith("✕") and "易错" in section:
            current.pitfalls.append(
                {
                    "id": f"m-{current.number:02d}-{len(current.pitfalls) + 1:02d}",
                    "text": clean_text(text.lstrip("✕ ")),
                }
            )
            continue

        if text.startswith("考点提示"):
            current.exam_hint = clean_text(re.sub(r"^考点提示\s*", "", text))

    return chapters


def apply_content_corrections(chapters: list[Chapter], questions: list[dict[str, object]]) -> None:
    for chapter in chapters:
        for concept in chapter.concepts:
            if concept["term"] == "占优策略":
                concept["hint"] = (
                    "若存在严格占优策略均衡，则它是唯一的；很多博弈不存在占优策略均衡。"
                )
            if concept["term"] == "寡头与古诺模型":
                concept["definition"] = (
                    "少数厂商相互依存。在线性反需求、边际成本恒定且无固定成本的对称双寡头模型中，"
                    "各厂商生产市场容量的 1/3。"
                )
        for pitfall in chapter.pitfalls:
            if "正常商品" in pitfall["text"] and "供给定律" in pitfall["text"]:
                pitfall["text"] = (
                    "认为价格越高，供给量一定越大。供给定律要求其他条件不变，"
                    "并需注意劳动供给在工资足够高后可能向后弯曲。"
                )

    for question in questions:
        text = str(question["stem"])
        if "占优策略均衡一定存在且唯一" in text:
            question["answer"] = False
            question["answer_text"] = "错误"
            question["explanation"] = (
                "严格占优策略均衡在存在时唯一，但很多博弈没有占优策略均衡。"
            )
        if "重复博弈中合作更容易实现" in text:
            question["answer"] = False
            question["answer_text"] = "错误"
            question["explanation"] = (
                "有限期且期限公开的囚徒困境会因逆向归纳而难以维持合作。"
                "合作通常需要无限期、终止概率不确定、声誉或触发策略等条件。"
            )


def main() -> None:
    document = Document(SOURCE)
    blocks = iter_blocks(document)
    chapters = parse_chapters(blocks)
    questions = parse_questions(blocks)
    apply_content_corrections(chapters, questions)

    question_type_counts: dict[str, int] = {}
    for question in questions:
        key = str(question["type"])
        question_type_counts[key] = question_type_counts.get(key, 0) + 1

    payload = {
        "source": SOURCE.name,
        "chapterCount": len(chapters),
        "formulaCount": sum(len(chapter.formulas) for chapter in chapters),
        "questionCount": len(questions),
        "questionTypeCounts": question_type_counts,
        "chapters": [asdict(chapter) for chapter in chapters],
        "questions": questions,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    serialized = (
        serialized.replace("\u2014", "，")
        .replace("\u00b7", "×")
        .replace("\u300c", "“")
        .replace("\u300d", "”")
    )
    OUTPUT.write_text(
        serialized,
        encoding="utf-8",
    )
    print(json.dumps(
        {
            "output": str(OUTPUT),
            "chapters": len(chapters),
            "formulas": payload["formulaCount"],
            "questions": len(questions),
            "questionTypeCounts": question_type_counts,
        },
        ensure_ascii=False,
        indent=2,
    ))


if __name__ == "__main__":
    main()
