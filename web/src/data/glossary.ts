import rawGlossary from "./generated/glossary.json";

export interface GlossaryTerm {
  id: string;
  number: number;
  title: string;
  english: string;
  definition: string;
  formulas: string[];
  emphasis: string[];
  aliases: string[];
  relatedSceneIds: string[];
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
}

export interface GlossaryTermDetail {
  overview: string[];
  textbook: string[];
  mechanism: string[];
  applications: string[];
  boundaries: string[];
  questions: string[];
}

export interface GlossaryChapter {
  id: string;
  number: number;
  title: string;
  coreThesis: string;
  terms: GlossaryTerm[];
}

interface RawTerm
  extends Omit<
    GlossaryTerm,
    "chapterId" | "chapterNumber" | "chapterTitle"
  > {}

interface RawChapter {
  id: string;
  number: number;
  title: string;
  coreThesis: string;
  terms: RawTerm[];
}

const raw = rawGlossary as {
  sourceTitle: string;
  sourceAuthor: string;
  chapters: RawChapter[];
};

export const glossarySourceTitle = raw.sourceTitle;
export const glossarySourceAuthor = raw.sourceAuthor;

export const glossaryChapters: GlossaryChapter[] = raw.chapters.map(
  (chapter) => ({
    ...chapter,
    terms: chapter.terms.map((term) => ({
      ...term,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title
    }))
  })
);

export const glossaryTerms = glossaryChapters.flatMap(
  (chapter) => chapter.terms
);

export const glossaryTermById = new Map(
  glossaryTerms.map((term) => [term.id, term] as const)
);

export const glossaryChapterById = new Map(
  glossaryChapters.map((chapter) => [chapter.id, chapter] as const)
);

export const glossaryTermsByChapter = new Map(
  glossaryChapters.map(
    (chapter) =>
      [
        chapter.id,
        chapter.terms
      ] as const
  )
);

export function termSearchText(term: GlossaryTerm): string {
  return [
    term.title,
    term.english,
    term.aliases.join(" "),
    term.definition,
    term.emphasis.join(" "),
    term.chapterTitle
  ]
    .join(" ")
    .toLocaleLowerCase("zh-CN");
}

export function searchGlossaryTerms(
  query: string,
  chapterId = "all"
): GlossaryTerm[] {
  const normalized = query.trim().toLocaleLowerCase("zh-CN");
  return glossaryTerms.filter((term) => {
    if (chapterId !== "all" && term.chapterId !== chapterId) {
      return false;
    }
    return !normalized || termSearchText(term).includes(normalized);
  });
}

export function relatedTermsFor(term: GlossaryTerm, limit = 4): GlossaryTerm[] {
  const chapter = glossaryChapterById.get(term.chapterId);
  if (!chapter) {
    return [];
  }
  const index = chapter.terms.findIndex((candidate) => candidate.id === term.id);
  return chapter.terms
    .filter((candidate) => candidate.id !== term.id)
    .sort((left, right) => {
      const leftDistance = Math.abs(
        chapter.terms.findIndex((candidate) => candidate.id === left.id) - index
      );
      const rightDistance = Math.abs(
        chapter.terms.findIndex((candidate) => candidate.id === right.id) - index
      );
      return leftDistance - rightDistance;
    })
    .slice(0, limit);
}

export function shortDefinition(term: GlossaryTerm, limit = 108): string {
  const firstSentence = term.definition.split(/(?<=[。；])/)[0] ?? term.definition;
  return firstSentence.length > limit
    ? `${firstSentence.slice(0, limit).trim()}`
    : firstSentence;
}
