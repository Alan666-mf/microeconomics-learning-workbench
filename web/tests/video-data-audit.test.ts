import { describe, expect, it } from "vitest";
import {
  courseVideos,
  loadCourseVideo,
  questionsForVideoNode,
  scenesForVideoNode,
  termsForVideoNode
} from "../src/data/courseVideos";

describe("course video reference audit", () => {
  it("resolves node terms, scenes and questions", async () => {
    const missingTerms: string[] = [];
    const missingScenes: string[] = [];
    const missingQuestions: string[] = [];

    for (const summary of courseVideos) {
      const video = await loadCourseVideo(summary.videoId);
      if (!video) {
        continue;
      }
      for (const node of video.nodes) {
        const label = `${video.video.id}/${node.id}/${node.title}`;
        if (node.termHints.length && !termsForVideoNode(node).length) {
          missingTerms.push(label);
        }
        if (
          node.sceneHints.length &&
          !scenesForVideoNode(node, video.video.chapterId).length
        ) {
          missingScenes.push(label);
        }
        if (
          node.questionHints.length &&
          !questionsForVideoNode(video, node, 1).length
        ) {
          missingQuestions.push(label);
        }
      }
    }

    expect({
      missingTerms,
      missingScenes,
      missingQuestions
    }).toEqual({
      missingTerms: [],
      missingScenes: [],
      missingQuestions: []
    });
  });
});
