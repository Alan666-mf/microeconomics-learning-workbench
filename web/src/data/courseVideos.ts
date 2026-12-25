import catalogRaw from "./generated/video-catalog.json";
import {
  glossaryTerms,
  type GlossaryTerm
} from "./glossary";
import {
  bankQuestions,
  getChapterQuestions,
  type BankQuestion
} from "./questions";
import { scenes, type SceneMeta } from "./scenes";

export interface VideoFormulaHint {
  plain: string;
  tex: string;
  meaning: string;
}

export interface VideoSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface VideoKnowledgeNode {
  id: string;
  startSec: number;
  endSec: number;
  title: string;
  summary?: string;
  keyPoints: string[];
  evidenceQuotes: string[];
  keywords: string[];
  termHints: string[];
  sceneHints: string[];
  questionHints: string[];
  formulaHints: VideoFormulaHint[];
  qaSuggestions: string[];
  sourceSegmentIds: string[];
}

export interface CourseVideo {
  schemaVersion: string;
  part: number;
  totalParts: number;
  video: {
    id: string;
    chapterId: string;
    chapterTitle: string;
    orderInChapter: number;
    title: string;
    sourceFile: string;
    durationSec: number;
    language: string;
    resolution: string;
    downloadAllowed: boolean;
    sourcePlatform: string;
    sourcePart: string;
  };
  segments: VideoSegment[];
  nodes: VideoKnowledgeNode[];
  quality: {
    coveredSeconds: number;
    uncoveredRanges: unknown[];
    overlapRanges: unknown[];
    warnings: string[];
  };
}

export interface CourseVideoSummary {
  videoId: string;
  chapterId: string;
  chapterTitle: string;
  orderInChapter: number;
  lesson: number;
  title: string;
  sourcePart: string;
  durationSec: number;
  nodeCount: number;
  segmentCount: number;
  nodeTitles: string[];
  keywords: string[];
}

const catalog = JSON.parse(
  JSON.stringify(catalogRaw)
    .replace(/\u2014/g, "，")
    .replace(/\u00b7/g, "、")
    .replace(/\u300c/g, "“")
    .replace(/\u300d/g, "”")
) as { videos: CourseVideoSummary[] };
const videoModules = import.meta.glob("./generated/videos/*.json") as Record<
  string,
  () => Promise<{ default: CourseVideo }>
>;

export const courseVideos = [...catalog.videos].sort(
  (left, right) =>
    left.chapterId.localeCompare(right.chapterId) ||
    left.orderInChapter - right.orderInChapter
);

const videoById = new Map(
  courseVideos.map((video) => [video.videoId, video] as const)
);

export function getCourseVideoSummary(
  videoId: string | undefined
): CourseVideoSummary | null {
  return videoId ? videoById.get(videoId) ?? null : null;
}

export function courseVideosForChapter(
  chapterId: string
): CourseVideoSummary[] {
  return courseVideos.filter((video) => video.chapterId === chapterId);
}

export function neighboringCourseVideos(videoId: string): {
  previous: CourseVideoSummary | null;
  next: CourseVideoSummary | null;
} {
  const index = courseVideos.findIndex((video) => video.videoId === videoId);
  return {
    previous: index > 0 ? courseVideos[index - 1] : null,
    next:
      index >= 0 && index < courseVideos.length - 1
        ? courseVideos[index + 1]
        : null
  };
}

export async function loadCourseVideo(
  videoId: string
): Promise<CourseVideo | null> {
  const importer = videoModules[`./generated/videos/${videoId}.json`];
  if (!importer) {
    return null;
  }
  const module = await importer();
  const sanitizeProse = (value: string) =>
    value
      .replace(/\u2014/g, "，")
      .replace(/\u00b7/g, "、")
      .replace(/\u300c/g, "“")
      .replace(/\u300d/g, "”");
  const raw = module.default;
  return {
    ...raw,
    video: {
      ...raw.video,
      title: sanitizeProse(raw.video.title),
      chapterTitle: sanitizeProse(raw.video.chapterTitle)
    },
    segments: raw.segments.map((segment) => ({
      ...segment,
      text: sanitizeProse(segment.text)
    })),
    nodes: raw.nodes.map((node) => ({
      ...node,
      title: sanitizeProse(node.title),
      summary: node.summary ? sanitizeProse(node.summary) : undefined,
      keyPoints: node.keyPoints.map(sanitizeProse),
      evidenceQuotes: node.evidenceQuotes.map(sanitizeProse),
      keywords: node.keywords.map(sanitizeProse),
      qaSuggestions: node.qaSuggestions.map(sanitizeProse),
      // Keep formulaHints.plain intact so multiplication dots (P·Q) are not corrupted
      formulaHints: node.formulaHints.map((hint) => ({
        ...hint,
        meaning: sanitizeProse(hint.meaning)
      }))
    }))
  };
}

export function courseVideoPath(videoId: string): string {
  const video = getCourseVideoSummary(videoId);
  return video
    ? `/book/${video.chapterId}/videos/${video.videoId}`
    : "/book";
}

const mediaBase =
  (import.meta.env.VITE_VIDEO_MEDIA_BASE as string | undefined)?.replace(
    /\/?$/,
    "/"
  ) ?? "/media/videos/";

export function courseVideoUrl(videoId: string): string {
  return `${mediaBase}${videoId}.mp4`;
}

export function formatVideoTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
    : `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function formatVideoDuration(seconds: number): string {
  const totalMinutes = Math.max(0, Math.round(Math.max(0, seconds) / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} 小时 ${minutes} 分` : `${minutes} 分钟`;
}

export function activeNodeAt(
  nodes: VideoKnowledgeNode[],
  currentTime: number
): VideoKnowledgeNode | null {
  if (!nodes.length) {
    return null;
  }
  const exact = nodes.find(
    (node) => currentTime >= node.startSec && currentTime < node.endSec
  );
  if (exact) {
    return exact;
  }
  if (currentTime < nodes[0].startSec) {
    return nodes[0];
  }
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    if (currentTime >= nodes[index].startSec) {
      return nodes[index];
    }
  }
  return nodes[0];
}

const sceneHintAliases: Array<[RegExp, string]> = [
  [/税收|税负|税楔/, "tax-incidence"],
  [/最高限价|最低限价|价格管制|支持价格/, "price-control"],
  [/弹性|总收益/, "elasticity-revenue"],
  [/消费者均衡|无差异|预算线|价格消费|收入消费/, "consumer-choice"],
  [/生产阶段|总产量|平均产量|边际产量/, "production-stages"],
  [/要素最优|等产量|等成本/, "isoquant"],
  [/短期成本|平均成本|边际成本/, "short-run-costs"],
  [/长期成本|包络/, "long-run-costs"],
  [/完全竞争/, "perfect-competition"],
  [/短期均衡图示|停产决策图示|无谓损失图示/, "perfect-competition"],
  [/长期供给|行业供求图/, "long-run-entry-exit"],
  [/厂商平均成本曲线/, "long-run-costs"],
  [/两类需求曲线|主观需求曲线|客观需求曲线/, "monopolistic-competition"],
  [/价格领导模型/, "cournot"],
  [/要素需求曲线图|劳动供给曲线|经济租图示/, "factor-market"],
  [/生产可能性曲线|生产可能性边界/, "ppf"],
  [/垄断竞争/, "monopolistic-competition"],
  [/垄断|价格歧视/, "monopoly"],
  [/古诺|寡头/, "cournot"],
  [/洛伦兹|基尼/, "lorenz-gini"],
  [/埃奇沃思|埃奇沃斯|契约曲线/, "edgeworth-box"],
  [/支付矩阵|纳什|囚徒/, "payoff-matrix"],
  [/混合策略|随机/, "mixed-strategy"],
  [/外部性|庇古/, "externality"],
  [/公共物品|搭便车/, "public-goods"],
  [/正外部性|补贴/, "positive-externality"],
  [/供求|均衡价格|需求变动|供给变动|市场均衡/, "market-equilibrium"]
];

const termHintAliases: Record<string, string[]> = {
  资源配置: ["选择与四大基本问题"],
  市场机制: ["看不见的手与市场失灵"],
  市场价格: ["均衡价格与均衡数量（市场出清）"],
  需求价格弹性: ["需求的价格弹性"],
  需求收入弹性: ["需求的收入弹性与恩格尔定律"],
  需求交叉价格弹性: ["需求的交叉价格弹性"],
  供给价格弹性: ["供给的价格弹性"],
  供给曲线的移动: ["供给量的变动 vs 供给的变动"],
  市场均衡: ["均衡、局部均衡与一般均衡"],
  间接干预: ["最高限价与最低限价"],
  直接税: ["短边决定原则与从量税楔子"],
  间接税: ["短边决定原则与从量税楔子"],
  销售税: ["短边决定原则与从量税楔子"],
  增值税: ["短边决定原则与从量税楔子"],
  现金补贴: ["预算线与预算可行集"],
  实物补贴: ["预算线与预算可行集"],
  效用水平: ["效用与基数/序数效用论"],
  可变成本: ["短期成本七大概念"],
  固定成本: ["短期成本七大概念"],
  总成本: ["短期成本七大概念"],
  平均可变成本: ["短期成本七大概念"],
  平均固定成本: ["短期成本七大概念"],
  短期平均成本: ["短期成本七大概念"],
  平均总成本: ["短期成本七大概念"],
  边际成本: ["短期成本七大概念"],
  长期平均成本: ["长期成本与包络线"],
  规模经济: ["内在经济与内在不经济"],
  规模不经济: ["内在经济与内在不经济"],
  定价权: ["市场、行业与四大市场类型"],
  垄断性: ["市场、行业与四大市场类型"],
  税收负担: ["税收归宿"],
  税收收入: ["税收归宿"],
  含税价格: ["税收归宿"],
  不含税价格: ["税收归宿"],
  法定纳税人: ["税收归宿"],
  法定归宿: ["税收归宿"],
  最终归宿: ["税收归宿"],
  支持价格: ["最低限价"],
  供不应求: ["短缺"],
  供过于求: ["过剩"],
  薄利多销: ["需求价格弹性", "总收益"],
  谷贱伤农: ["需求价格弹性", "总收益"],
  垄断定价: ["勒纳指数", "垄断"],
  单位货币边际效用: ["消费者均衡"],
  长期均衡点: ["完全竞争长期均衡"],
  短期均衡点: ["利润最大化条件"],
  成本不变行业: ["三类行业的长期供给曲线"],
  停产决策: ["收支相抵点与停止营业点"],
  两害相比取其轻: ["收支相抵点与停止营业点"],
  利润方程: ["利润最大化条件"],
  主观需求曲线: ["d 曲线与 D 曲线"],
  客观需求曲线: ["d 曲线与 D 曲线"],
  市场份额: ["垄断竞争市场与生产集团"],
  短期均衡: ["垄断竞争市场与生产集团"],
  寡头垄断市场: ["寡头（垄断）市场"],
  寡头模型: ["寡头（垄断）市场"],
  价格领导模型: ["斯塔克伯格模型与价格领导"],
  追随者: ["斯塔克伯格模型与价格领导"],
  产量领导者: ["斯塔克伯格模型与价格领导"],
  埃奇沃斯盒状图: ["埃奇渥斯盒状图与契约曲线"],
  帕累托最优点: ["帕累托标准、改进与最优状态"],
  外部性: ["看不见的手与市场失灵"],
  正外部性: ["看不见的手与市场失灵"],
  负外部性: ["看不见的手与市场失灵"],
  社会利益: ["看不见的手与市场失灵"],
  私人利益: ["看不见的手与市场失灵"],
  公共品: ["排他性与竞用性（物品四分类）"],
  非排他性: ["排他性与竞用性（物品四分类）"],
  非竞争性: ["排他性与竞用性（物品四分类）"],
  免费搭车: ["“搭便车者”与成本-收益分析"]
};

export function scenesForVideoNode(
  node: VideoKnowledgeNode,
  chapterId: string
): SceneMeta[] {
  const result = new Map<string, SceneMeta>();
  for (const hint of node.sceneHints) {
    const direct = scenes.find(
      (scene) =>
        scene.id === hint ||
        scene.title === hint ||
        scene.shortTitle === hint ||
        scene.concepts.includes(hint)
    );
    if (direct) {
      result.set(direct.id, direct);
      continue;
    }
    for (const [pattern, sceneId] of sceneHintAliases) {
      if (pattern.test(hint)) {
        const scene = scenes.find((candidate) => candidate.id === sceneId);
        if (scene) {
          result.set(scene.id, scene);
        }
        break;
      }
    }
  }
  if (!result.size) {
    const fallback = scenes.find(
      (scene) => scene.chapterId === chapterId && scene.flagship
    );
    if (fallback && node.termHints.length) {
      result.set(fallback.id, fallback);
    }
  }
  return Array.from(result.values()).slice(0, 3);
}

export function termsForVideoNode(node: VideoKnowledgeNode): GlossaryTerm[] {
  const result = new Map<string, GlossaryTerm>();
  for (const hint of node.termHints) {
    const targets = [hint, ...(termHintAliases[hint] ?? [])];
    for (const target of targets) {
      const normalized = target.trim().toLocaleLowerCase("zh-CN");
      const term = glossaryTerms.find((candidate) => {
        const aliases = candidate.aliases.map((alias) =>
          alias.toLocaleLowerCase("zh-CN")
        );
        const title = candidate.title.toLocaleLowerCase("zh-CN");
        return (
          title === normalized ||
          aliases.includes(normalized) ||
          title.includes(normalized) ||
          normalized.includes(title)
        );
      });
      if (term) {
        result.set(term.id, term);
      }
    }
  }
  return Array.from(result.values()).slice(0, 10);
}

const genericQuestionWords =
  /计算|判断|理解|分析|问题|含义|概念|方法|公式|应用|推导|比较|关系|选择|区分/g;

export function questionsForVideoNode(
  video: CourseVideo,
  node: VideoKnowledgeNode,
  limit = 3
): BankQuestion[] {
  const hints = [
    ...node.termHints,
    ...node.questionHints.map((hint) =>
      hint.replace(genericQuestionWords, "").trim()
    )
  ].filter((hint) => hint.length >= 2);
  const scoreQuestions = (questions: BankQuestion[]) =>
    questions
      .map((question) => {
        const searchable = [
          question.stem,
          question.explanation,
          ...question.topics
        ]
          .join(" ")
          .toLocaleLowerCase("zh-CN");
        let score = 0;
        for (const hint of hints) {
          if (searchable.includes(hint.toLocaleLowerCase("zh-CN"))) {
            score += node.termHints.includes(hint) ? 4 : 2;
          }
        }
        for (const topic of question.topics) {
          if (
            node.keywords.some((keyword) =>
              topic.includes(keyword) || keyword.includes(topic)
            )
          ) {
            score += 2;
          }
        }
        return { question, score };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score);

  const chapterQuestions = getChapterQuestions(video.video.chapterId);
  const chapterMatches = scoreQuestions(chapterQuestions);
  if (chapterMatches.length) {
    return chapterMatches.slice(0, limit).map((item) => item.question);
  }

  const crossChapterMatches = scoreQuestions(
    bankQuestions.filter(
      (question) => question.chapterId !== video.video.chapterId
    )
  );
  if (crossChapterMatches.length) {
    return crossChapterMatches.slice(0, limit).map((item) => item.question);
  }

  return chapterQuestions
    .filter(
      (question) => question.type === "single" || question.type === "judge"
    )
    .slice(0, limit);
}
