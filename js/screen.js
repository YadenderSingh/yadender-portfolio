// Retro CRT CanvasTexture Renderer — Interactive 1024x768 OS / Channel System
import {
  PROFILE,
  EDUCATION,
  EXPERIENCE,
  PROJECTS,
  CERTIFICATIONS,
  ACHIEVEMENTS,
  CHANNELS,
  RBAC_ROLES,
  NLP_SAMPLE_QUERIES,
  RECSYS_TAGS
} from "./data.js";
import {
  evaluateRbac,
  runNlpQuery,
  computeCosineRecommendations
} from "./demos.js";

const W = 1024;
const H = 768;

const SHORT_TABS = [
  { id: "home", label: "DESK" },
  { id: "about", label: "ABOUT" },
  { id: "projects", label: "PROJ" },
  { id: "resume", label: "RESUME" },
  { id: "music", label: "MUSIC" },
  { id: "contact", label: "CONTACT" },
  { id: "games", label: "GAMES" },
  { id: "notepad", label: "NOTES" },
  { id: "paint", label: "PAINT" },
  { id: "browser", label: "EXPLORER" },
  { id: "media", label: "MEDIA" },
  { id: "guestbook", label: "GUEST" },
  { id: "recycle", label: "BIN" }
];

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || "").split(" ");
  let line = "";
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = words[i];
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        let trimmed = rest;
        while (ctx.measureText(`${trimmed}...`).width > maxWidth && trimmed.length > 4) {
          trimmed = trimmed.slice(0, -1);
        }
        ctx.fillText(rest === trimmed ? trimmed : `${trimmed}...`, x, y + lineCount * lineHeight);
        return y + (lineCount + 1) * lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
    lineCount += 1;
  }
  return y + lineCount * lineHeight;
}

export class CrtScreen {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas || document.createElement("canvas");
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext("2d");
    this.callbacks = callbacks;

    this.state = {
      channel: "home",
      powered: true,
      projectIndex: 0,
      rbacRole: "Admin",
      nlpQuery: NLP_SAMPLE_QUERIES[0],
      nlpResult: runNlpQuery(NLP_SAMPLE_QUERIES[0]),
      recsysTags: ["Python", "ML", "SQL"],
      recsysOutput: computeCosineRecommendations(["Python", "ML", "SQL"])
    };

    this.bootDuration = 2.05;
    this.elapsed = 0;
    this.bootComplete = false;
    this.staticTimer = 0;
    this.powerAnim = 1; // 1 = fully on, 0 = off
    this.hitRegions = [];
    this.hoverId = null;

    // Pre-generate static noise tile for snappy channel switching
    this.noiseCanvas = document.createElement("canvas");
    this.noiseCanvas.width = 256;
    this.noiseCanvas.height = 192;
    this.updateNoiseTile();

    // Pre-render scanline overlay once for 60fps efficiency
    this.scanlineCanvas = document.createElement("canvas");
    this.scanlineCanvas.width = W;
    this.scanlineCanvas.height = H;
    this.buildScanlineOverlay();

    this.dirty = true;
    this.renderFrame(0.016);
  }

  buildScanlineOverlay() {
    const sctx = this.scanlineCanvas.getContext("2d");
    sctx.clearRect(0, 0, W, H);
    // Horizontal phosphor scanlines
    sctx.fillStyle = "rgba(8, 28, 48, 0.11)";
    for (let y = 0; y < H; y += 4) {
      sctx.fillRect(0, y, W, 1.4);
    }
    // Subtle vertical subpixel matrix shimmer
    sctx.fillStyle = "rgba(255, 255, 255, 0.035)";
    for (let x = 0; x < W; x += 6) {
      sctx.fillRect(x, 0, 1, H);
    }
    // Curved CRT inner vignette
    const vg = sctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.3, W * 0.5, H * 0.5, W * 0.65);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.75, "rgba(8, 22, 42, 0.14)");
    vg.addColorStop(1, "rgba(4, 14, 30, 0.42)");
    sctx.fillStyle = vg;
    sctx.fillRect(0, 0, W, H);

    // Subtle soft glass reflection streak top-left
    const gl = sctx.createLinearGradient(0, 0, W * 0.52, H * 0.48);
    gl.addColorStop(0, "rgba(255,255,255,0.22)");
    gl.addColorStop(0.35, "rgba(255,255,255,0.06)");
    gl.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = gl;
    sctx.beginPath();
    sctx.moveTo(0, 0);
    sctx.lineTo(W * 0.62, 0);
    sctx.lineTo(W * 0.25, H * 0.55);
    sctx.lineTo(0, H * 0.38);
    sctx.closePath();
    sctx.fill();
  }

  updateNoiseTile() {
    const nctx = this.noiseCanvas.getContext("2d");
    const img = nctx.createImageData(this.noiseCanvas.width, this.noiseCanvas.height);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() * 255;
      data[i] = v * 0.72;
      data[i + 1] = v * 0.92;
      data[i + 2] = v;
      data[i + 3] = 175;
    }
    nctx.putImageData(img, 0, 0);
  }

  triggerStatic(duration = 0.28) {
    this.staticTimer = Math.max(this.staticTimer, duration);
    this.dirty = true;
  }

  setChannel(channelId, opts = {}) {
    const valid = CHANNELS.some((c) => c.id === channelId);
    if (!valid) return;
    if (!this.state.powered && !opts.silent) {
      this.state.powered = true;
    }
    const changed = this.state.channel !== channelId;
    this.state.channel = channelId;
    this.bootComplete = true;
    if (changed && !opts.noStatic) this.triggerStatic(0.26);
    if (typeof opts.projectIndex === "number") {
      this.state.projectIndex = (opts.projectIndex + PROJECTS.length) % PROJECTS.length;
    }
    this.dirty = true;
    if (!opts.silent && this.callbacks.onStateChange) {
      this.callbacks.onStateChange({ ...this.state });
    }
  }

  cycleChannel(step = 1) {
    const idx = CHANNELS.findIndex((c) => c.id === this.state.channel);
    const nextIdx = (idx + step + CHANNELS.length) % CHANNELS.length;
    this.setChannel(CHANNELS[nextIdx].id);
    return CHANNELS[nextIdx];
  }

  togglePower() {
    this.state.powered = !this.state.powered;
    if (this.state.powered) {
      this.triggerStatic(0.22);
    }
    this.dirty = true;
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange({ ...this.state });
    }
    return this.state.powered;
  }

  setProjectIndex(index) {
    this.state.projectIndex = (index + PROJECTS.length) % PROJECTS.length;
    this.dirty = true;
    if (this.callbacks.onStateChange) this.callbacks.onStateChange({ ...this.state });
  }

  setRbacRole(role) {
    this.state.rbacRole = role;
    this.dirty = true;
    if (this.callbacks.onStateChange) this.callbacks.onStateChange({ ...this.state });
  }

  setNlpQuery(query) {
    this.state.nlpQuery = query;
    this.state.nlpResult = runNlpQuery(query);
    this.dirty = true;
    if (this.callbacks.onStateChange) this.callbacks.onStateChange({ ...this.state });
  }

  toggleRecsysTag(tag) {
    const set = new Set(this.state.recsysTags);
    if (set.has(tag)) {
      if (set.size > 1) set.delete(tag);
    } else {
      set.add(tag);
    }
    this.state.recsysTags = Array.from(set);
    this.state.recsysOutput = computeCosineRecommendations(this.state.recsysTags);
    this.dirty = true;
    if (this.callbacks.onStateChange) this.callbacks.onStateChange({ ...this.state });
  }

  // Handle pointer click using normalized UV (u: 0..1 left-right, v: 0..1 top-bottom)
  handlePointerClick(u, v) {
    if (!this.state.powered) {
      this.togglePower();
      return { handled: true, label: "Power ON" };
    }
    if (!this.bootComplete) {
      this.bootComplete = true;
      this.triggerStatic(0.18);
      return { handled: true, label: "Skip boot" };
    }

    const px = u * W;
    const py = v * H;
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        r.action();
        return { handled: true, id: r.id, label: r.label || r.id };
      }
    }
    return { handled: false };
  }

  handlePointerMove(u, v) {
    if (!this.state.powered || !this.bootComplete) {
      if (this.hoverId !== null) {
        this.hoverId = null;
        this.dirty = true;
      }
      return null;
    }
    const px = u * W;
    const py = v * H;
    let found = null;
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        found = r;
        break;
      }
    }
    const newId = found ? found.id : null;
    if (newId !== this.hoverId) {
      this.hoverId = newId;
      this.dirty = true;
    }
    return found ? found.label || "Click" : null;
  }

  addHit(id, x, y, w, h, label, action) {
    this.hitRegions.push({ id, x, y, w, h, label, action });
  }

  drawGridBackground(ctx, tint = "#7dc6df", accentLine = "rgba(255,255,255,0.28)") {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#5fb5d6");
    grad.addColorStop(0.5, tint);
    grad.addColorStop(1, "#bfe9f6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle crisp pixel grid
    ctx.strokeStyle = accentLine;
    ctx.lineWidth = 1;
    const step = 32;
    ctx.beginPath();
    for (let x = 0; x <= W; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
    }
    for (let y = 0; y <= H; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();

    // Soft side luminance streaks matching iconic reference glow
    const sideGlow = ctx.createRadialGradient(W * 0.5, H * 0.52, 40, W * 0.5, H * 0.52, W * 0.52);
    sideGlow.addColorStop(0, "rgba(255,255,255,0.44)");
    sideGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sideGlow;
    ctx.fillRect(0, 0, W, H);
  }

  drawTopBar(ctx) {
    // Classic bright CRT tab bar
    ctx.fillStyle = "#173454";
    ctx.fillRect(0, 0, W, 62);

    ctx.fillStyle = "#2b598a";
    ctx.fillRect(0, 60, W, 3);

    // Channel badges
    const startX = 24;
    const gap = 8;
    const tabW = Math.floor((W - 48 - gap * (SHORT_TABS.length - 1)) / SHORT_TABS.length);

    SHORT_TABS.forEach((tab, idx) => {
      const tx = startX + idx * (tabW + gap);
      const ty = 12;
      const th = 38;
      const active = this.state.channel === tab.id;
      const hovered = this.hoverId === `tab-${tab.id}`;

      roundRectPath(ctx, tx, ty, tabW, th, 7);
      ctx.fillStyle = active ? "#c93836" : hovered ? "#2f6aa6" : "#224a74";
      ctx.fill();
      ctx.strokeStyle = active ? "#ffe89a" : "rgba(255,255,255,0.28)";
      ctx.lineWidth = active ? 2.5 : 1.2;
      ctx.stroke();

      ctx.fillStyle = active ? "#fffdf2" : "#d8eeff";
      ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tab.label, tx + tabW / 2, ty + th / 2 + 1);

      this.addHit(`tab-${tab.id}`, tx, ty, tabW, th, `Switch to ${tab.label}`, () => {
        this.setChannel(tab.id);
      });
    });
  }

  drawFooterStatus(ctx) {
    ctx.fillStyle = "rgba(18, 43, 72, 0.88)";
    ctx.fillRect(0, H - 46, W, 46);

    const currentCh = CHANNELS.find((c) => c.id === this.state.channel) || CHANNELS[0];
    ctx.fillStyle = "#c9f05e";
    ctx.beginPath();
    ctx.arc(30, H - 23, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillStyle = "#e6f5ff";
    ctx.fillText(`${currentCh.code} // ${currentCh.label}`, 46, H - 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#9fd1f5";
    ctx.font = "16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`CLICK TABS · SIDE DIAL = NEXT CH · KEYS 1-${CHANNELS.length}`, W - 26, H - 22);
  }

  drawBoot(ctx) {
    this.drawGridBackground(ctx, "#84cce4", "rgba(255,255,255,0.22)");

    const p = Math.min(1, this.elapsed / this.bootDuration);
    const scanY = (p * H * 1.6) % H;

    // Sweeping horizontal scan beam
    const beam = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.5, "rgba(255,255,255,0.52)");
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 40, W, 80);

    // Center card
    roundRectPath(ctx, 118, 178, W - 236, 404, 18);
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#173454";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("BOOTING RETRO WORKSTATION v2.5", W / 2, 236);

    ctx.fillStyle = "#b82d2d";
    ctx.font = "bold 56px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("YADENDER XP", W / 2, 314);
    ctx.font = "bold 36px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("// SDE TERMINAL", W / 2, 368);

    // Loading bar
    const bx = 216;
    const by = 434;
    const bw = W - 432;
    const bh = 32;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = "#183656";
    ctx.fill();
    ctx.fillStyle = "#c9f05e";
    roundRectPath(ctx, bx + 4, by + 4, Math.max(18, (bw - 8) * p), bh - 8, 5);
    ctx.fill();

    ctx.fillStyle = "#173454";
    ctx.font = "bold 19px 'SFMono-Regular', Menlo, Consolas, monospace";
    const statusText =
      p < 0.35
        ? "MOUNTING JAVA · PYTHON · SQL MODULES..."
        : p < 0.7
        ? "LOADING RBAC + NLP + RECSYS LABS..."
        : "READY. PRESS ANYWHERE TO ENTER.";
    ctx.fillText(statusText, W / 2, 506);
  }

  drawHome(ctx) {
    this.drawGridBackground(ctx, "#8dd0e8", "rgba(255,255,255,0.34)");
    this.drawTopBar(ctx);

    // Soft bright screen backdrop frame matching reference vibe
    roundRectPath(ctx, 48, 92, W - 96, H - 166, 16);
    ctx.fillStyle = "rgba(232, 248, 255, 0.78)";
    ctx.fill();
    ctx.strokeStyle = "#1a3c60";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Pixel-corner accents
    ctx.fillStyle = "#c93836";
    ctx.fillRect(62, 106, 16, 6);
    ctx.fillRect(62, 106, 6, 16);
    ctx.fillRect(W - 78, 106, 16, 6);
    ctx.fillRect(W - 68, 106, 6, 16);

    // Bold crimson retro display title (crisp high-contrast readable in overview & zoom!)
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(184, 40, 40, 0.22)";
    ctx.font = "bold 84px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("YADENDER SINGH", W / 2 + 4, 184 + 4);
    ctx.fillStyle = "#b51e1e";
    ctx.fillText("YADENDER SINGH", W / 2, 184);

    ctx.fillStyle = "#0e2947";
    ctx.font = "bold 32px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("SOFTWARE ENGINEER PORTFOLIO", W / 2, 246);

    // High-contrast role pill (larger & crisper for overview legibility)
    roundRectPath(ctx, 134, 278, W - 268, 48, 24);
    ctx.fillStyle = "#102844";
    ctx.fill();
    ctx.strokeStyle = "#f8d958";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffe575";
    ctx.font = "bold 23px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("JAVA · PYTHON · SQL · LINUX · NLP · ML", W / 2, 303);

    // Direct contact strip under role pill (crisp, bold, high contrast)
    ctx.fillStyle = "#133252";
    ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("singhyadender2002@gmail.com  ·  Rajasthan, India", W / 2, 352);

    // Concise bio paragraph (larger font & stronger ink contrast)
    ctx.fillStyle = "#10263d";
    ctx.textAlign = "center";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    wrapText(
      ctx,
      "B.E. CSE (2025) building reliable apps, normalized SQL layers, automated workflows & ML/NLP services.",
      W / 2,
      400,
      W - 148,
      31,
      3
    );

    // 4 bold metric tiles
    const tiles = [
      { k: "90%", v: "NLP Accuracy", ch: "nlp" },
      { k: "300+", v: "RBAC Records", ch: "rbac" },
      { k: "IJSRET", v: "Published Paper", ch: "recsys" },
      { k: "TOP 10", v: "60+ Teams", ch: "experience" }
    ];
    const tileW = 200;
    const gap = 22;
    const startX = (W - (tileW * 4 + gap * 3)) / 2;
    const ty = 486;

    tiles.forEach((t, i) => {
      const tx = startX + i * (tileW + gap);
      const hovered = this.hoverId === `home-tile-${t.ch}`;
      roundRectPath(ctx, tx, ty, tileW, 92, 12);
      ctx.fillStyle = hovered ? "#1e4b7a" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = hovered ? "#f8d958" : "#1c436b";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = hovered ? "#c9f05e" : "#b82828";
      ctx.font = "bold 32px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(t.k, tx + tileW / 2, ty + 34);

      ctx.fillStyle = hovered ? "#e9f6ff" : "#18334e";
      ctx.font = "bold 16px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(t.v, tx + tileW / 2, ty + 68);

      this.addHit(`home-tile-${t.ch}`, tx, ty, tileW, 92, `Open ${t.v}`, () => {
        this.setChannel(t.ch);
      });
    });

    // Quick launch CTA buttons
    const btnY = 602;
    const ctas = [
      { id: "cta-proj", x: 184, w: 204, label: "EXPLORE PROJECTS", bg: "#c93836", fg: "#ffffff", fn: () => this.setChannel("projects") },
      { id: "cta-labs", x: 410, w: 204, label: "TRY LIVE LABS", bg: "#173454", fg: "#c9f05e", fn: () => this.setChannel("rbac") },
      { id: "cta-cv", x: 636, w: 204, label: "RESUME / CV", bg: "#f8d958", fg: "#173454", fn: () => this.setChannel("resume") }
    ];
    ctas.forEach((b) => {
      roundRectPath(ctx, b.x, btnY, b.w, 48, 10);
      ctx.fillStyle = this.hoverId === b.id ? "#111f30" : b.bg;
      ctx.fill();
      ctx.strokeStyle = "#173454";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = this.hoverId === b.id ? "#ffffff" : b.fg;
      ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(b.label, b.x + b.w / 2, btnY + 25);
      this.addHit(b.id, b.x, btnY, b.w, 48, b.label, b.fn);
    });

    this.drawFooterStatus(ctx);
  }

  drawProjects(ctx) {
    this.drawGridBackground(ctx, "#82c8e2", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    const pIdx = this.state.projectIndex % PROJECTS.length;
    const proj = PROJECTS[pIdx];

    // Header row
    roundRectPath(ctx, 44, 88, W - 88, H - 156, 16);
    ctx.fillStyle = "rgba(244, 251, 255, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Project selector pills
    PROJECTS.forEach((item, idx) => {
      const bx = 68 + idx * 296;
      const bw = 280;
      const by = 110;
      const active = idx === pIdx;
      roundRectPath(ctx, bx, by, bw, 46, 9);
      ctx.fillStyle = active ? "#173454" : "#d7edf9";
      ctx.fill();
      ctx.strokeStyle = active ? "#f8d958" : "#2d6094";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = active ? "#c9f05e" : "#173454";
      ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(`${idx + 1}. ${item.shortTitle}`, bx + bw / 2, by + 24);

      this.addHit(`proj-tab-${idx}`, bx, by, bw, 46, item.title, () => {
        this.setProjectIndex(idx);
      });
    });

    // Title & date
    ctx.textAlign = "left";
    ctx.fillStyle = "#b82828";
    ctx.font = "bold 29px 'SFMono-Regular', Menlo, Consolas, monospace";
    wrapText(ctx, proj.title, 72, 200, W - 180, 36, 2);

    ctx.fillStyle = "#2b598a";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`BUILT: ${proj.date}   |   METRICS: ${proj.metrics.join(" · ")}`, 72, 272);

    // Stack tags
    let sx = 72;
    proj.stack.forEach((tag) => {
      const tw = ctx.measureText(tag).width + 26;
      roundRectPath(ctx, sx, 296, tw, 34, 8);
      ctx.fillStyle = "#1d4f82";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(tag, sx + tw / 2, 314);
      sx += tw + 12;
    });

    // Bullets
    ctx.textAlign = "left";
    ctx.fillStyle = "#173454";
    ctx.font = "19px 'SFMono-Regular', Menlo, Consolas, monospace";
    let cy = 362;
    proj.highlights.forEach((line) => {
      ctx.fillStyle = "#c93836";
      ctx.fillText("▸", 74, cy);
      ctx.fillStyle = "#16304c";
      cy = wrapText(ctx, line, 102, cy, W - 178, 27, 2) + 12;
    });

    // Bottom project controls
    const btnY = 606;
    const prevId = "proj-prev";
    roundRectPath(ctx, 72, btnY, 150, 48, 10);
    ctx.fillStyle = this.hoverId === prevId ? "#173454" : "#d7edf9";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = this.hoverId === prevId ? "#fff" : "#173454";
    ctx.textAlign = "center";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("◀ PREV", 147, btnY + 25);
    this.addHit(prevId, 72, btnY, 150, 48, "Previous Project", () => this.setProjectIndex(pIdx - 1));

    const demoId = "proj-demo";
    roundRectPath(ctx, 248, btnY, 316, 48, 10);
    ctx.fillStyle = this.hoverId === demoId ? "#a62422" : "#c93836";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("LAUNCH LIVE LAB ON TV ▶", 406, btnY + 25);
    this.addHit(demoId, 248, btnY, 316, 48, "Launch Live Lab", () => this.setChannel(proj.demoChannel));

    const modalId = "proj-details";
    roundRectPath(ctx, 590, btnY, 184, 48, 10);
    ctx.fillStyle = this.hoverId === modalId ? "#204e80" : "#f8d958";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.stroke();
    ctx.fillStyle = this.hoverId === modalId ? "#fff" : "#173454";
    ctx.fillText("CASE STUDY", 682, btnY + 25);
    this.addHit(modalId, 590, btnY, 184, 48, "Open Full Case Study", () => {
      if (this.callbacks.onOpenModal) this.callbacks.onOpenModal("projects", proj.id);
    });

    const nextId = "proj-next";
    roundRectPath(ctx, 800, btnY, 150, 48, 10);
    ctx.fillStyle = this.hoverId === nextId ? "#173454" : "#d7edf9";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.stroke();
    ctx.fillStyle = this.hoverId === nextId ? "#fff" : "#173454";
    ctx.fillText("NEXT ▶", 875, btnY + 25);
    this.addHit(nextId, 800, btnY, 150, 48, "Next Project", () => this.setProjectIndex(pIdx + 1));

    this.drawFooterStatus(ctx);
  }

  drawRbac(ctx) {
    this.drawGridBackground(ctx, "#7bc7dc", "rgba(255,255,255,0.24)");
    this.drawTopBar(ctx);

    const res = evaluateRbac(this.state.rbacRole);

    roundRectPath(ctx, 44, 88, W - 88, H - 156, 16);
    ctx.fillStyle = "rgba(15, 36, 60, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#c9f05e";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#c9f05e";
    ctx.font = "bold 28px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("RBAC ACCESS LAB // UMS PORTAL", 72, 130);

    // Zero breaches badge
    roundRectPath(ctx, W - 360, 108, 288, 44, 10);
    ctx.fillStyle = "#165742";
    ctx.fill();
    ctx.strokeStyle = "#48df9f";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#b8ffdd";
    ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("0 UNAUTHORIZED BREACHES", W - 216, 131);

    // Role buttons
    ctx.textAlign = "left";
    ctx.fillStyle = "#9fd1f5";
    ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("SELECT ROLE:", 72, 186);

    RBAC_ROLES.forEach((role, idx) => {
      const bx = 224 + idx * 176;
      const by = 164;
      const bw = 160;
      const active = role === this.state.rbacRole;
      roundRectPath(ctx, bx, by, bw, 44, 9);
      ctx.fillStyle = active ? "#f8d958" : "#1e426b";
      ctx.fill();
      ctx.strokeStyle = active ? "#ffffff" : "#4b7cb0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#173454" : "#d9efff";
      ctx.font = "bold 19px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(role.toUpperCase(), bx + bw / 2, by + 23);

      this.addHit(`rbac-${role}`, bx, by, bw, 44, `Test ${role} Role`, () => {
        this.setRbacRole(role);
      });
    });

    // Permission rows
    res.rows.forEach((row, idx) => {
      const ry = 232 + idx * 62;
      roundRectPath(ctx, 72, ry, W - 144, 52, 9);
      ctx.fillStyle = row.allowed ? "rgba(25, 114, 83, 0.36)" : "rgba(180, 44, 48, 0.3)";
      ctx.fill();
      ctx.strokeStyle = row.allowed ? "rgba(86, 232, 169, 0.55)" : "rgba(255, 114, 114, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#f2f8ff";
      ctx.font = "bold 19px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(row.action, 96, ry + 21);

      ctx.fillStyle = "#9ec3e6";
      ctx.font = "14px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(row.scope, 96, ry + 41);

      roundRectPath(ctx, W - 210, ry + 9, 116, 34, 7);
      ctx.fillStyle = row.allowed ? "#22c55e" : "#e04747";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#081c2e";
      ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(row.allowed ? "ALLOW" : "DENY", W - 152, ry + 27);
    });

    // Summary line
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8d958";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(
      `ROLE: ${res.role.toUpperCase()}  |  ALLOWED: ${res.allowedCount}  |  DENIED: ${res.deniedCount}  |  RECORDS: ${res.recordsManaged}+`,
      72,
      636
    );

    this.drawFooterStatus(ctx);
  }

  drawNlp(ctx) {
    this.drawGridBackground(ctx, "#84cce4", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    const res = this.state.nlpResult;

    roundRectPath(ctx, 44, 88, W - 88, H - 156, 16);
    ctx.fillStyle = "rgba(18, 41, 66, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#f8d958";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8d958";
    ctx.font = "bold 28px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("NLP QUERY RESOLUTION ENGINE", 72, 130);

    roundRectPath(ctx, W - 318, 108, 246, 44, 10);
    ctx.fillStyle = "#c93836";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("BENCHMARK: 90% ACC", W - 195, 131);

    // Query display box
    roundRectPath(ctx, 72, 174, W - 144, 58, 10);
    ctx.fillStyle = "#0e2238";
    ctx.fill();
    ctx.strokeStyle = "#6cc8eb";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#6cc8eb";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("QUERY >", 92, 204);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
    const shownQ = this.state.nlpQuery.length > 52 ? `${this.state.nlpQuery.slice(0, 52)}...` : this.state.nlpQuery;
    ctx.fillText(shownQ, 188, 204);

    // Tokens & Intent box
    ctx.fillStyle = "#9fd1f5";
    ctx.font = "bold 16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("TOKENS:", 72, 260);
    let tx = 160;
    (res.tokens.length ? res.tokens.slice(0, 7) : ["(none)"]).forEach((tok) => {
      const matched = res.matchedTokens.includes(tok);
      const tw = Math.max(58, ctx.measureText(tok).width + 20);
      if (tx + tw > W - 80) return;
      roundRectPath(ctx, tx, 244, tw, 32, 6);
      ctx.fillStyle = matched ? "#c9f05e" : "#224a74";
      ctx.fill();
      ctx.fillStyle = matched ? "#102840" : "#cce5ff";
      ctx.textAlign = "center";
      ctx.font = "bold 15px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(tok, tx + tw / 2, 261);
      tx += tw + 10;
    });

    // Intent & Response Card
    roundRectPath(ctx, 72, 294, W - 144, 184, 12);
    ctx.fillStyle = "rgba(235, 248, 255, 0.96)";
    ctx.fill();
    ctx.strokeStyle = "#1d4f82";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#b82828";
    ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`INTENT: ${res.intent}   |   CONF: ${Math.round(res.confidence * 100)}%`, 96, 330);

    // Confidence bar
    roundRectPath(ctx, 96, 352, W - 192, 16, 8);
    ctx.fillStyle = "#cde6f5";
    ctx.fill();
    roundRectPath(ctx, 96, 352, Math.max(20, (W - 192) * res.confidence), 16, 8);
    ctx.fillStyle = res.confidence >= 0.8 ? "#1b9e6c" : "#d97706";
    ctx.fill();

    ctx.fillStyle = "#173454";
    ctx.font = "20px 'SFMono-Regular', Menlo, Consolas, monospace";
    wrapText(ctx, res.response, 96, 400, W - 196, 30, 3);

    // Sample query buttons directly clickable on TV!
    ctx.fillStyle = "#c9f05e";
    ctx.font = "bold 16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("CLICK A SAMPLE QUERY (OR USE KEYBOARD DRAWER BELOW):", 72, 508);

    NLP_SAMPLE_QUERIES.forEach((sample, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 72 + col * 448;
      const by = 526 + row * 48;
      const bw = 432;
      const active = this.state.nlpQuery === sample;
      roundRectPath(ctx, bx, by, bw, 38, 8);
      ctx.fillStyle = active ? "#f8d958" : "#214b76";
      ctx.fill();
      ctx.strokeStyle = active ? "#fff" : "#5e98cc";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = active ? "#173454" : "#e3f2ff";
      ctx.font = "bold 15px 'SFMono-Regular', Menlo, Consolas, monospace";
      const label = sample.length > 42 ? `${sample.slice(0, 42)}...` : sample;
      ctx.fillText(`▸ ${label}`, bx + 14, by + 20);

      this.addHit(`nlp-q-${idx}`, bx, by, bw, 38, "Run Sample Query", () => {
        this.setNlpQuery(sample);
      });
    });

    this.drawFooterStatus(ctx);
  }

  drawRecsys(ctx) {
    this.drawGridBackground(ctx, "#89d0e8", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    const { activeTags, ranked } = this.state.recsysOutput;

    roundRectPath(ctx, 44, 88, W - 88, H - 156, 16);
    ctx.fillStyle = "rgba(243, 250, 255, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#b82828";
    ctx.font = "bold 28px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("COSINE SIMILARITY RECOMMENDER", 72, 130);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1d4f82";
    ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("IJSRET VOL. 9 · ISSUE 3", W - 72, 130);

    // Toggleable skill tags
    ctx.textAlign = "left";
    ctx.fillStyle = "#173454";
    ctx.font = "bold 16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("TOGGLE INTEREST TAGS:", 72, 174);

    RECSYS_TAGS.forEach((tag, idx) => {
      const bx = 72 + idx * 111;
      const by = 194;
      const bw = 102;
      const active = activeTags.includes(tag);
      roundRectPath(ctx, bx, by, bw, 40, 9);
      ctx.fillStyle = active ? "#173454" : "#d9edf9";
      ctx.fill();
      ctx.strokeStyle = active ? "#c9f05e" : "#5e90bd";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#c9f05e" : "#173454";
      ctx.font = "bold 15px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(tag, bx + bw / 2, by + 21);

      this.addHit(`rec-tag-${tag}`, bx, by, bw, 40, `Toggle ${tag}`, () => {
        this.toggleRecsysTag(tag);
      });
    });

    // Ranked list
    ranked.slice(0, 5).forEach((item, idx) => {
      const ry = 258 + idx * 78;
      roundRectPath(ctx, 72, ry, W - 144, 66, 10);
      ctx.fillStyle = idx === 0 ? "#fffbe5" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? "#c93836" : "#b8d6ea";
      ctx.lineWidth = idx === 0 ? 2.5 : 1.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = idx === 0 ? "#b82828" : "#173454";
      ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(`#${idx + 1}  ${item.title}`, 94, ry + 24);

      ctx.fillStyle = "#3f6282";
      ctx.font = "15px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(item.subtitle, 94, ry + 47);

      // Similarity bar
      const barX = W - 340;
      const barW = 165;
      roundRectPath(ctx, barX, ry + 22, barW, 20, 10);
      ctx.fillStyle = "#d9ebf7";
      ctx.fill();
      roundRectPath(ctx, barX, ry + 22, Math.max(12, barW * item.score), 20, 10);
      ctx.fillStyle = idx === 0 ? "#c93836" : "#1d6fb8";
      ctx.fill();

      ctx.textAlign = "right";
      ctx.fillStyle = "#173454";
      ctx.font = "bold 20px 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText(item.score.toFixed(2), W - 92, ry + 33);

      this.addHit(`rec-item-${item.id}`, 72, ry, W - 144, 66, `Open ${item.title}`, () => {
        this.setChannel(item.target.channel, { projectIndex: item.target.projectIndex });
      });
    });

    this.drawFooterStatus(ctx);
  }

  drawExperience(ctx) {
    this.drawGridBackground(ctx, "#84cce4", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    roundRectPath(ctx, 44, 88, W - 88, H - 156, 16);
    ctx.fillStyle = "rgba(244, 251, 255, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 3;
    ctx.stroke();

    const exp = EXPERIENCE[0];
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#b82828";
    ctx.font = "bold 24px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("EXPERIENCE", 72, 128);

    ctx.fillStyle = "#173454";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`${exp.company}  ·  ${exp.period}`, 72, 162);
    ctx.fillStyle = "#2b598a";
    ctx.font = "bold 17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(exp.role, 72, 190);

    ctx.font = "17px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillStyle = "#1c3652";
    let y = 224;
    exp.highlights.slice(0, 2).forEach((h) => {
      ctx.fillStyle = "#c93836";
      ctx.fillText("▸", 74, y);
      ctx.fillStyle = "#1c3652";
      y = wrapText(ctx, h, 98, y, W - 170, 24, 2) + 10;
    });

    // Education Card
    roundRectPath(ctx, 72, 342, W - 144, 118, 12);
    ctx.fillStyle = "#173454";
    ctx.fill();
    ctx.fillStyle = "#f8d958";
    ctx.font = "bold 21px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`EDUCATION  ·  ${EDUCATION.period}`, 96, 376);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 19px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(EDUCATION.institution, 96, 408);
    ctx.fillStyle = "#bfe2ff";
    ctx.font = "16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(EDUCATION.degree, 96, 438);

    // Certs & Achievements two columns
    roundRectPath(ctx, 72, 480, 424, 170, 12);
    ctx.fillStyle = "#e3f3fc";
    ctx.fill();
    ctx.strokeStyle = "#2b598a";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#173454";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("CERTIFICATIONS", 92, 508);
    ctx.font = "15px 'SFMono-Regular', Menlo, Consolas, monospace";
    CERTIFICATIONS.forEach((c, i) => {
      ctx.fillStyle = "#16304c";
      ctx.fillText(`• ${c.title} (${c.issuer})`, 92, 540 + i * 27);
    });

    roundRectPath(ctx, 520, 480, 432, 170, 12);
    ctx.fillStyle = "#fff8dc";
    ctx.fill();
    ctx.strokeStyle = "#c98b18";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#8a4f00";
    ctx.font = "bold 18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("ACHIEVEMENTS & LEADERSHIP", 540, 508);
    ctx.font = "15px 'SFMono-Regular', Menlo, Consolas, monospace";
    ACHIEVEMENTS.forEach((a, i) => {
      ctx.fillStyle = "#2d2410";
      ctx.fillText(`★ ${a.badge}: ${a.title.slice(0, 28)}`, 540, 540 + i * 32);
    });

    this.drawFooterStatus(ctx);
  }


  drawMusic(ctx) {
    this.drawGridBackground(ctx, "#7bc7dc", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    const W = 1024;
    const ms = (typeof window !== "undefined" && window.__yadenderMusicState) || {
      playing: false,
      trackIndex: 0,
      title: "Free Your Mind",
      artists: "Prospa, Cloonee, Sybil",
      progress: 0,
      elapsed: 0,
      duration: 30,
      beat: 0,
      energy: 0,
      tracks: [{ title: "Free Your Mind", artists: "Prospa, Cloonee, Sybil", ms: 201700 }]
    };
    const tracks = Array.isArray(ms.tracks) && ms.tracks.length ? ms.tracks : [{ title: "Free Your Mind", artists: "Prospa, Cloonee, Sybil", ms: 201700 }];
    const curIdx = Math.max(0, Math.min(tracks.length - 1, Number(ms.trackIndex) || 0));
    const tr = tracks[curIdx] || tracks[0];
    const playing = !!ms.playing;
    const energy = Math.max(0.15, Number(ms.energy) || 0.5);
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

    // Header title
    ctx.textAlign = "left";
    ctx.fillStyle = "#173454";
    ctx.font = "800 30px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText("MY SHAZAM TRACKS // YADENDER SINGH", 46, 158);

    // Retro badge right
    roundRectPath(ctx, 790, 126, 188, 38, 10);
    ctx.fillStyle = "#173454";
    ctx.fill();
    ctx.fillStyle = "#c9f05e";
    ctx.font = "800 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("RETRO TAPE DECK · CH-08", 884, 151);

    // Now playing card
    roundRectPath(ctx, 46, 188, 932, 206, 16);
    ctx.fillStyle = "rgba(246, 252, 254, 0.94)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#173454";
    ctx.stroke();

    // Spinning cassette illustration
    const cx = 76;
    const cy = 218;
    const cw = 178;
    const ch = 108;
    roundRectPath(ctx, cx, cy, cw, ch, 10);
    ctx.fillStyle = "#1d3557";
    ctx.fill();
    ctx.strokeStyle = "#0e2238";
    ctx.lineWidth = 2;
    ctx.stroke();
    // cassette label
    roundRectPath(ctx, cx + 18, cy + 16, cw - 36, 42, 6);
    ctx.fillStyle = "#f8d958";
    ctx.fill();
    ctx.fillStyle = "#173454";
    ctx.font = "800 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("MY SHAZAM", cx + cw / 2, cy + 34);
    ctx.font = "700 9px ui-monospace, monospace";
    ctx.fillText("RETRO MIX TAPE", cx + cw / 2, cy + 48);

    // Two spinning reels
    const reelSpin = t * (playing ? 4.5 : 0.4);
    for (const side of [-1, 1]) {
      const rx = cx + cw / 2 + side * 44;
      const ry = cy + 76;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(reelSpin * side);
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fillStyle = "#0b1928";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#c9f05e";
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(11, 0);
        ctx.strokeStyle = "#9bd6e8";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#c9f05e";
      ctx.fill();
      ctx.restore();
    }

    // Track text
    ctx.textAlign = "left";
    ctx.fillStyle = "#c93836";
    ctx.font = "800 13px ui-monospace, monospace";
    ctx.fillText(playing ? "▶️ NOW PLAYING · 30s RETRO PREVIEW" : "❚❚ PAUSED · PRESS PLAY", 278, 218);

    ctx.fillStyle = "#173454";
    ctx.font = "800 27px ui-monospace, SFMono-Regular, Menlo, monospace";
    const titleStr = String(tr.title || "Unknown Track").slice(0, 34);
    ctx.fillText(titleStr, 278, 252);

    ctx.fillStyle = "#355577";
    ctx.font = "600 16px ui-monospace, monospace";
    ctx.fillText(String(tr.artists || "").slice(0, 46), 278, 278);

    // Progress bar
    const prog = Math.max(0, Math.min(1, Number(ms.progress) || 0));
    roundRectPath(ctx, 278, 302, 410, 12, 6);
    ctx.fillStyle = "#cfe3ec";
    ctx.fill();
    roundRectPath(ctx, 278, 302, Math.max(8, 410 * prog), 12, 6);
    ctx.fillStyle = "#c93836";
    ctx.fill();
    ctx.fillStyle = "#173454";
    ctx.font = "700 12px ui-monospace, monospace";
    const fmt = (sec) => {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    };
    ctx.fillText(`${fmt(ms.elapsed)} / ${fmt(ms.duration || 30)}`, 698, 314);

    // Equalizer bars right side
    const eqX = 790;
    for (let i = 0; i < 14; i++) {
      const phase = t * 5.2 + i * 0.7;
      const amp = playing ? (0.25 + 0.75 * Math.abs(Math.sin(phase)) * energy) : 0.12;
      const bh = Math.max(5, Math.round(52 * amp));
      roundRectPath(ctx, eqX + i * 11, 268 - bh, 7, bh, 2);
      ctx.fillStyle = i % 3 === 0 ? "#c93836" : (i % 3 === 1 ? "#173454" : "#2c8f5c");
      ctx.fill();
    }

    // Controls row inside card
    const ctrlY = 342;
    const btnH = 38;
    const drawBtn = (id, x, w, label, bg, fg, fn) => {
      roundRectPath(ctx, x, ctrlY, w, btnH, 8);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = "#173454";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = "800 14px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(label, x + w / 2, ctrlY + 24);
      this.addHit(id, x, ctrlY, w, btnH, label, fn);
    };

    drawBtn("mus-prev", 274, 84, "◀ PREV", "#f8d958", "#173454", () => { if (window.__yadenderMusic) window.__yadenderMusic.prev(); });
    drawBtn("mus-toggle", 366, 118, playing ? "❚❚ PAUSE" : "▶ PLAY", "#c93836", "#ffffff", () => { if (window.__yadenderMusic) window.__yadenderMusic.toggle(); });
    drawBtn("mus-next", 492, 84, "NEXT ▶", "#f8d958", "#173454", () => { if (window.__yadenderMusic) window.__yadenderMusic.next(); });
    drawBtn("mus-stop", 584, 118, "⏹ STOP/EXIT", "#7a1f1f", "#ffffff", () => { if (window.__yadenderMusic) window.__yadenderMusic.close(); });
    drawBtn("mus-spotify", 710, 132, "SPOTIFY ↗", "#2c8f5c", "#ffffff", () => { const btn = document.getElementById("ym-spotify"); if (btn) btn.click(); });
    drawBtn("mus-home", 850, 98, "HOME", "#e6f2f7", "#173454", () => this.setChannel("home"));

    // Playlist panel
    roundRectPath(ctx, 46, 408, 932, 208, 14);
    ctx.fillStyle = "rgba(240, 249, 252, 0.90)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#173454";
    ctx.font = "800 15px ui-monospace, monospace";
    ctx.fillText(`PLAYLIST · ${tracks.length} TRACKS · MY SHAZAM TRACKS`, 64, 436);
    ctx.textAlign = "right";
    ctx.font = "700 13px ui-monospace, monospace";
    ctx.fillStyle = "#355577";
    ctx.fillText(`TRACK ${curIdx + 1}/${tracks.length}`, 958, 436);

    const visibleCount = 5;
    let start = Math.max(0, curIdx - 2);
    if (start + visibleCount > tracks.length) start = Math.max(0, tracks.length - visibleCount);
    const rowH = 33;
    for (let r = 0; r < visibleCount; r++) {
      const idx = start + r;
      if (idx >= tracks.length) break;
      const item = tracks[idx];
      const ry = 448 + r * rowH;
      const active = idx === curIdx;
      if (active) {
        roundRectPath(ctx, 60, ry, 904, rowH - 4, 7);
        ctx.fillStyle = "rgba(201, 56, 54, 0.16)";
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = active ? "#c93836" : "#173454";
      ctx.font = active ? "800 14px ui-monospace, monospace" : "600 14px ui-monospace, monospace";
      const label = `${String(idx + 1).padStart(2, "0")}. ${item.title} — ${item.artists}`;
      ctx.fillText(label.slice(0, 88), 74, ry + 21);

      ctx.textAlign = "right";
      ctx.fillStyle = active ? "#c93836" : "#355577";
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillText(fmt((item.ms || 0) / 1000), 948, ry + 21);

      this.addHit(`mus-row-${idx}`, 60, ry, 904, rowH - 4, `Play ${item.title}`, () => {
        if (window.__yadenderMusic) window.__yadenderMusic.playIndex(idx, true);
      });
    }

    // Retro marquee ticker bar
    roundRectPath(ctx, 46, 626, 932, 38, 8);
    ctx.fillStyle = "#173454";
    ctx.fill();
    ctx.save();
    roundRectPath(ctx, 46, 626, 932, 38, 8);
    ctx.clip();
    const slogan = [
      "KEEP BUILDING · SHIP CLEAN CODE",
      "DEBUG + LEARN · SYSTEMS + AI",
      "JAVA · PYTHON · SQL · LINUX · NLP · ML",
      "MY SHAZAM TRACKS · YADENDER SINGH"
    ][curIdx % 4];
    const ticker = `★ ${slogan} ★ NOW PLAYING: ${tr.title} — ${tr.artists} ★ RETRO CRT TAPE DECK ★ `;
    ctx.font = "800 15px ui-monospace, monospace";
    ctx.fillStyle = "#c9f05e";
    ctx.textAlign = "left";
    const tw = ctx.measureText(ticker).width;
    const scroll = (t * 68) % (tw + 100);
    ctx.fillText(ticker, 64 - scroll, 651);
    ctx.fillText(ticker, 64 - scroll + tw + 100, 651);
    ctx.restore();

    this.drawFooterStatus(ctx);
  }


  drawXpDesktop(ctx) {
    this.drawGridBackground(ctx, "#1d5fd1", "rgba(255,255,255,0.18)");
    this.drawTopBar(ctx);

    // Classic XP Bliss-like sky/grass gradient
    const grad = ctx.createLinearGradient(0, 88, 0, 720);
    grad.addColorStop(0, "#1c6dd0");
    grad.addColorStop(0.48, "#63b4f4");
    grad.addColorStop(0.54, "#5ab03f");
    grad.addColorStop(1, "#1d6a28");
    ctx.fillStyle = grad;
    ctx.fillRect(24, 88, 976, 630);

    // Clouds
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    for (const [cx, cy, rx, ry] of [[170, 160, 95, 28], [340, 138, 72, 22], [760, 170, 110, 30]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // XP desktop icons
    const icons = [
      { id: "projects", label: "My Projects", x: 56, y: 126, emoji: "📁" },
      { id: "resume", label: "My Resume", x: 56, y: 238, emoji: "📄" },
      { id: "music", label: "My Music", x: 56, y: 350, emoji: "💿" },
      { id: "about", label: "About Me", x: 876, y: 126, emoji: "💻" },
      { id: "games", label: "Games", x: 876, y: 238, emoji: "🕹️" },
      { id: "contact", label: "Contact Me", x: 876, y: 350, emoji: "✉️" },
      { id: "paint", label: "Paint", x: 170, y: 516, emoji: "🎨" },
      { id: "notepad", label: "Notepad", x: 282, y: 516, emoji: "📝" },
      { id: "browser", label: "Explorer", x: 394, y: 516, emoji: "🌐" },
      { id: "media", label: "Media Player", x: 506, y: 516, emoji: "🎬" },
      { id: "guestbook", label: "Guestbook", x: 618, y: 516, emoji: "📖" },
      { id: "recycle", label: "Recycle Bin", x: 730, y: 516, emoji: "🗑️" }
    ];

    for (const ic of icons) {
      roundRectPath(ctx, ic.x, ic.y, 94, 82, 10);
      ctx.fillStyle = "rgba(12, 34, 72, 0.55)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.34)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = "32px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ic.emoji, ic.x + 47, ic.y + 44);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.fillText(ic.label, ic.x + 47, ic.y + 70);
      this.addHit("xp-ic-" + ic.id, ic.x, ic.y, 94, 82, "Open " + ic.label, () => {
        this.setChannel(ic.id);
        if (typeof window.__yadenderOpenXpApp === "function") window.__yadenderOpenXpApp(ic.id);
      });
    }

    // XP taskbar (using roundRectPath, never ctx.roundRect)
    ctx.fillStyle = "#1d5fd1";
    ctx.fillRect(24, 666, 976, 42);
    roundRectPath(ctx, 32, 671, 112, 32, 8);
    ctx.fillStyle = "#2f9e44";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 14px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText("⊞ start", 44, 692);

    ctx.font = "700 12px ui-monospace, monospace";
    ctx.fillStyle = "#dbeafe";
    ctx.fillText("YADENDER XP // COMPUTER SCREEN APPS ON CRT TV", 158, 692);
    ctx.textAlign = "right";
    ctx.fillText("CLICK ICON / TAB TO OPEN APP", 988, 692);

    // Prompt bar
    roundRectPath(ctx, 230, 616, 564, 38, 10);
    ctx.fillStyle = "rgba(10, 28, 58, 0.86)";
    ctx.fill();
    ctx.strokeStyle = "#c9f05e";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#c9f05e";
    ctx.font = "800 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("MY RESUME · PROJECTS · MUSIC · GAMES · PAINT · EXPLORER · MEDIA", 512, 640);

    this.drawFooterStatus(ctx);
  }

  drawXpApp(ctx, appId) {
    const metaMap = {
      about: { title: "ABOUT ME", icon: "💻", desc: "Software Engineer (B.E. CSE 2025) · Java · Python · SQL · Linux · NLP · ML · Rajasthan, India." },
      projects: { title: "MY PROJECTS", icon: "📁", desc: "University RBAC Portal · NLP Query Engine · Content Recommendation Service · IJSRET Published." },
      resume: { title: "MY RESUME", icon: "📄", desc: "B.E. CSE (Chandigarh University 2021-2025) · Medro Hi-Tech Technical Solutions · Certifications." },
      music: { title: "MY MUSIC", icon: "💿", desc: "My Shazam Tracks (100 tracks) · Spotify playlist + XP Music Player." },
      contact: { title: "CONTACT ME", icon: "✉️", desc: "singhyadender2002@gmail.com · +91-7878699700 · GitHub: YadenderSingh" },
      games: { title: "GAMES FOLDER", icon: "🕹️", desc: "Mines · Solitaire · Pinball · Grass Snake · Inbox Zero · Reversi · Headline Rush." },
      notepad: { title: "NOTEPAD", icon: "📝", desc: "Notes, snippets, welcome.txt from Yadender XP desktop." },
      paint: { title: "PAINT", icon: "🎨", desc: "Classic MS Paint style canvas inside the CRT monitor." },
      browser: { title: "YADENDER EXPLORER", icon: "🌐", desc: "Browse projects, links, and GitHub inside Yadender XP." },
      media: { title: "MEDIA PLAYER", icon: "🎬", desc: "Play project videos and media inside the XP desktop." },
      guestbook: { title: "GUESTBOOK", icon: "📖", desc: "Leave a message in Yadender XP guestbook." },
      recycle: { title: "RECYCLE BIN", icon: "🗑️", desc: "Inspect or restore archived items." }
    };
    const meta = metaMap[appId] || metaMap.about;

    this.drawGridBackground(ctx, "#7bc7dc", "rgba(255,255,255,0.24)");
    this.drawTopBar(ctx);

    // XP Window Frame
    roundRectPath(ctx, 56, 136, 912, 520, 12);
    ctx.fillStyle = "#ece9d8";
    ctx.fill();
    ctx.strokeStyle = "#0054e3";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Title bar
    const tg = ctx.createLinearGradient(60, 140, 60, 184);
    tg.addColorStop(0, "#3b8eed");
    tg.addColorStop(1, "#0054e3");
    roundRectPath(ctx, 62, 142, 900, 40, 8);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 18px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(meta.icon + "  " + meta.title + " — YADENDER XP", 80, 168);

    // Close btn
    roundRectPath(ctx, 922, 149, 28, 24, 4);
    ctx.fillStyle = "#d9534f";
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 14px monospace";
    ctx.textAlign = "center";
    ctx.fillText("✕", 936, 166);

    // Body
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(76, 194, 872, 398);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.strokeRect(76, 194, 872, 398);

    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 28px ui-monospace, monospace";
    ctx.fillText(meta.title, 106, 256);

    ctx.fillStyle = "#334155";
    ctx.font = "600 16px ui-monospace, monospace";
    ctx.fillText(meta.desc, 106, 306);

    ctx.fillStyle = "#0054e3";
    ctx.font = "800 15px ui-monospace, monospace";
    ctx.fillText("▶ OPEN FULL INTERACTIVE YADENDER XP APP INSIDE CRT MONITOR", 106, 370);

    // Open full XP app button
    roundRectPath(ctx, 106, 408, 340, 48, 10);
    ctx.fillStyle = "#0054e3";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 15px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("OPEN " + meta.title + " ON CRT", 276, 438);
    this.addHit("xp-open-" + appId, 106, 408, 340, 48, "Open " + meta.title, () => {
      if (typeof window.__yadenderOpenXpApp === "function") window.__yadenderOpenXpApp(appId);
    });

    // Back to desktop
    roundRectPath(ctx, 466, 408, 240, 48, 10);
    ctx.fillStyle = "#2f9e44";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("◀ XP DESKTOP", 586, 438);
    this.addHit("xp-back-" + appId, 466, 408, 240, 48, "Back to XP Desktop", () => {
      this.setChannel("home");
    });

    // Status bar
    ctx.fillStyle = "#d6d2c2";
    ctx.fillRect(76, 562, 872, 30);
    ctx.fillStyle = "#1e293b";
    ctx.font = "700 13px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText("YADENDER XP // " + meta.title + " · COMPUTER SCREEN APP INSIDE CRT TV", 92, 582);

    this.drawFooterStatus(ctx);
  }

  drawResume(ctx) {
    this.drawGridBackground(ctx, "#87cde6", "rgba(255,255,255,0.28)");
    this.drawTopBar(ctx);

    roundRectPath(ctx, 76, 112, W - 152, 536, 18);
    ctx.fillStyle = "rgba(248, 253, 255, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#b82828";
    ctx.font = "bold 46px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("RESUME / CV", W / 2, 188);

    ctx.fillStyle = "#173454";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(PROFILE.name, W / 2, 240);

    ctx.fillStyle = "#2b598a";
    ctx.font = "18px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText(`${PROFILE.location}  ·  ${PROFILE.phone}`, W / 2, 276);
    ctx.fillText(PROFILE.email, W / 2, 308);

    // Big clickable buttons right on the CRT
    const openBtn = { id: "cv-open", x: 162, y: 368, w: 320, h: 72 };
    roundRectPath(ctx, openBtn.x, openBtn.y, openBtn.w, openBtn.h, 12);
    ctx.fillStyle = this.hoverId === openBtn.id ? "#9e1f1f" : "#c93836";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("OPEN RESUME PDF", openBtn.x + openBtn.w / 2, openBtn.y + 37);
    this.addHit(openBtn.id, openBtn.x, openBtn.y, openBtn.w, openBtn.h, "Open Resume PDF", () => {
      if (this.callbacks.onOpenResume) this.callbacks.onOpenResume();
    });

    const dlBtn = { id: "cv-dl", x: 542, y: 368, w: 320, h: 72 };
    roundRectPath(ctx, dlBtn.x, dlBtn.y, dlBtn.w, dlBtn.h, 12);
    ctx.fillStyle = this.hoverId === dlBtn.id ? "#224e7f" : "#173454";
    ctx.fill();
    ctx.strokeStyle = "#c9f05e";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#c9f05e";
    ctx.font = "bold 22px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("DOWNLOAD CV", dlBtn.x + dlBtn.w / 2, dlBtn.y + 37);
    this.addHit(dlBtn.id, dlBtn.x, dlBtn.y, dlBtn.w, dlBtn.h, "Download CV", () => {
      if (this.callbacks.onDownloadResume) this.callbacks.onDownloadResume();
    });

    // Secondary actions
    const copyBtn = { id: "cv-copy", x: 262, y: 472, w: 500, h: 52 };
    roundRectPath(ctx, copyBtn.x, copyBtn.y, copyBtn.w, copyBtn.h, 10);
    ctx.fillStyle = this.hoverId === copyBtn.id ? "#ffe47a" : "#f8d958";
    ctx.fill();
    ctx.strokeStyle = "#173454";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#173454";
    ctx.font = "bold 19px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("COPY EMAIL: singhyadender2002@gmail.com", copyBtn.x + copyBtn.w / 2, copyBtn.y + 27);
    this.addHit(copyBtn.id, copyBtn.x, copyBtn.y, copyBtn.w, copyBtn.h, "Copy Email", () => {
      if (this.callbacks.onCopyEmail) this.callbacks.onCopyEmail();
    });

    ctx.fillStyle = "#3f6282";
    ctx.font = "16px 'SFMono-Regular', Menlo, Consolas, monospace";
    ctx.fillText("FILE: ./Yadender_Singh_CV.pdf   ·   GITHUB: /YadenderSingh", W / 2, 578);

    this.drawFooterStatus(ctx);
  }

  renderFrame(dt = 0.016) {
    if (this.state && this.state.channel === "music") this.dirty = true;

    this.elapsed += dt;

    // Power-on / off collapse transition
    const targetPower = this.state.powered ? 1 : 0;
    const prevPower = this.powerAnim;
    if (Math.abs(this.powerAnim - targetPower) > 0.005) {
      this.powerAnim += (targetPower - this.powerAnim) * Math.min(1, dt * 11);
      this.dirty = true;
    } else {
      this.powerAnim = targetPower;
    }

    if (!this.bootComplete && this.state.powered) {
      if (this.elapsed >= this.bootDuration) {
        this.bootComplete = true;
        this.triggerStatic(0.18);
      }
      this.dirty = true;
    }

    if (this.staticTimer > 0) {
      this.staticTimer = Math.max(0, this.staticTimer - dt);
      this.updateNoiseTile();
      this.dirty = true;
    }

    // Subtle periodic phosphor flicker (very lightweight redraw every few frames is unnecessary unless dirty)
    if (!this.dirty && prevPower === this.powerAnim) {
      return false;
    }

    this.dirty = false;
    const ctx = this.ctx;
    this.hitRegions = [];

    if (this.powerAnim <= 0.02) {
      ctx.fillStyle = "#11161e";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(this.scanlineCanvas, 0, 0);
      return true;
    }

    ctx.save();
    if (this.powerAnim < 0.99) {
      ctx.fillStyle = "#0e151e";
      ctx.fillRect(0, 0, W, H);
      const sy = Math.max(0.015, this.powerAnim);
      ctx.translate(W / 2, H / 2);
      ctx.scale(Math.min(1, this.powerAnim * 1.35), sy);
      ctx.translate(-W / 2, -H / 2);
    }

    if (!this.bootComplete) {
      this.drawBoot(ctx);
    } else {
      switch (this.state.channel) {
        case "home":
          this.drawXpDesktop(ctx);
          break;
        case "about":
        case "projects":
        case "resume":
        case "music":
        case "contact":
        case "games":
        case "notepad":
        case "paint":
        case "browser":
        case "media":
        case "guestbook":
        case "recycle":
          this.drawXpApp(ctx, this.state.channel);
          break;
        default:
          this.drawXpDesktop(ctx);
      }
    }

    // CRT static burst on channel switch
    if (this.staticTimer > 0) {
      const alpha = Math.min(0.85, this.staticTimer * 3.1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.noiseCanvas, 0, 0, W, H);
      // Bright horizontal sync roll bar
      const bandY = ((this.elapsed * 900) % H);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(0, bandY, W, 18);
      ctx.restore();
    }

    // Scanlines + vignette + glass sheen
    ctx.drawImage(this.scanlineCanvas, 0, 0);

    // Subtle white glow flash right as power closes
    if (this.powerAnim < 0.35 && this.powerAnim > 0.02) {
      ctx.fillStyle = `rgba(220, 248, 255, ${0.75 - this.powerAnim})`;
      ctx.fillRect(0, H * 0.44, W, H * 0.12);
    }

    ctx.restore();
    return true;
  }
}
