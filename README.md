# Polygon of Despair

A Codeforces-styled live judge & slideshow web app for **Polygon of Despair** (survival geometry & multiplayer coordinate collisions).

## How to Run
Open `index.html` directly in any browser (no build step or server required), or serve the folder statically (e.g., `python -m http.server 8000`).

## Features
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
