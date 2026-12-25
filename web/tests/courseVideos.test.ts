import { describe, expect, it } from "vitest";
import {
  courseVideos,
  courseVideosForChapter,
  formatVideoTime,
  loadCourseVideo,
  questionsForVideoNode,
  scenesForVideoNode,
  termsForVideoNode
} from "../src/data/courseVideos";
import { safeFormulaHtml } from "../src/utils/formulaRender";

describe("course video catalog", () => {
  it("loads all processed lessons", () => {
    expect(courseVideos).toHaveLength(36);
    expect(courseVideosForChapter("ch01")).toHaveLength(2);
    expect(courseVideosForChapter("ch02")).toHaveLength(3);
    expect(courseVideosForChapter("ch03")).toHaveLength(4);
    expect(courseVideosForChapter("ch04")).toHaveLength(3);
    expect(courseVideosForChapter("ch05")).toHaveLength(4);
    expect(courseVideosForChapter("ch06")).toHaveLength(6);
    expect(courseVideosForChapter("ch07")).toHaveLength(4);
    expect(courseVideosForChapter("ch08")).toHaveLength(4);
    expect(courseVideosForChapter("ch09")).toHaveLength(6);
    expect(new Set(courseVideos.map((video) => video.videoId)).size).toBe(36);
    expect(formatVideoTime(3725)).toBe("1:02:05");
  });

  it("keeps transcript nodes complete and contiguous", async () => {
    for (const summary of courseVideos) {
      const video = await loadCourseVideo(summary.videoId);
      expect(video).not.toBeNull();
      if (!video) {
        continue;
      }
      expect(video.nodes.length).toBe(summary.nodeCount);
      expect(video.segments.length).toBe(summary.segmentCount);
      expect(video.nodes[0]?.startSec).toBe(0);
      expect(video.nodes.at(-1)?.endSec).toBeCloseTo(
        summary.durationSec,
        1
      );
      for (let index = 1; index < video.nodes.length; index += 1) {
        expect(video.nodes[index].startSec).toBeCloseTo(
          video.nodes[index - 1].endSec,
          1
        );
      }
      for (const node of video.nodes) {
        expect(node.keyPoints.length).toBeGreaterThan(0);
        expect(node.sourceSegmentIds.length).toBeGreaterThan(0);
        expect(node.summary?.length ?? 0).toBeGreaterThan(30);
        for (const formula of node.formulaHints) {
          expect(safeFormulaHtml(formula.tex)).not.toContain(
            "formula-render-error"
          );
        }
      }
    }
  });

  it("resolves node terms, scenes and questions to real content", async () => {
    const video = await loadCourseVideo("micro-ch02-03");
    expect(video).not.toBeNull();
    if (!video) {
      return;
    }
    const taxNode = video.nodes.find((node) =>
      node.title.includes("对生产者征税")
    );
    expect(taxNode).toBeTruthy();
    if (!taxNode) {
      return;
    }
    expect(termsForVideoNode(taxNode).length).toBeGreaterThan(0);
    expect(
      termsForVideoNode(taxNode).some(
        (term) =>
          term.title.includes("税收归宿") ||
          term.aliases.includes("税收归宿")
      )
    ).toBe(true);
    expect(
      scenesForVideoNode(taxNode, video.video.chapterId).map(
        (scene) => scene.id
      )
    ).toContain("tax-incidence");
    expect(
      questionsForVideoNode(video, taxNode).length
    ).toBeGreaterThan(0);
  });
});
