import { describe, expect, it } from "vitest";
import {
  allBookSections,
  bookChapters,
  chapterTerms
} from "../src/data/book";
import {
  bookSectionFormulaIds,
  bookSectionVisual
} from "../src/data/bookLearning";
import { libraryFormulaById } from "../src/content/libraryFormulas";
import { getGenericSceneSpec } from "../src/data/sceneSpecs";
import {
  glossaryChapters,
  glossaryTermById,
  glossaryTerms,
  searchGlossaryTerms
} from "../src/data/glossary";
import { scenes } from "../src/data/scenes";
import glossaryDetails from "../src/data/generated/glossary-details.json";
import { renderFormulaTex } from "../src/utils/formulaRender";

describe("book and glossary content", () => {
  it("covers all eleven chapters and 142 terms", () => {
    expect(bookChapters).toHaveLength(11);
    expect(glossaryChapters).toHaveLength(11);
    expect(glossaryTerms).toHaveLength(142);
    expect(new Set(glossaryTerms.map((term) => term.id)).size).toBe(142);
  });

  it("links every section to valid glossary terms", () => {
    const sectionIds = new Set<string>();
    for (const entry of allBookSections()) {
      expect(sectionIds.has(entry.section.id)).toBe(false);
      sectionIds.add(entry.section.id);
      for (const termId of entry.section.termIds) {
        expect(glossaryTermById.has(termId)).toBe(true);
      }
    }
    expect(sectionIds.size).toBe(54);
  });

  it("references every glossary term from the chapter learning path", () => {
    const referenced = new Set(
      bookChapters.flatMap((chapter) =>
        chapter.sections.flatMap((section) => section.termIds)
      )
    );
    expect(referenced.size).toBe(glossaryTerms.length);
  });

  it("gives every knowledge section a fixed chart and relevant formulas", () => {
    for (const { section } of allBookSections()) {
      const visual = bookSectionVisual(section.id);
      expect(visual, `${section.id} has no visual`).toBeDefined();
      if (!visual) {
        continue;
      }
      const spec = getGenericSceneSpec(visual.sceneId);
      const defaults = Object.fromEntries(
        spec.params.map((param) => [param.key, param.default])
      );
      const panels = spec.compute(defaults).panels;
      expect(
        visual.panelIndex,
        `${section.id} points to a missing panel`
      ).toBeLessThan(panels.length);

      const formulas = bookSectionFormulaIds(section.id);
      expect(formulas.length, `${section.id} has no formula`).toBeGreaterThan(0);
      for (const formulaId of formulas) {
        const formula = libraryFormulaById.get(formulaId);
        expect(formula, `${section.id}/${formulaId}`).toBeDefined();
        if (formula) {
          expect(() => renderFormulaTex(formula.tex, true)).not.toThrow();
        }
      }
    }
  });

  it("keeps every related scene id valid", () => {
    const sceneIds = new Set(scenes.map((scene) => scene.id));
    for (const term of glossaryTerms) {
      expect(term.relatedSceneIds.length).toBeGreaterThan(0);
      for (const sceneId of term.relatedSceneIds) {
        expect(sceneIds.has(sceneId)).toBe(true);
      }
    }
  });

  it("keeps chapter term groups aligned with the glossary", () => {
    for (const chapter of bookChapters) {
      const terms = chapterTerms(chapter.id);
      expect(terms.length).toBeGreaterThan(0);
      expect(terms).toEqual(glossaryChapters[chapter.number - 1]?.terms);
    }
  });

  it("searches glossary by Chinese title, English name and definition", () => {
    expect(searchGlossaryTerms("吉芬").some((term) => term.title.includes("吉芬"))).toBe(
      true
    );
    expect(
      searchGlossaryTerms("marginal utility").some((term) =>
        term.english.toLocaleLowerCase("en-US").includes("marginal utility")
      )
    ).toBe(true);
    expect(
      searchGlossaryTerms("外部性").some((term) => term.definition.includes("外部"))
    ).toBe(true);
  });

  it("provides long-form explanations for every glossary term", () => {
    expect(Object.keys(glossaryDetails)).toHaveLength(142);
    for (const term of glossaryTerms) {
      const detail = (
        glossaryDetails as Record<
          string,
          {
            overview: string[];
            textbook: string[];
            mechanism: string[];
            applications: string[];
            boundaries: string[];
            questions: string[];
          }
        >
      )[term.id];
      expect(detail).toBeTruthy();
      if (!detail) {
        continue;
      }
      expect(detail.overview.length).toBeGreaterThanOrEqual(2);
      expect(detail.textbook.length).toBeGreaterThanOrEqual(1);
      expect(detail.mechanism.length).toBeGreaterThanOrEqual(2);
      expect(detail.applications.length).toBeGreaterThanOrEqual(2);
      expect(detail.boundaries.length).toBeGreaterThanOrEqual(2);
      expect(detail.questions).toHaveLength(3);
      const totalLength = Object.values(detail).flat().join("").length;
      expect(totalLength).toBeGreaterThanOrEqual(1000);
    }
  });
});
