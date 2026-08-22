import { chromium } from "playwright";
import { SELECTORS } from "./selectors.js";

const MEETING_LINK = process.env.MEETING_LINK;
const DISPLAY_NAME = process.env.DISPLAY_NAME;
const DURATION_MINUTES = Number(process.env.DURATION_MINUTES);
const JOB_ID = process.env.JOB_ID || "unknown";
const GH_TOKEN = process.env.GH_TOKEN;
const OWNER = process.env.GITHUB_OWNER;
const REPO = process.env.GITHUB_REPO;
const WORKFLOW = "join-meeting.yml";
const SAFE_LIMIT_MIN = 350;

if (!MEETING_LINK || !DISPLAY_NAME || !Number.isFinite(DURATION_MINUTES)) {
  throw new Error("MEETING_LINK, DISPLAY_NAME and DURATION_MINUTES are required.");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (...args) => console.log(new Date().toISOString(), ...args);

async function firstVisible(page, candidates, timeout = 5000) {
  for (const selector of candidates) {
    try {
      const locator = page.locator(selector).first();
      if (await locator.isVisible({ timeout })) return locator;
    } catch {}
  }
  return null;
}

async function clickIfVisible(page, candidates, timeout = 3000) {
  const locator = await firstVisible(page, candidates, timeout);
  if (!locator) return false;
  try {
    await locator.scrollIntoViewIfNeeded({ timeout: 2000 });
    await locator.click({ timeout: 5000 });
    return true;
  } catch (error) {
    log("Click failed for selector:", error.message);
    return false;
  }
}

async function screenshot(page) {
  try { await page.screenshot({ path: "screenshot.png", fullPage: true }); } catch {}
}

async function dumpDiagnostics(page) {
  try {
    log("URL:", page.url());
    log("Title:", await page.title());
    log("Visible buttons:", await page.locator("button:visible").allTextContents());
    log("Visible inputs:", await page.locator("input:visible").evaluateAll((els) => els.map((el) => ({
      type: el.type,
      aria: el.getAttribute("aria-label"),
      placeholder: el.getAttribute("placeholder"),
      dataTid: el.getAttribute("data-tid")
    }))));
  } catch (error) {
    log("Diagnostics failed:", error.message);
  }
}

async function chainIfNeeded(remaining) {
  if (remaining <= 0) return;
  if (!GH_TOKEN || !OWNER || !REPO) {
    throw new Error("Cannot auto-chain: GH_TOKEN/GITHUB_OWNER/GITHUB_REPO missing.");
  }
  const start = new Date(Date.now() + 5000).toISOString();
  const response = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GH_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      ref: process.env.GITHUB_REF_NAME || "main",
      inputs: {
        meeting_link: MEETING_LINK,
        display_name: DISPLAY_NAME,
        start_time: start,
        duration_minutes: String(remaining),
        job_id: `${JOB_ID}-chain-${Date.now()}`
      }
    })
  });
  if (!response.ok) throw new Error(`Chaining dispatch failed: ${response.status} ${await response.text()}`);
  log(`Chained next run for ${remaining} minutes.`);
}

function browserJoinLink(url) {
  try {
    const parsed = new URL(url);
    if (!/teams\.microsoft\.com$/i.test(parsed.hostname) && !/\.teams\.microsoft\.com$/i.test(parsed.hostname)) return url;
    parsed.searchParams.set("launchAgent", "join_only");
    parsed.searchParams.set("type", "meetup-join");
    return parsed.toString();
  } catch {
    return url;
  }
}

async function launchBrowser() {
  const args = [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    "--window-size=1920,1080",
    "--disable-features=TrackingProtection3pcd"
  ];

  try {
    log("Launching Microsoft Edge in headed mode under Xvfb with fake audio/video devices.");
    return await chromium.launch({ channel: "msedge", headless: false, args });
  } catch (error) {
    log("Microsoft Edge channel unavailable; falling back to Google Chrome:", error.message);
    try {
      return await chromium.launch({ channel: "chrome", headless: false, args });
    } catch (chromeError) {
      log("Google Chrome channel unavailable; falling back to Playwright Chromium:", chromeError.message);
      return chromium.launch({ headless: false, args });
    }
  }
}

async function ensureMediaOff(page) {
  for (const [label, candidates] of [["microphone", SELECTORS.micButton], ["camera", SELECTORS.cameraButton]]) {
    const control = await firstVisible(page, candidates, 5000);
    if (!control) {
      log(`No ${label} control detected on pre-join screen.`);
      continue;
    }
    try {
      const pressed = await control.getAttribute("aria-pressed");
      const aria = (await control.getAttribute("aria-label")) || "";
      const title = (await control.getAttribute("title")) || "";
      const text = `${aria} ${title}`.toLowerCase();
      if (pressed === "true" || /unmute|turn off|mute|stop video/.test(text)) {
        await control.click({ timeout: 5000 });
        log(`Turned ${label} OFF before joining.`);
      } else {
        log(`${label} appears already OFF.`);
      }
    } catch (error) {
      log(`Could not determine ${label} state:`, error.message);
    }
  }
}

let browser;
try {
  log(`Starting attendee job ${JOB_ID}`);
  browser = await launchBrowser();

  const context = await browser.newContext({
    permissions: ["microphone", "camera"],
    viewport: { width: 1920, height: 1080 },
    locale: "en-US"
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  page.on("console", (message) => log(`[browser:${message.type()}]`, message.text()));
  page.on("pageerror", (error) => log("[pageerror]", error.message));
  page.on("requestfailed", (request) => {
    const failure = request.failure();
    log("[requestfailed]", request.method(), request.url(), failure?.errorText || "unknown");
  });

  const targetUrl = browserJoinLink(MEETING_LINK);
  log("Opening meeting link.");
  log("Browser join URL:", targetUrl);
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("load", { timeout: 30000 }).catch(() => {});

  log("Waiting for Teams join UI to stabilize.");
  await sleep(6000);

  log("Handling web/app choice.");
  await clickIfVisible(page, SELECTORS.continueInBrowser, 5000);
  await sleep(2500);

  log("Waiting for pre-join screen.");
  const name = await firstVisible(page, SELECTORS.nameInput, 30000);
  if (!name) {
    await dumpDiagnostics(page);
    throw new Error("Teams pre-join name input not found.");
  }

  await name.fill(DISPLAY_NAME);
  log("Display name filled.");

  // Give Teams usable media interfaces so its calling stack can initialize,
  // then explicitly keep the fake mic and camera OFF.
  await ensureMediaOff(page);

  log("Clicking Join now.");
  if (!await clickIfVisible(page, SELECTORS.joinButton, 15000)) {
    await dumpDiagnostics(page);
    throw new Error("Join now button not found.");
  }

  log("Waiting for in-call UI or lobby state (up to 10 minutes).");
  const deadline = Date.now() + 10 * 60 * 1000;
  let joined = false;
  let inLobby = false;
  while (Date.now() < deadline) {
    if (await firstVisible(page, SELECTORS.inCall, 2000)) {
      joined = true;
      break;
    }
    if (await firstVisible(page, SELECTORS.lobby, 2000)) {
      if (!inLobby) log("Detected Teams lobby; waiting for admission.");
      inLobby = true;
    }
    await sleep(5000);
  }

  if (!joined) {
    await dumpDiagnostics(page);
    throw new Error(inLobby ? "Guest remained in the Teams lobby for 10 minutes." : "Could not confirm that the attendee joined the call.");
  }

  log(`Joined successfully. Requested duration: ${DURATION_MINUTES} min.`);
  const runMinutes = Math.min(DURATION_MINUTES, SAFE_LIMIT_MIN);
  const remaining = DURATION_MINUTES - runMinutes;

  if (remaining > 0) {
    const chainLeadMs = 90 * 1000;
    const waitMs = Math.max(0, runMinutes * 60 * 1000 - chainLeadMs);
    log(`Chaining next run ${Math.ceil(remaining)} min before this run ends.`);
    await sleep(waitMs);
    await chainIfNeeded(Math.ceil(remaining));
    await sleep(Math.max(0, runMinutes * 60 * 1000 - waitMs));
  } else {
    await sleep(runMinutes * 60 * 1000);
  }

  log("Leaving meeting.");
  await clickIfVisible(page, SELECTORS.leaveButton, 7000);
  await sleep(3000);
  await browser.close();
  log("Browser closed. Job complete.");
} catch (error) {
  log("ERROR:", error.stack || error.message);
  if (browser) {
    try {
      const pages = browser.contexts()[0]?.pages() || [];
      if (pages[0]) {
        await dumpDiagnostics(pages[0]);
        await screenshot(pages[0]);
      }
    } catch {}
    await browser.close().catch(() => {});
  }
  process.exitCode = 1;
}
