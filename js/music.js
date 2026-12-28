const PLAYLIST_ID = "6rmbRweMbmm9Ne6DOQiwm6";
const SLOGANS = ["KEEP BUILDING · SHIP CLEAN CODE","DEBUG + LEARN · SYSTEMS + AI","JAVA · PYTHON · SQL · LINUX · NLP · ML","MY SHAZAM TRACKS · YADENDER SINGH"];

const state = {
  crtScreen: null, tracks: [{title:"Free Your Mind",artists:"Prospa, Cloonee, Sybil",ms:201700}],
  playlistName: "My Shazam Tracks", playlistOwner: "Yadender Singh",
  playing: false, mode: "idle", trackIndex: 0, bpm: 114, beat: 0, energy: 0,
  startedAt: 0, pausedElapsed: 0, elapsed: 0, duration: 30, progress: 0,
  audioCtx: null, masterGain: null, noiseBuffer: null, schedulerTimer: null,
  stepIndex: 0, nextStepTime: 0, rafId: null, lcdEl: null, lcdMarqueeEl: null,
  lcdTitleEl: null, lcdPlayBtn: null, lcdProgressFill: null, lcdTimeEl: null,
  spotifyPanel: null, lastUiUpdate: 0, audioEl: null,
  previewCache: new Map(), pending: new Map()
};

const fmt = s => { s = Math.max(0, Math.floor(Number(s) || 0)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };
const getTrack = (i = state.trackIndex) => state.tracks.length ? state.tracks[((i % state.tracks.length) + state.tracks.length) % state.tracks.length] : {title:"Free Your Mind",artists:"Prospa, Cloonee, Sybil",ms:201700};
const durOf = i => { const ms = Number(getTrack(i).ms) || 30000; return Math.min(30, Math.max(12, ms/1000)); };

function ctx() {
  if (state.audioCtx) return state.audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const c = new AC(), g = c.createGain();
  g.gain.value = 0.22; g.connect(c.destination);
  const b = c.createBuffer(1, Math.floor(c.sampleRate), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  state.audioCtx = c; state.masterGain = g; state.noiseBuffer = b;
  return c;
}

function audioEl() {
  if (state.audioEl) return state.audioEl;
  const a = new Audio();
  a.preload = "auto"; a.volume = 0.85;
  a.addEventListener("ended", () => { if (state.playing && state.mode === "preview") next(); });
  a.addEventListener("error", () => { if (state.mode === "preview" && state.playing) startSynth(); });
  a.addEventListener("timeupdate", () => {
    if (state.mode === "preview" && state.playing) {
      state.elapsed = a.currentTime || 0;
      const d = (a.duration && isFinite(a.duration)) ? a.duration : 30;
      state.duration = d; state.progress = d ? state.elapsed / d : 0;
    }
  });
  state.audioEl = a;
  return a;
}

function jsonp(url, ms = 4500) {
  return new Promise(res => {
    const cb = "__ym" + Math.random().toString(36).slice(2).replace(/\./g, "");
    let done = false;
    const s = document.createElement("script");
    const clean = () => { clearTimeout(t); try { delete window[cb]; } catch(e) {} s.remove(); };
    const t = setTimeout(() => { if (done) return; done = true; clean(); res(null); }, ms);
    window[cb] = d => { if (done) return; done = true; clean(); res(d); };
    s.onerror = () => { if (done) return; done = true; clean(); res(null); };
    s.src = `${url}${url.includes("?") ? "&" : "?"}callback=${cb}`;
    document.head.appendChild(s);
  });
}

async function fetchPreview(i) {
  if (state.previewCache.has(i)) return state.previewCache.get(i);
  if (state.pending.has(i)) return state.pending.get(i);
  const tr = getTrack(i), artist = String(tr.artists || "").split(",")[0].trim();
  const p = (async () => {
    let u = null;
    try {
      const d = await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(tr.title + " " + artist)}&output=jsonp`);
      const x = (d && d.data || []).find(x => x && typeof x.preview === "string" && /^https:\/\//.test(x.preview));
      if (x) u = x.preview;
    } catch(e) {}
    if (!u) {
      try {
        const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(tr.title + " " + artist)}&entity=song&limit=1`);
        const x = (d && d.results || [])[0];
        if (x && typeof x.previewUrl === "string") u = x.previewUrl.replace(/^http:/, "https:");
      } catch(e) {}
    }
    state.previewCache.set(i, u || null);
    state.pending.delete(i);
    return u || null;
  })();
  state.pending.set(i, p);
  return p;
}

function tone(f, type, t, dur, gv = 0.25, ff = 1800) {
  const c = state.audioCtx; if (!c || !state.masterGain) return;
  const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
  fl.type = "lowpass"; fl.frequency.setValueAtTime(ff, t);
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gv, t + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl); fl.connect(g); g.connect(state.masterGain);
  o.start(t); o.stop(t + dur + 0.02);
}
function kick(t) {
  const c = state.audioCtx; if (!c || !state.masterGain) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
  g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g); g.connect(state.masterGain); o.start(t); o.stop(t + 0.16);
}
function noise(t, dur, gv, ft = "highpass", ff = 6500) {
  const c = state.audioCtx; if (!c || !state.masterGain || !state.noiseBuffer) return;
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = state.noiseBuffer; fl.type = ft; fl.frequency.setValueAtTime(ff, t);
  g.gain.setValueAtTime(gv, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(state.masterGain); s.start(t); s.stop(t + dur + 0.02);
}

const KEYS = [{r:45,s:[0,3,5,7,10,12]},{r:48,s:[0,2,3,7,8,10,12]},{r:43,s:[0,3,5,6,7,10,12]},{r:50,s:[0,2,4,7,9,12]},{r:41,s:[0,3,5,7,10,12]},{r:46,s:[0,2,3,7,8,10,12]},{r:52,s:[0,2,4,7,9,12]},{r:44,s:[0,3,5,6,7,10,12]}];
function step(n, t) {
  if (!state.audioCtx) return;
  const k = KEYS[((state.trackIndex % KEYS.length) + KEYS.length) % KEYS.length], sec = Math.floor(n / 8) % 4, s = n % 32;
  if (s % 4 === 0) kick(t);
  if (sec >= 1 && s % 8 === 6) kick(t);
  if (s === 8 || s === 24) { noise(t, 0.13, 0.34, "bandpass", 1900); tone(190 + (state.trackIndex % 4) * 12, "triangle", t, 0.1, 0.18, 1300); }
  if (s % 2 === 1) noise(t, 0.032, sec >= 2 ? 0.14 : 0.09, "highpass", 7200);
  if (s % 2 === 0) { const b = k.r + (sec === 3 ? -24 : -12); tone(440 * Math.pow(2, (b - 69) / 12), "sawtooth", t, 0.18, 0.32, 430); }
  const arp = [[0,1,2,1,0,2,1,2],[0,2,1,2,0,1,2,1],[1,2,0,2,1,0,2,1],[0,1,2,0,2,1,2,0]][sec % 4];
  if (s % 2 === 0 || sec >= 2) {
    const deg = arp[(s + state.trackIndex) % arp.length] % k.s.length;
    const note = k.r + 12 + k.s[deg] + (sec === 3 ? 12 : 0);
    tone(440 * Math.pow(2, (note - 69) / 12), sec >= 2 ? "square" : "triangle", t, 0.14, 0.16, 2400);
  }
  if (s % 8 === 0) [0,2,4].forEach((d, j) => tone(440 * Math.pow(2, (k.r + 12 + k.s[Math.min(d, k.s.length - 1)] - 69) / 12), "sine", t + j * 0.01, 0.65, 0.08, 1600));
}

function sched() {
  if (!state.playing || !state.audioCtx || state.mode !== "synth") return;
  const c = state.audioCtx, sd = (60 / state.bpm) / 4;
  if (state.nextStepTime < c.currentTime - 0.2) state.nextStepTime = c.currentTime + 0.05;
  while (state.nextStepTime < c.currentTime + 0.14) {
    step(state.stepIndex, state.nextStepTime);
    state.stepIndex = (state.stepIndex + 1) % 32;
    state.nextStepTime += sd;
  }
}
function startSched() {
  stopSched(); const c = ctx(); if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  state.nextStepTime = c.currentTime + 0.06; state.stepIndex = 0;
  state.schedulerTimer = setInterval(sched, 25);
}
function stopSched() { if (state.schedulerTimer) { clearInterval(state.schedulerTimer); state.schedulerTimer = null; } }
function stopAll() {
  stopSched();
  if (state.audioEl) { try { state.audioEl.pause(); state.audioEl.currentTime = 0; } catch(e) {} }
  if (state.audioCtx && state.audioCtx.state === "running") state.audioCtx.suspend().catch(() => {});
}
function startSynth() {
  const c = ctx(); if (c && c.state === "suspended") c.resume().catch(() => {});
  if (state.audioEl) { try { state.audioEl.pause(); } catch(e) {} }
  state.mode = "synth"; state.bpm = 98 + ((state.trackIndex * 9) % 34);
  state.duration = durOf(state.trackIndex);
  state.startedAt = performance.now() - state.elapsed * 1000;
  state.playing = true; startSched(); updateDock(); sync();
}
function playUrl(u) {
  const a = audioEl(); stopSched();
  state.mode = "preview"; a.src = u; a.currentTime = 0;
  const p = a.play(); if (p && p.catch) p.catch(() => startSynth());
  state.playing = true; updateDock(); sync();
}
function startTrack() {
  const i = state.trackIndex; stopAll();
  state.playing = true; state.elapsed = 0; state.pausedElapsed = 0;
  state.duration = durOf(i); state.progress = 0; state.startedAt = performance.now();
  updateDock();
  if (state.previewCache.get(i)) { playUrl(state.previewCache.get(i)); return; }
  startSynth();
  fetchPreview(i).then(u => { if (state.trackIndex !== i || !state.playing) return; if (u) playUrl(u); });
}

function getState() {
  const tr = getTrack();
  return { playing: state.playing, mode: state.mode, beat: state.beat, energy: state.energy, trackIndex: state.trackIndex, title: tr.title, artists: tr.artists, ms: tr.ms, progress: state.progress, elapsed: state.elapsed, duration: state.duration || 30, bpm: state.bpm, tracks: state.tracks, playlistName: state.playlistName, playlistOwner: state.playlistOwner, playlistId: PLAYLIST_ID };
}
function sync() {
  window.__yadenderMusicState = getState();
  window.__yadenderMusicPlaylist = { name: state.playlistName, owner: state.playlistOwner, playlistId: PLAYLIST_ID, tracks: state.tracks };
}

function dom() {
  if (document.getElementById("yadender-music-style")) return;
  const st = document.createElement("style");
  st.id = "yadender-music-style";
  st.textContent = `#yadender-music-lcd{position:fixed;left:16px;bottom:78px;z-index:60;width:min(520px,calc(100vw - 32px));background:linear-gradient(180deg,#16232a,#0b1419);border:2px solid #3b5560;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.6);color:#c9f05e;font-family:ui-monospace,Menlo,monospace;padding:11px 13px 12px;display:none;user-select:none}#yadender-music-lcd.visible{display:block}.ym-top{display:flex;justify-content:space-between;align-items:center;font-size:10px;letter-spacing:.12em;color:#9ec5a4;text-transform:uppercase;margin-bottom:6px;gap:8px}.ym-lcd-badge{background:#c9f05e;color:#0b1419;padding:1px 6px;border-radius:4px;font-weight:800;font-size:9px}.ym-close{background:#2c1a1a;color:#ff8a8a;border:1px solid #7a3b3b;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:800;cursor:pointer;font-family:inherit}.ym-lcd-window{background:#0b1b16;border:1px solid #2c473e;border-radius:6px;padding:7px 9px;overflow:hidden}.ym-now{font-size:12px;color:#8fe3c0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px;font-weight:700}.ym-marquee-wrap{overflow:hidden;white-space:nowrap}.ym-marquee{display:inline-block;white-space:nowrap;font-size:14px;font-weight:800;color:#c9f05e;animation:ym-scroll 20s linear infinite}@keyframes ym-scroll{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}.ym-progress{height:7px;background:#122820;border-radius:4px;margin-top:8px;overflow:hidden}.ym-progress>i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#c9f05e,#4ade80)}.ym-bottom{display:flex;align-items:center;gap:6px;margin-top:9px;flex-wrap:wrap}.ym-btn{background:#172b25;color:#d7ffd0;border:1px solid #3e6654;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:800;cursor:pointer;font-family:inherit}.ym-btn.play{background:#c9f05e;color:#0b1419;border-color:#c9f05e;min-width:82px}.ym-btn.stop{background:#4a1d1d;color:#ffd0d0;border-color:#8a3a3a}.ym-time{margin-left:auto;font-size:11px;color:#9ec5a4;font-weight:700}#yadender-spotify-panel{position:fixed;right:16px;bottom:82px;z-index:61;width:min(390px,calc(100vw - 32px));background:#0d181e;border:2px solid #3b5560;border-radius:12px;padding:10px;display:none}#yadender-spotify-panel.visible{display:block}#yadender-spotify-panel iframe{width:100%;height:352px;border:0;border-radius:8px}`;
  document.head.appendChild(st);
  const l = document.createElement("div");
  l.id = "yadender-music-lcd";
  l.innerHTML = `<div class="ym-top"><span>♪ RETRO TAPE DECK · MY SHAZAM TRACKS</span><span style="display:flex;align-items:center;gap:6px"><span class="ym-lcd-badge">LCD</span><button class="ym-close" id="ym-close">✕ EXIT</button></span></div><div class="ym-lcd-window"><div class="ym-now" id="ym-now-title">READY · PRESS PLAY</div><div class="ym-marquee-wrap"><div class="ym-marquee" id="ym-marquee">KEEP BUILDING · SHIP CLEAN CODE</div></div><div class="ym-progress"><i id="ym-progress-fill"></i></div></div><div class="ym-bottom"><button class="ym-btn" id="ym-prev">⏮</button><button class="ym-btn play" id="ym-toggle">▶ PLAY</button><button class="ym-btn" id="ym-next">⏭</button><button class="ym-btn stop" id="ym-stop">⏹ EXIT</button><button class="ym-btn" id="ym-tv">📺 TV MUSIC</button><button class="ym-btn" id="ym-spotify">SPOTIFY ↗</button><span class="ym-time" id="ym-time">0:00 / 0:30</span></div>`;
  document.body.appendChild(l);
  state.lcdEl = l; state.lcdMarqueeEl = l.querySelector("#ym-marquee");
  state.lcdTitleEl = l.querySelector("#ym-now-title"); state.lcdPlayBtn = l.querySelector("#ym-toggle");
  state.lcdProgressFill = l.querySelector("#ym-progress-fill"); state.lcdTimeEl = l.querySelector("#ym-time");
  const p = document.createElement("div"); p.id = "yadender-spotify-panel";
  p.innerHTML = `<div style="display:flex;justify-content:space-between;color:#c9f05e;font-family:monospace;font-size:11px;margin-bottom:7px"><span>SPOTIFY · MY SHAZAM TRACKS</span><button class="ym-btn" id="ym-sp-close">✕</button></div><iframe title="My Shazam Tracks" src="https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  document.body.appendChild(p); state.spotifyPanel = p;
  p.querySelector("#ym-sp-close").onclick = () => p.classList.remove("visible");
  l.querySelector("#ym-prev").onclick = prev; l.querySelector("#ym-toggle").onclick = toggle;
  l.querySelector("#ym-next").onclick = next; l.querySelector("#ym-stop").onclick = close;
  l.querySelector("#ym-close").onclick = close;
  l.querySelector("#ym-tv").onclick = () => { if (state.crtScreen && state.crtScreen.setChannel) state.crtScreen.setChannel("music"); if (window.__yadenderZoomToCRT) window.__yadenderZoomToCRT(); if (!state.playing) play(); };
  l.querySelector("#ym-spotify").onclick = () => p.classList.toggle("visible");
}

function updateDock() {
  if (!state.lcdEl) return;
  const tr = getTrack(), sl = SLOGANS[state.trackIndex % SLOGANS.length];
  const tx = `★ ${sl} ★ NOW PLAYING: ${tr.title} — ${tr.artists} ★ MY SHAZAM TRACKS · YADENDER SINGH ★ `;
  state.lcdTitleEl.textContent = `${state.playing ? "▶ PLAYING" : "❚❚ PAUSED"} · ${tr.title.toUpperCase()} — ${tr.artists}`;
  state.lcdMarqueeEl.textContent = tx + tx;
  state.lcdMarqueeEl.style.animation = "none"; void state.lcdMarqueeEl.offsetWidth;
  state.lcdMarqueeEl.style.animation = "ym-scroll 20s linear infinite";
  state.lcdPlayBtn.textContent = state.playing ? "❚❚ PAUSE" : "▶ PLAY";
}
function updTick() {
  if (!state.lcdEl) return;
  const active = state.playing || (state.crtScreen && state.crtScreen.state && state.crtScreen.state.channel === "music");
  state.lcdEl.classList.toggle("visible", !!active);
  state.lcdProgressFill.style.width = Math.round(Math.min(1, state.progress || 0) * 100) + "%";
  state.lcdTimeEl.textContent = `${fmt(state.elapsed)} / ${fmt(state.duration || 30)}`;
  state.lcdPlayBtn.textContent = state.playing ? "❚❚ PAUSE" : "▶ PLAY";
}

function play() {
  if (state.playing && (state.mode === "preview" || state.mode === "synth")) return;
  const c = ctx(); if (c && c.state === "suspended") c.resume().catch(() => {});
  state.playing = true; startTrack();
}
function pause() {
  if (!state.playing) return;
  state.pausedElapsed = state.elapsed || 0; state.playing = false; stopSched();
  if (state.audioEl) try { state.audioEl.pause(); } catch(e) {}
  if (state.audioCtx && state.audioCtx.state === "running") state.audioCtx.suspend().catch(() => {});
  updateDock(); sync();
}
function stop() {
  state.playing = false; stopAll(); state.elapsed = 0; state.pausedElapsed = 0; state.progress = 0; state.mode = "idle";
  updateDock(); updTick(); sync();
}
function close() {
  stop();
  if (state.lcdEl) state.lcdEl.classList.remove("visible");
  if (state.spotifyPanel) state.spotifyPanel.classList.remove("visible");
  if (state.crtScreen && state.crtScreen.state && state.crtScreen.state.channel === "music") state.crtScreen.setChannel("home");
  if (window.__yadenderZoomOut) window.__yadenderZoomOut();
}
function toggle() { state.playing ? pause() : play(); }
function playIndex(i, auto = true) {
  if (!state.tracks.length) return;
  const n = state.tracks.length;
  state.trackIndex = ((i % n) + n) % n;
  state.elapsed = 0; state.pausedElapsed = 0; state.progress = 0;
  state.duration = durOf(state.trackIndex);
  state.bpm = 98 + ((state.trackIndex * 9) % 34); state.stepIndex = 0;
  stopAll(); updateDock();
  if (auto) { state.playing = true; startTrack(); } else { state.playing = false; sync(); }
}
function next() { playIndex(state.trackIndex + 1, true); }
function prev() { playIndex(state.trackIndex - 1, true); }

function tick() {
  if (state.playing) {
    if (state.mode === "preview" && state.audioEl) {
      const a = state.audioEl;
      state.elapsed = a.currentTime || state.elapsed;
      if (a.duration && isFinite(a.duration) && a.duration > 0) state.duration = a.duration;
      state.progress = state.duration ? Math.min(1, state.elapsed / state.duration) : 0;
    } else if (state.mode === "synth") {
      state.elapsed = Math.max(0, (performance.now() - state.startedAt) / 1000);
      state.duration = durOf(state.trackIndex);
      state.progress = Math.min(1, state.elapsed / state.duration);
      if (state.elapsed >= state.duration) next();
    }
    const t = performance.now() / 1000;
    state.beat = Math.max(0, 1 - ((t * (state.bpm / 60)) % 1) * 1.45);
    state.energy = 0.85 + 0.15 * Math.abs(Math.sin(t * 6));
  } else {
    state.beat *= 0.88; state.energy *= 0.92;
  }
  sync();
  const now = performance.now();
  if (now - state.lastUiUpdate > 110) { state.lastUiUpdate = now; updTick(); }
  state.rafId = requestAnimationFrame(tick);
}

export function initMusicPlayer(crt) {
  state.crtScreen = crt; dom(); updateDock(); sync();
  if (!state.rafId) state.rafId = requestAnimationFrame(tick);
  fetch("./data/playlist-snapshot.json").then(r => r.ok ? r.json() : null).then(d => {
    if (d && Array.isArray(d.tracks) && d.tracks.length) {
      state.tracks = d.tracks; state.playlistName = d.name || state.playlistName;
      state.playlistOwner = d.owner || state.playlistOwner; updateDock(); sync();
    }
  }).catch(() => {});
  window.__yadenderMusic = { play, pause, stop, close, toggle, next, prev, playIndex, fetchPreview, getState, get tracks() { return state.tracks; }, playlistId: PLAYLIST_ID };
  window.addEventListener("keydown", e => {
    const t = (e.target && e.target.tagName) || "";
    if (t === "INPUT" || t === "TEXTAREA") return;
    if (e.key.toLowerCase() === "m") { e.preventDefault(); toggle(); }
    else if (e.key === ",") { e.preventDefault(); prev(); }
    else if (e.key === ".") { e.preventDefault(); next(); }
  });
}
