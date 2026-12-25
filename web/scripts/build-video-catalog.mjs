import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sourceDir = resolve(root, "src/data/generated/videos");
const outputPath = resolve(root, "src/data/generated/video-catalog.json");
const files = (await readdir(sourceDir))
  .filter((file) => file.endsWith(".json"))
  .sort();

const videos = [];
for (const file of files) {
  const data = JSON.parse(await readFile(resolve(sourceDir, file), "utf8"));
  videos.push({
    videoId: data.video.id,
    chapterId: data.video.chapterId,
    chapterTitle: data.video.chapterTitle,
    orderInChapter: data.video.orderInChapter,
    lesson: data.video.orderInChapter,
    title: data.video.title,
    sourcePart: data.video.sourcePart,
    durationSec: data.video.durationSec,
    nodeCount: data.nodes.length,
    segmentCount: data.segments.length,
    nodeTitles: data.nodes.map((node) => node.title),
    keywords: Array.from(
      new Set(data.nodes.flatMap((node) => node.keywords ?? []))
    ).slice(0, 80)
  });
}

videos.sort(
  (left, right) =>
    left.chapterId.localeCompare(right.chapterId) ||
    left.orderInChapter - right.orderInChapter
);

await writeFile(
  outputPath,
  `${JSON.stringify({ videos }, null, 2)}\n`,
  "utf8"
);
console.log(`Wrote ${videos.length} videos to ${outputPath}`);
