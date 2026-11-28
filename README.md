# Polygon of Despair

A Codeforces-styled live judge & slideshow web app for **Polygon of Despair** (survival geometry & multiplayer coordinate collisions).

## How to Run
Open `index.html` directly in any browser (no build step or server required), or deploy to Vercel.

### Standalone Participants Manager (`/participants` / `participants.html`)
A completely separate page (`participants.html`, or `/participants` on Vercel) to assign permanent numbers (`Number` – `Roll` – `Name`) and track **Active / Eliminated** status across the whole math game, backed by `api/participants.js` (zero external npm dependencies):
1. Deploy this repository on **Vercel**.
2. In your Vercel project, go to **Storage → Marketplace → Upstash Redis** and connect it to the project.
3. Redeploy once so `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`) environment variables are injected.

When running locally (`file://` or without Vercel Redis configured), the spreadsheet automatically persists in the browser via `localStorage`.

## Features
- **Polygon of Despair (`index.html`):** Configurable `k`, range, custom **Eliminate Count**, Rook Rule, fullscreen countdown clock, 7-stage slideshow, and animated canvas geometry checks.
- **Participants Manager (`participants.html`):** Separate spreadsheet UI (`Number | Roll | Name | Status | Round / Note`) with arrow/Tab/Enter navigation, Excel/Google Sheets paste, auto-numbering, `All / Active / Eliminated` filters, and quick batch elimination.
- **Configurable Round Setup:** Vertices (`k`), integer range (`Min..Max`), participants (`N`), custom **Eliminate Count**, and uniqueness rules (**Option B: Rook Rule — Distinct X & Distinct Y** by default).
- **Fast Single-Line Entry:** Space-separated coordinate pairs per participant (`5 6 0 2 1 9 10 15` -> `(5,6) > (0,2) > (1,9) > (10,15)`).
- **Fullscreen Countdown Clock:** `60s`, `90s`, or custom seconds in a distraction-free fullscreen timer.
- **7-Stage Slideshow & Graph Visualizer:**
  1. Submitted coordinate sequences
  2. Internal duplicate / out-of-range highlighting
  3. Nullified coordinates removed
  4. Multiplayer coordinate collision highlighting
  5. Colliding coordinates removed
  6. Animated edge-by-edge polygon plotting, crossover detection, and Shoelace area calculation
  7. Ranked standings with mini SVG graphs and sub-round survivor advancement
