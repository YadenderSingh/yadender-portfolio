// Yadender Portfolio — Inspiring 3D Landing Experience (Acoustic + Dog prompt + Cheering critters)
const NAME_KEY = "yadenderVisitorName";
// "Fast Car" (Tracy Chapman) — top worldwide acoustic classic progression
const FAST_CAR_BARS = [
  { bass: 65.41,  arp: [196.00, 261.63, 329.63, 392.00, 329.63, 261.63, 196.00, 261.63] }, // Cmaj7
  { bass: 98.00,  arp: [146.83, 196.00, 246.94, 293.66, 246.94, 196.00, 146.83, 196.00] }, // G
  { bass: 82.41,  arp: [123.47, 164.81, 196.00, 246.94, 196.00, 164.81, 123.47, 164.81] }, // Em
  { bass: 73.42,  arp: [110.00, 146.83, 185.00, 220.00, 185.00, 146.83, 110.00, 146.83] }  // D
];

let audioCtx = null, master = null, loopTimer = null;
let acousticOn = true, userMuted = false, started = false, cheerDone = false;
const bufferCache = new Map();

window.__yadenderLanding = true;
window.__yadenderCheerUntil = 0;
window.__yadenderDogGreeting = "";

function ensureAudio() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audioCtx = new AC();
  master = audioCtx.createGain();
  master.gain.value = 0.16;
  master.connect(audioCtx.destination);
  return audioCtx;
}

function ksPluckBuffer(ctx, freq, dur = 2.1) {
  const key = Math.round(freq * 10);
  if (bufferCache.has(key)) return bufferCache.get(key);
  const sr = ctx.sampleRate;
  const N = Math.max(2, Math.round(sr / freq));
  const len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % N;
    const v = 0.9965 * 0.5 * (ring[idx] + ring[next]);
    const fade = i > len - 2000 ? Math.max(0, (len - i) / 2000) : 1;
    data[i] = ring[idx] * fade;
    ring[idx] = v;
    idx = next;
  }
  bufferCache.set(key, buf);
  return buf;
}

function pluckNote(freq, when, gainVal = 0.24, pan = 0) {
  if (!audioCtx || !master) return;
  const src = audioCtx.createBufferSource();
  src.buffer = ksPluckBuffer(audioCtx, freq);
  const fl = audioCtx.createBiquadFilter();
  fl.type = "lowpass";
  fl.frequency.setValueAtTime(2800, when);
  fl.frequency.exponentialRampToValueAtTime(900, when + 1.4);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(gainVal, when);
  g.gain.exponentialRampToValueAtTime(0.0008, when + 1.9);
  src.connect(fl);
  fl.connect(g);
  if (audioCtx.createStereoPanner) {
    const p = audioCtx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(master);
  } else {
    g.connect(master);
  }
  src.start(when);
}

function scheduleBar(barIdx, startTime) {
  const bar = FAST_CAR_BARS[barIdx % FAST_CAR_BARS.length];
  const step = 0.285; // ~105 BPM 8th-note feel
  // Thumb bass on beats 1 and 5 (indices 0 and 4)
  pluckNote(bar.bass, startTime, 0.30, -0.15);
  pluckNote(bar.bass * 1.5, startTime + 4 * step, 0.22, -0.15);
  // Fingerpicked strings
  for (let i = 0; i < bar.arp.length; i++) {
    if (i === 0 || i === 4) continue;
    const humanize = (Math.random() - 0.5) * 0.012;
    pluckNote(bar.arp[i], startTime + i * step + humanize, i % 2 === 0 ? 0.20 : 0.16, i % 2 ? 0.22 : -0.18);
  }
  // Subtle recognizable high melody shimmer (Fast Car intro feel)
  const melody = [523.25, 493.88, 392.00, 440.00, 523.25, 587.33, 493.88, 440.00];
  const melNote = melody[barIdx % melody.length];
  pluckNote(melNote, startTime + 6 * step, 0.085, 0.28);
}

function startAcoustic() {
  const ctx = ensureAudio();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  acousticOn = true;
  if (loopTimer) return;
  let bar = 0;
  let nextTime = ctx.currentTime + 0.08;
  const barDur = 0.285 * 8;
  const tick = () => {
    if (!acousticOn || userMuted) return;
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
      return;
    }
    while (nextTime < audioCtx.currentTime + 0.7) {
      scheduleBar(bar++, nextTime);
      nextTime += barDur;
    }
  };
  tick();
  loopTimer = setInterval(tick, 250);
}

function stopAcoustic() {
  acousticOn = false;
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  if (master && audioCtx) {
    try { master.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.15); } catch (e) {}
  }
}

function cheerFlourish() {
  const ctx = ensureAudio();
  if (!ctx || userMuted) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const t = ctx.currentTime + 0.02;
  const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
  notes.forEach((f, i) => pluckNote(f, t + i * 0.08, 0.3, i % 2 ? 0.3 : -0.3));
}

function injectLandingCSS() {
  if (document.getElementById("yadender-landing-css")) return;
  const st = document.createElement("style");
  st.id = "yadender-landing-css";
  st.textContent = `
  /* Hide old HUD/dock/header while on 3D landing */
  body.yl-landing-active #channel-buttons,
  body.yl-landing-active .dock-link,
  body.yl-landing-active #remote-dock,
  body.yl-landing-active .bottom-dock,
  body.yl-landing-active .hud-header,
  body.yl-landing-active .top-left-hud,
  body.yl-landing-active .top-right-actions,
  body.yl-landing-active .top-right-hud,
  body.yl-landing-active header,
  body.yl-landing-active .site-header,
  body.yl-landing-active .hud-top,
  body.yl-landing-active .top-bar,
  body.yl-landing-active .dock,
  body.yl-landing-active .hud-left,
  body.yl-landing-active .hud-right,
  body.yl-landing-active .top-actions,
  body.yl-landing-active #top-hud {
    display: none !important;
  }
  /* YL_KILL_WATERMARK */
  .watermark, .watermark-left, .watermark-right, .bg-word, .bg-title, .giant-word,
  [class*="watermark"], [class*="bg-word"], [class*="bg-title"], [id*="watermark"],
  .hero-bg-text, .background-title, .sky-text {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
  }
  /* Kill old welcome card, watermark, boxes, semicircle/frame overlays */
  .welcome-overlay,
  .watermark, .watermark-left, .watermark-right, .bg-word, .bg-title, .giant-word,
  .viewfinder, #viewfinder, .sky-arc, #sky-arc, .semi-circle, #semi-circle,
  .arc-overlay, #arc-overlay, .frame-overlay, #frame-overlay, .hud-frame, #hud-frame {
    display: none !important;
  }

  #yadender-landing-v2 {
    position: fixed; inset: 0; z-index: 80; pointer-events: none;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 20px 24px 28px;
    transition: opacity 0.45s ease;
  }
  #yadender-landing-v2.fade-out { opacity: 0; pointer-events: none; }
  .yl-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .yl-brand {
    pointer-events: auto; background: rgba(10, 28, 58, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 999px;
    padding: 7px 16px; color: #f8fafc; font-size: 12px; font-weight: 800;
    letter-spacing: 0.08em; backdrop-filter: blur(8px);
  }
  .yl-top-actions { display: flex; gap: 8px; pointer-events: auto; }
  .yl-pill-btn {
    background: rgba(10, 28, 58, 0.74); color: #d7f4ff;
    border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 999px;
    padding: 7px 14px; font-family: inherit; font-size: 12px; font-weight: 800;
    cursor: pointer; backdrop-filter: blur(8px);
  }
  .yl-pill-btn:hover { border-color: #c9f05e; color: #c9f05e; }

  .yl-stage {
    pointer-events: auto; align-self: center; width: min(640px, 94vw);
    background: linear-gradient(180deg, rgba(12, 28, 58, 0.86), rgba(6, 16, 36, 0.92));
    border: 2px solid rgba(201, 240, 94, 0.55); border-radius: 20px;
    box-shadow: 0 22px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.18);
    padding: 18px 20px 18px; color: #f1f7ff; backdrop-filter: blur(12px);
    margin-bottom: 10px;
  }
  .yl-dog-row { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
  .yl-dog-avatar {
    width: 48px; height: 48px; border-radius: 14px; flex: 0 0 48px;
    background: radial-gradient(circle at 35% 30%, #ffd47a, #e29a35);
    border: 2px solid #fff3d1; display: grid; place-items: center; font-size: 26px;
    box-shadow: 0 6px 18px rgba(0,0,0,0.35);
  }
  .yl-bubble {
    flex: 1; background: rgba(255, 255, 255, 0.95); color: #16304d;
    border-radius: 14px; padding: 10px 14px; position: relative;
    font-size: 13.5px; font-weight: 700; line-height: 1.45;
    box-shadow: 0 8px 22px rgba(0,0,0,0.28);
  }
  .yl-bubble b { color: #b8322f; }
  .yl-input-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .yl-input {
    flex: 1; min-width: 190px; background: rgba(5, 14, 32, 0.9);
    border: 1.5px solid rgba(125, 211, 252, 0.45); border-radius: 12px;
    padding: 11px 14px; color: #fff; font-family: inherit; font-size: 14px;
    outline: none;
  }
  .yl-input:focus { border-color: #c9f05e; box-shadow: 0 0 0 3px rgba(201, 240, 94, 0.22); }
  .yl-btn-cheer {
    background: linear-gradient(135deg, #f8d958, #f59e0b);
    color: #172033; border: none; border-radius: 12px;
    padding: 11px 16px; font-family: inherit; font-size: 13px; font-weight: 900;
    cursor: pointer;
  }
  .yl-btn-enter {
    background: linear-gradient(135deg, #dbff62, #4ade80);
    color: #07180c; border: none; border-radius: 12px;
    padding: 11px 18px; font-family: inherit; font-size: 13.5px; font-weight: 900;
    cursor: pointer; box-shadow: 0 10px 26px rgba(74, 222, 128, 0.4);
  }
  .yl-btn-enter:hover { filter: brightness(1.05); transform: translateY(-1px); }
  .yl-foot {
    display: flex; justify-content: space-between; align-items: center;
    margin-top: 12px; font-size: 11px; color: #9dc0e6; gap: 8px;
  }

  /* YL_CORNER_BOX_CSS */
  .yl-stage, .yl-foot, .yl-bubble, .yl-dog-row, .yl-input-row { display: none !important; }
  .yl-corner-box {
    position: fixed; right: 18px; bottom: 18px; z-index: 86;
    pointer-events: auto;
    width: min(290px, calc(100vw - 36px));
    background: rgba(8, 20, 44, 0.36);
    border: 1px solid rgba(255, 255, 255, 0.30);
    border-radius: 14px;
    padding: 12px 14px;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
    color: #f1f7ff;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .yl-corner-title {
    font-size: 12px; font-weight: 800; color: #fff7d6;
    margin-bottom: 8px; letter-spacing: .02em;
  }
  /* YL_CORNER_V2_CSS */
  .yl-corner-row { display: flex; flex-direction: column; gap: 7px; align-items: stretch; }
  .yl-corner-enter { width: 100%; padding: 9px 14px; font-size: 13px; }
  .yl-corner-err { color: #ff9b9b !important; font-weight: 700; }
  .yl-corner-input {
    flex: 1; min-width: 0;
    background: rgba(5, 14, 32, 0.68);
    border: 1.5px solid rgba(125, 211, 252, 0.55);
    border-radius: 9px;
    padding: 8px 10px;
    color: #fff;
    font-family: inherit;
    font-size: 12.5px;
    outline: none;
  }
  .yl-corner-input:focus { border-color: #c9f05e; box-shadow: 0 0 0 2px rgba(201,240,94,0.22); }
  .yl-corner-enter {
    background: linear-gradient(135deg, #dbff62, #4ade80);
    color: #07180c; border: none; border-radius: 9px;
    padding: 8px 14px;
    font-family: inherit; font-size: 12.5px; font-weight: 900;
    cursor: pointer; white-space: nowrap;
  }
  .yl-corner-enter:hover { filter: brightness(1.05); }
  .yl-corner-note {
    margin-top: 7px; font-size: 10px; color: #a9c7ea;
  }

  @media (max-width: 640px) {
    .yl-stage { padding: 14px; }
    .yl-dog-avatar { width: 40px; height: 40px; flex-basis: 40px; font-size: 22px; }
  }
  `;
  document.head.appendChild(st);
}


function hideOldHudDuringLanding() {
  // YL_DIRECT_WATERMARK_KILL: hide giant standalone SOFTWARE / ENGINEER background words
  const killGiant = () => {
    document.querySelectorAll("body *").forEach((el) => {
      if (!el || el.closest("#yadender-landing-v2") || el.id === "scene-container" || el.id === "yadender-music-lcd") return;
      // check direct text nodes only (so brand pill "YADENDER SINGH · SOFTWARE ENGINEER" is untouched)
      let direct = "";
      el.childNodes.forEach((n) => { if (n.nodeType === 3) direct += n.textContent; });
      direct = direct.trim();
      const cs = window.getComputedStyle(el);
      const fs = parseFloat(cs.fontSize || "0");
      const isStandaloneWord = /^(SOFTWARE|ENGINEER|SOFTWARE\s+ENGINEER)$/i.test(direct);
      const isHugeBg = fs >= 36 && /SOFTWARE|ENGINEER/i.test(direct) && !/YADENDER/i.test(direct);
      if (isStandaloneWord || isHugeBg) {
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("opacity", "0", "important");
        el.dataset.ylHidden = "1";
        if (el.parentElement && el.parentElement.children.length === 1) {
          el.parentElement.style.setProperty("display", "none", "important");
        }
      }
    });
  };
  killGiant();
  setTimeout(killGiant, 100);
  setTimeout(killGiant, 400);
  // YL_ROBUST_WATERMARK_KILL
  document.querySelectorAll("*").forEach((el) => {
    if (!el || el.closest("#yadender-landing-v2") || el.id === "scene-container" || el.id === "yadender-music-lcd") return;
    const txt = (el.textContent || "").trim();
    const cs = window.getComputedStyle(el);
    const fs = parseFloat(cs.fontSize || "0");
    const isGiantWord = /^(SOFTWARE|ENGINEER|SOFTWARE\s+ENGINEER)$/i.test(txt) && el.children.length === 0;
    const isHugeBg = fs >= 44 && /SOFTWARE|ENGINEER/i.test(txt) && !el.closest("#yadender-landing-v2");
    if (isGiantWord || isHugeBg) {
      el.style.setProperty("display", "none", "important");
      el.dataset.ylHidden = "1";
    }
  });
  // Hide giant SOFTWARE / ENGINEER watermark elements
  document.querySelectorAll("div, span, h1, h2, p, section").forEach((el) => {
    if (!el) return;
    if (el.closest("#yadender-landing-v2") || el.id === "scene-container" || el.id === "yadender-music-lcd") return;
    const txt = (el.textContent || "").trim();
    if ((txt === "SOFTWARE" || txt === "ENGINEER" || txt === "SOFTWARE ENGINEER") && el.children.length === 0) {
      el.style.setProperty("display", "none", "important");
      el.dataset.ylHidden = "1";
    }
  });
  const keep = new Set(["yadender-landing-v2", "yadender-music-lcd"]);
  document.querySelectorAll("body > *").forEach((el) => {
    if (!el || keep.has(el.id)) return;
    const cs = getComputedStyle(el);
    if (cs.position === "fixed" && el.id !== "scene-container" && !el.id.includes("landing")) {
      // hide fixed HUD/docks/modals except scene & landing
      if (el.id !== "yadender-spotify-panel") {
        el.dataset.ylHidden = "1";
        el.style.setProperty("display", "none", "important");
      }
    }
  });
}
function showOldHudAfterLanding() {
  document.querySelectorAll('[data-yl-hidden="1"]').forEach((el) => {
    el.style.removeProperty("display");
    delete el.dataset.ylHidden;
  });
  document.body.classList.remove("yl-landing-active");
}

function mountLanding() {
  injectLandingCSS();
  document.body.classList.add('yl-landing-active');
  hideOldHudDuringLanding();
  window.__yadenderLanding = true;
  if (document.getElementById("yadender-landing-v2")) return;

  const root = document.createElement("div");
  root.id = "yadender-landing-v2";
  root.innerHTML = `
    <div class="yl-top">
      <div class="yl-brand">YADENDER SINGH · SOFTWARE ENGINEER</div>
      <div class="yl-top-actions">
        <button class="yl-pill-btn" id="yl-audio-toggle" title="Toggle acoustic guitar">♪ FAST CAR: ON</button>
      </div>
    </div>

    <div class="yl-corner-box" id="yl-corner-box">
      <div class="yl-corner-row">
        <input class="yl-corner-input" id="yl-name-input" type="text" maxlength="30" placeholder="Your name *" autocomplete="off" />
        <input class="yl-corner-input" id="yl-email-input" type="email" maxlength="60" placeholder="Your email ID *" autocomplete="off" />
        <button class="yl-corner-enter" id="yl-enter-btn">Enter</button>
      </div>
      <div class="yl-corner-note" id="yl-corner-note">Name + valid email required to enter</div>
    </div>
  `;
  document.body.appendChild(root);

  const nameInput = root.querySelector("#yl-name-input");
  const emailInput = root.querySelector("#yl-email-input");
  const enterBtn = root.querySelector("#yl-enter-btn");
  const audioBtn = root.querySelector("#yl-audio-toggle");
  const noteEl = root.querySelector("#yl-corner-note");

  let prevName = "", prevEmail = "";
  try {
    prevName = localStorage.getItem("yadenderVisitorName") || sessionStorage.getItem("yadenderVisitorName") || "";
    prevEmail = localStorage.getItem("yadenderVisitorEmail") || sessionStorage.getItem("yadenderVisitorEmail") || "";
  } catch (e) {}
  if (prevName) nameInput.value = prevName;
  if (prevEmail) emailInput.value = prevEmail;
  if (prevName && prevEmail) {
    noteEl.textContent = "Saved ✓ — press Enter to continue";
  }

  function refreshAudioLabel() {
    audioBtn.textContent = userMuted ? "♪ FAST CAR: OFF" : "♪ FAST CAR: ON";
  }

  function isValidEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(v || "").trim());
  }

  function enterPortfolio() {
    const name = (nameInput.value || "").trim();
    const email = (emailInput.value || "").trim();
    if (!name) {
      noteEl.classList.add("yl-corner-err");
      noteEl.textContent = "Please enter your name to enter.";
      nameInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      noteEl.classList.add("yl-corner-err");
      noteEl.textContent = "Please enter a valid email ID (e.g. name@domain.com).";
      emailInput.focus();
      return;
    }
    noteEl.classList.remove("yl-corner-err");
    const nowIso = new Date().toISOString();
    try {
      localStorage.setItem("yadenderVisitorName", name);
      localStorage.setItem("yadenderVisitorEmail", email);
      localStorage.setItem("yadenderVisited", "true");
      localStorage.setItem("yadenderVisitedAt", nowIso);
      sessionStorage.setItem("yadenderVisitorName", name);
      sessionStorage.setItem("yadenderVisitorEmail", email);
      sessionStorage.setItem("yadenderVisited", "true");
    } catch (e) {}
    window.__yadenderVisitRecord = { name, email, visitedAt: nowIso };
    window.__yadenderDogGreeting = `Welcome, ${name}! 🎉`;
    window.__yadenderCheerUntil = performance.now() + 2400;
    noteEl.textContent = `Welcome, ${name} ✓`;
    cheerFlourish();

    window.__yadenderLanding = false;
    stopAcoustic();
    root.classList.add("fade-out");
    setTimeout(() => {
      root.style.display = "none";
      showOldHudAfterLanding();
    }, 460);
  }

  const onEnterKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      enterPortfolio();
    }
  };
  nameInput.addEventListener("keydown", onEnterKey);
  emailInput.addEventListener("keydown", onEnterKey);
  enterBtn.addEventListener("click", enterPortfolio);

  audioBtn.addEventListener("click", () => {
    userMuted = !userMuted;
    if (userMuted) stopAcoustic();
    else { audioCtx = null; master = null; loopTimer = null; startAcoustic(); }
    refreshAudioLabel();
  });

  // Autoplay Fast Car acoustic on any move/hover/touch/key
  const kickAudio = () => {
    if (!userMuted && window.__yadenderLanding !== false) {
      startAcoustic();
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    }
  };
  ["mousemove", "pointermove", "mouseenter", "pointerdown", "touchstart", "keydown", "wheel", "scroll"].forEach((ev) => {
    window.addEventListener(ev, kickAudio, { passive: true });
    document.addEventListener(ev, kickAudio, { passive: true });
  });
  kickAudio();
  const unlockTimer = setInterval(() => {
    if (window.__yadenderLanding === false) { clearInterval(unlockTimer); return; }
    kickAudio();
    if (audioCtx && audioCtx.state === "running") clearInterval(unlockTimer);
  }, 250);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountLanding);
} else {
  mountLanding();
}

window.__yadenderLandingAudio = { start: startAcoustic, stop: stopAcoustic };
