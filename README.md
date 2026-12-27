# Yadender Singh — Interactive 3D CRT Portfolio

A sunlit, procedural 3D interactive software engineering portfolio built from scratch with **vanilla HTML, CSS, ES modules, and Three.js**. Zero external GLB models or borrowed assets are required — the sky dome, drifting cumulus clouds, grassy hill, swaying blades, wildflowers, wooden chair, retro CRT monitor, sticky notes, birds, cat, dog, glowing skill cubes, and retro props are all procedurally generated.

## Features

- **Interactive Retro CRT OS (`js/screen.js`)**:
  - 1024×768 live `CanvasTexture` with boot sequence (`YADENDER XP // SDE TERMINAL`), scanlines, curved vignette, subtle glass sheen, power collapse animation, and channel-switch static burst.
  - 7 clickable channels (directly on the 3D screen, via the physical yellow dial, HUD strip, or keys `1–7`):
    1. `HOME` — Bio & key engineering metrics.
    2. `PROJECTS` — University RBAC Portal, NLP Query Engine, and Content-Based RecSys Service.
    3. `RBAC LAB` — Live Admin / Faculty / Student / Guest permission matrix (`0 unauthorized breaches`).
    4. `NLP` — Interactive FAQ intent query engine with tokenization & 90% accuracy benchmark.
    5. `RECSYS` — Live cosine similarity ranker with toggleable skill tags (`IJSRET Vol. 9 Issue 3`).
    6. `EXP/EDU` — Medro Hi-Tech, Chandigarh University, Certifications & Achievements.
    7. `RESUME` — Direct buttons to Open (`./Yadender_Singh_CV.pdf`), Download CV, and Copy Email.
- **Physical 3D Controls & Animated Critters (`js/critters.js`, `js/scene.js`)**:
  - Red tactile push button (Power ON/OFF) & yellow rotary dial (cycle channels) on the CRT casing.
  - Perched corner bird, 2 ground birds, and 2 gliding sky birds (click for engineering tips).
  - Curled sleeping cat (click/hover to wake up & stretch for debugging/Java/SQL tips).
  - Friendly low-poly dog & glowing project orb (click to hop/fetch achievement badges).
  - Glowing `JAVA`, `PY`, `SQL`, and `NLP` skill cubes, hardcover book stack, and `NLP 90%` cassette tape.
- **Graceful WebGL Fallback**:
  - Automatically detects WebGL availability. If hardware acceleration is disabled, displays a helpful banner with Chrome instructions alongside a fully interactive 2D Canvas CRT studio fallback so the portfolio is never blank.

## File Structure

- `index.html` — Markup, HUD, viewfinder frame, lab drawer, modals, and 2D fallback stage.
- `css/style.css` — Responsive styling across 1440px, 1280px, 1024px, and 390px mobile.
- `js/data.js` — Resume content, projects, RBAC matrix, NLP FAQ intents, RecSys catalog, critter tips.
- `js/demos.js` — RBAC gate, NLP tokenizer/intent classifier, and cosine similarity recommender.
- `js/screen.js` — 1024×768 CRT CanvasTexture renderer & hit-region interactivity.
- `js/critters.js` — Procedural birds, cat, dog, project orb, skill cubes, and particle bursts.
- `js/scene.js` — Three.js sky shader, clouds, hill, swaying grass, flowers, wooden chair, CRT monitor, and orbit/raycast controls.
- `js/main.js` — App controller, HUD sync, lab drawer, modals, keyboard shortcuts, and fallback boot.
- `Yadender_Singh_CV.pdf` — Resume PDF linked directly from the HUD, modal, and CRT terminal.

## Run Locally

Serve the folder over HTTP (required for ES modules):

```bash
cd /Users/yadendersingh/yadender-portfolio
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Keyboard Shortcuts

- `1`–`7`: Switch CRT channels
- `P`: Toggle CRT power
- `L`: Open/close interactive RBAC · NLP · RecSys Workbench drawer
- `R`: Reset camera framing
- `Esc`: Close modal or lab drawer
