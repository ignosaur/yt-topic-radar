import { test, expect } from "bun:test";
import { scoreCandidate } from "../lib/youtube";

const base = {
  videoId: "v1",
  title: "Building Production AI Coding Agents in TypeScript",
  channelName: "Dev",
  channelId: "c1",
  durationSec: 900,
  durationText: "15:00",
  viewCount: 15000,
  publishedText: "2 days ago",
  ageDays: 2,
  hasChapters: true,
  chapters: [],
  descriptionSnippet: "",
  thumbnailUrl: "",
  url: "",
};

test("shorts are still dropped", () => {
  expect(scoreCandidate({ ...base, durationSec: 45 })).toBe(-1);
});

test("chaptered substantive video still outscores clickbait", () => {
  const bait = scoreCandidate({
    ...base,
    title: "SHOCKING!! IT'S OVER FOR PROGRAMMERS!! DESTROYED!",
    hasChapters: false,
  });
  expect(scoreCandidate(base)).toBeGreaterThan(bait);
});

test("high-signal videos do not tie at a 100-point cap", () => {
  const popular = scoreCandidate({ ...base, viewCount: 1_500_000 });
  expect(popular).toBeGreaterThan(scoreCandidate(base));
  expect(popular).toBeGreaterThan(100);
});
