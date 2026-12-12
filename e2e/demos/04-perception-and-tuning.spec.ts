import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCanvas,
  demoPressKey,
  demoSelect,
  demoSelectMode,
  demoSetRange,
  getCanvasPoint,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForCanvasReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  memoryIntro:
    "Stereo Arcade also includes three perceptual puzzle modes. Memory reveals nine floating shapes for a few seconds before asking you to locate each one.",
  outlierIntro:
    "Spot the Outlier displays twelve shapes where a single odd one out differs by shape, size, or depth elevation. Click it to score.",
  wordSearchIntro:
    "Word Search floats an entire grid of depth-rendered letters, with target words listed in the status bar. Click the first and last letter of a word to claim it.",
  appearanceOpen:
    "Because everyone's eyes fuse differently, the Appearance menu turns Stereo Arcade into a live optical instrument.",
  noiseModes:
    "Switch Noise mode between RGB, Grayscale, and crisp Black and White dots to match your visual comfort.",
  tuningSliders:
    "Dial in Eye separation and Depth factor, or disable Auto ribbon width to set the repeating pattern period manually.",
  resetKnobs:
    "Click Reset knobs at any time to restore the default optical settings. Thanks for watching Stereo Arcade!",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-perception-and-tuning",
    title: "Episode 4 — Perception Puzzles & Stereogram Tuning",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 4: Memory, Outlier, Word Search, and live Appearance tuning", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Perception Puzzles & Tuning",
    subtitle:
      "Explore Memory, Spot the Outlier, Word Search, and the live stereogram Appearance controls.",
    commands: ["Memory", "Outlier", "Word Search", "Appearance Knobs"],
  });

  await page.goto(appUrl);
  await waitForCanvasReady(page);

  // 1. Memory mode (peek depth to show the 9 distinct shapes)
  await narrator.speakDuring(page, NARRATION.memoryIntro, async () => {
    await demoPressKey(page, "d", paced, 300);
    await demoSelectMode(page, "memory", paced, false);
  });
  await expect(page.locator("#mode")).toHaveValue("memory");
  await demo.capture(
    page,
    "memory-depth-reveal",
    "Memory mode depth view revealing nine distinct geometric shapes.",
  );

  // 2. Spot the Outlier
  await narrator.speakDuring(page, NARRATION.outlierIntro, async () => {
    await demoSelectMode(page, "outlier", paced, false);
    const pt = await getCanvasPoint(page, 0.38, 0.35);
    await demoClickCanvas(page, pt.x, pt.y, paced, 400);
  });
  await expect(page.locator("#mode")).toHaveValue("outlier");
  await demo.capture(
    page,
    "outlier-depth",
    "Spot the Outlier mode displaying twelve shapes with one subtle difference.",
  );

  // 3. Word Search
  await narrator.speakDuring(page, NARRATION.wordSearchIntro, async () => {
    await demoSelectMode(page, "wordsearch", paced, false);
  });
  await expect(page.locator("#mode")).toHaveValue("wordsearch");
  await demo.capture(
    page,
    "wordsearch-depth",
    "Word Search mode with depth-rendered letters and target words in the status bar.",
  );

  // Switch back to stereogram view on Tic-Tac-Toe for Appearance tuning
  await narrator.speakDuring(page, NARRATION.appearanceOpen, async () => {
    await demoPressKey(page, "d", paced, 300);
    await demoSelectMode(page, "tictactoe", paced, false);
    await demoClick(page, page.locator("#appearance-btn"), paced, 400);
  });
  await expect(page.locator("#appearance-panel")).toBeVisible();
  await demo.capture(
    page,
    "appearance-panel-open",
    "Appearance panel exposing Stereogram, Noise, Depth, Drawing, Animation, and Resolution knobs.",
  );

  await narrator.speakDuring(page, NARRATION.noiseModes, async () => {
    const noiseSelect = page
      .locator("#appearance-panel label.knob", { hasText: "Noise mode" })
      .locator("select");
    await demoSelect(page, noiseSelect, "grayscale", paced, 600);
    await demoSelect(page, noiseSelect, "bw", paced, 600);
  });
  await demo.capture(
    page,
    "appearance-bw-noise",
    "Stereogram switched to high-contrast Black & White dot noise.",
  );

  await narrator.speakDuring(page, NARRATION.tuningSliders, async () => {
    const stereoSelect = page
      .locator("#appearance-panel label.knob", { hasText: "Stereogram mode" })
      .locator("select");
    const eyeSep = page
      .locator("#appearance-panel label.knob", { hasText: "Eye separation" })
      .locator("input[type='range']");
    const muSlider = page
      .locator("#appearance-panel label.knob", { hasText: "Depth factor" })
      .locator("input[type='range']");
    const autoRibbon = page
      .locator("#appearance-panel label.knob", { hasText: "Auto ribbon width" })
      .locator("input[type='checkbox']");
    await demoSelect(page, stereoSelect, "ribbon", paced, 400);
    await demoSetRange(page, eyeSep, 220, paced, 400);
    await demoSetRange(page, muSlider, 0.55, paced, 400);
    await demoClick(page, autoRibbon, paced, 400);
  });
  await demo.capture(
    page,
    "appearance-tuned",
    "Custom eye separation, depth factor, and manual pattern width unlocked.",
  );

  await narrator.speakDuring(page, NARRATION.resetKnobs, async () => {
    const resetKnobsBtn = page.getByRole("button", { name: "Reset knobs" });
    await demoClick(page, resetKnobsBtn, paced, 450);
    await demoClick(page, page.locator("#appearance-btn"), paced, 350);
  });
  await expect(page.locator("#appearance-panel")).toBeHidden();
  await demo.capture(
    page,
    "appearance-restored",
    "Default RGB stereogram restored after clicking Reset knobs.",
  );

  await showOutroSplash(page, narrator);
});
