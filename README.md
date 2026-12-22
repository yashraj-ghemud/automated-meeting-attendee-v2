![A meeting grid fills up and a small robot takes the empty tile when the clock hits ten](.github/readme-assets/hero.svg)

# Automated Meeting Attendee

A small full-stack scheduler for joining Microsoft Teams or Zoom meetings as a browser guest using Playwright and GitHub Actions.

> **Important:** Use this only for meetings where automated attendance is permitted. Do not use it to bypass authentication, waiting-room controls, identity verification, or meeting policies. Teams/Zoom UI changes can break browser automation, so test against a meeting you control.

## Architecture

Browser form → Express API → GitHub Contents API (`data/jobs.json`) → GitHub Actions `workflow_dispatch` → Playwright Chromium → Teams/Zoom.

The frontend is plain HTML/CSS/JS, so it can be hosted as static files.

## Repository layout

```text
frontend/
  index.html
  style.css
  app.js
backend/
  server.js
  .env.example
scripts/
  join-meeting.js
  wait-until.js
  selectors.js
.github/workflows/
  join-meeting.yml
data/jobs.json
package.json
vercel.json
README.md
```

## 1. GitHub repository

Create a repository and push this project. For easiest setup, keep the workflow and `data/jobs.json` on `main`.

GitHub-hosted runner availability and free-minute policies can change. Do not assume a public repository gives unlimited compute for every account or usage pattern.

## 2. Create the GitHub token

Create a fine-grained PAT that can access only this repository.

Recommended permissions:
- Actions: Read and write
- Contents: Read and write

Create a token for the backend as `GITHUB_PAT`.

Create another token, or reuse the same token if appropriate, as the repository secret:

`GH_CHAIN_TOKEN`

The workflow needs this because the built-in `GITHUB_TOKEN` should not be relied on for recursively creating another workflow run.

Never put either token in frontend JavaScript.

## 3. Install and test locally

```bash
npm install
npx playwright install chromium
node backend/server.js
```

The API listens on port 3000.

For local frontend testing, serve `frontend/` with any static server. The browser page expects the API on the same origin by default; for separate local ports, set `window.__API_BASE__` in `frontend/index.html` or configure a reverse proxy.

## 4. Backend environment

Copy `backend/.env.example` to your environment and set:

```text
GITHUB_OWNER=your-user
GITHUB_REPO=your-repo
GITHUB_BRANCH=main
GITHUB_PAT=...
SCHEDULER_API_KEY=...
```

If `SCHEDULER_API_KEY` is set, send it as:

```http
x-api-key: <value>
```

The frontend can be adapted to include this header. For a public internet deployment, do not leave an unrestricted scheduling endpoint exposed: otherwise anyone who discovers the endpoint can consume your GitHub Actions resources.

## 5. Vercel

### Frontend

Deploy the repository to Vercel. The included `vercel.json` routes `/` to the static frontend and `/api/*` to the Node function.

Set these project environment variables:

```text
GITHUB_OWNER
GITHUB_REPO
GITHUB_BRANCH
GITHUB_PAT
SCHEDULER_API_KEY
```

For production, use a separate secret-bearing backend project and keep the frontend public/static if possible.

### Alternative

Host `frontend/` as a static site and deploy the Express backend separately on a Node-compatible host.

## 6. Test the workflow manually

Open GitHub → Actions → Join Meeting → Run workflow.

Use:
- a meeting link you control,
- a short duration such as 2–5 minutes,
- a start time a few minutes in the future.

Watch the workflow logs.

## 7. Long meetings

The script uses a 350-minute per-run ceiling. If the requested duration is longer, it dispatches the next run before the first run exits.

Example:

```text
Requested: 500 min
Run 1: 350 min
Run 2: 150 min
```

This is still subject to GitHub runner limits, queue delays, meeting-provider limits, and the reliability of browser automation.

## 8. Teams/Zoom selectors

Provider DOMs change. All selectors are centralized in:

`scripts/selectors.js`

The core script deliberately uses broad fallback selectors and logs each important step.

For a production-quality system, add provider-specific adapters:

```text
scripts/providers/
  teams.js
  zoom.js
```

Then choose the adapter based on the meeting URL.

## 9. Waiting rooms

The current script waits up to 10 minutes for an in-call UI. It does not attempt to bypass host approval or authentication.

If the host never admits the guest, the run fails and uploads `screenshot.png` as an Actions artifact.

## 10. Security checklist

- Never expose `GITHUB_PAT` or `GH_CHAIN_TOKEN` to the browser.
- Add a scheduler API key or real authentication before exposing the API publicly.
- Restrict PAT repository access.
- Rotate leaked tokens immediately.
- Validate meeting URL hosts server-side.
- Rate-limit scheduling requests in production.
- Keep meeting links out of public logs where possible.
- Do not store unnecessary personal information.
- Use only meetings where the organizer permits automated attendees.

## 11. Known limitations

1. Headless Chromium may behave differently from a normal user browser.
2. Teams/Zoom can change markup and accessibility labels.
3. Some meetings require authentication, organization policies, lobby approval, CAPTCHA, or device checks.
4. GitHub Actions is not designed as a guaranteed real-time scheduler; start times can be delayed by queueing.
5. A 6-hour workflow limit is a ceiling, not a guarantee of uninterrupted execution.
6. Auto-chaining cannot guarantee zero gap between two independent runners.
7. `data/jobs.json` is a simple persistence layer and can encounter concurrent-write conflicts if many schedules are created simultaneously.

## 12. Recommended production upgrades

- Supabase/Postgres for jobs instead of committing JSON.
- A real authentication layer.
- Rate limiting and audit logs.
- A queue/worker architecture.
- Provider adapters for Teams and Zoom.
- Job-state callbacks from Actions to the database.
- Encrypted meeting-link storage.
- Health checks and failure notifications.
- A dedicated browser worker instead of GitHub Actions for long-running workloads.

## Vercel note

The recommended split is:
- Frontend: static files in `frontend/`
- Scheduler API: Vercel Node function at `api/index.js`

For local development, use `node backend/server.js`.

For a public deployment, protect `/api/schedule-meeting` with the optional `SCHEDULER_API_KEY` or a proper authentication layer. Do not expose GitHub PATs in frontend code.

## Responsible use

Only automate attendance in meetings where the organizer and platform policies permit it. This project does not attempt to bypass authentication, CAPTCHAs, waiting-room approval, or other access controls.
