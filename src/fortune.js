// 末位签卡「寄给来年」：按今年的口味和本人的回答，推荐今年记录里没出现过、你大概率不知道的真实作品。
// 仪式、候选顺序、本轮开启的互动项，都由这一次生成的种子决定；同一次生成里不变。
// 后端接口没有变，所以推荐名录写在前端。每一条推荐都以你今年的一条偏好作依据（basis 是亮点 id）。
import { state } from "./store.js";
import { h } from "./util.js";
import { seeded, pick, shuffle, rollSeed } from "./motion.js";
import { norm } from "../shared/catalog.js";
import { picks } from "./qa.js";

// 名录、排除规则和归一化都在 shared/catalog.js
export const ritualOf = (seed) => RITUALS[Math.floor(seeded(seed ^ 0x51ed)() * 3)];
// 这一次的互动项（甩动翻页之外再开 1 到 3 项）
const extrasOf = (seed) => {
  const r = seeded((seed ^ 0x9e3779b9) >>> 0);
  return shuffle(["parallax", "magnet", "dent", "stamp"], r).slice(0, 1 + Math.floor(r() * 3)).sort().join();
};

// 给新一轮生成抽种子：仪式和互动项不跟上一轮重样（同一个人连着做两次，一眼能看出是新的）
let lastRitual = "", lastExtras = "";
export function freshSeed() {
  let seed = rollSeed();
  for (let tries = 0; tries < 24 && (ritualOf(seed) === lastRitual || extrasOf(seed) === lastExtras); tries++) seed = rollSeed();
  lastRitual = ritualOf(seed);
  lastExtras = extrasOf(seed);
  return seed;
}

// 来年固定三项：一首单曲、一部电影、一款游戏。专辑不顶歌，剧集不顶电影；拿不到有依据的推荐就给探索推荐，并照实标出来
const THREE = ["music", "film", "game"];
const SLOT = { music: "一首歌", film: "一部电影", game: "一款游戏" };
export const SLOT_NAME = SLOT;
const RITUALS = ["draw", "scratch", "shake"];
const PAPERS = [
  { paper: "#F3EEE4", ink: "#1B1A18" },
  { paper: "#F4EFE4", ink: "#171717" },
  { paper: "#15161A", ink: "#F4F1EA" },
  { paper: "#E9E2D3", ink: "#201D1A" },
];

// 某一类的候选：本人换掉过、已经体验过的都不再来
export function poolOf(a, kind, seed, exclude = []) {
  const qs = Array.isArray(state.questions) ? state.questions : [];
  return picks(a, qs, state.answers || {}, { seed, kind, limit: 8, exclude });
}
// 生成末位那张签卡。plan 里是设计结果（不含签卡）；keep 是上一张签卡（改答重算、整理台换一张时保住仪式、喜欢过的和已经体验过的）
export function buildFortune(seed, plan, { keep, skip = [] } = {}) {
  const a = state.analysis || {};
  const year = Number(state.year) || 2026;
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => x.id);
  const cards = (plan?.cards || []).filter((c) => c.layout !== "fortune" && c.layout !== "persona");
  const r = seeded((seed ^ 0x9e3779b9) >>> 0);
  const ritual = keep?.ritual || ritualOf(seed);
  const signature = keep?.signature || String(Math.floor(seeded(seed ^ 0xabcd)() * 10000)).padStart(4, "0");
  // 互动项：甩动翻页必开，再从其余四项里开 1 到 3 项，共 2 到 4 项
  let interactions = keep?.interactions || ["fling", ...shuffle(["parallax", "magnet", "dent", "stamp"], r).slice(0, 1 + Math.floor(r() * 3))];
  if (ritual === "scratch" && !interactions.includes("erase")) interactions = [...interactions, "erase"];

  const rejected = [...new Set([...skip, ...(keep?.rejected || [])].map(norm))];
  const experienced = [...new Set((keep?.experienced || []).map(norm))];
  const liked = new Set((keep?.groups || []).flatMap((g) => (g.candidates || []).filter((c) => c.liked).map((c) => norm(c.title))));
  const groups = THREE.map((key) => {
    const pool = poolOf(a, key, seed, [...rejected, ...experienced]);
    const old = keep?.groups?.find((g) => g.key === key);
    const candidates = pool.map((p) => ({ ...p, liked: liked.has(norm(p.title)) }));
    // 这一类重算之后，本人正看着的那一部还在，就还停在它上面
    const stay = old?.candidates?.[old.current] ? candidates.findIndex((c) => norm(c.title) === norm(old.candidates[old.current].title)) : -1;
    return { kind: SLOT[key], key, candidates, current: stay >= 0 ? stay : 0 };
  });
  const anyExplore = groups.some((g) => g.candidates[g.current]?.explore);
  const grounded = groups.filter((g) => g.candidates.length && !g.candidates[g.current].explore).length;

  const accents = [...new Set(cards.map((c) => c.palette?.accent).filter((x) => /^#[0-9a-f]{6}$/i.test(x || "")))];
  const no = cards.reduce((m, c) => Math.max(m, Number(/^c(\d+)$/.exec(c.id || "")?.[1]) || 0), 0) + 1;
  return {
    id: keep?.id || `c${no}`,
    layout: "fortune",
    chapter: "寄给来年",
    eyebrow: `寄给 ${year + 1}`,
    title: "明年，先放这三样。",
    seed,
    ritual,
    signature,
    interactions,
    groups,
    rejected: [...rejected],
    experienced: [...experienced],
    motif: ["dots", "grid", "rules"][Math.floor(seeded(seed ^ 0x77)() * 3)],
    palette: { ...PAPERS[Math.floor(seeded(seed ^ 0x2f6e)() * PAPERS.length)], accent: accents.length ? pick(seed ^ 0x33, accents) : "#D8402C" },
    source: hls.map((x) => x.id),
    sourceLabel: !grounded ? "今年的记录对不上，这三样是探索推荐" : anyExplore ? "按你今年的口味；标「探索推荐」的那一项对不上记录" : "按你今年的口味和你的回答",
  };
}
// 某一项翻到头了：再排一批没出现过的
export function moreOf(spec, gi) {
  const g = spec.groups?.[gi];
  if (!g) return [];
  const shown = [...(g.candidates || []).map((c) => norm(c.title)), ...(spec.rejected || []), ...(spec.experienced || [])];
  const more = poolOf(state.analysis || {}, g.key, (spec.seed ^ g.candidates.length * 7919) >>> 0, shown);
  g.candidates.push(...more);
  return more;
}

// 整理台里对签卡点「换一张」：不调模型，按同一份口味重新挑一轮，仪式和互动项不变，换掉过、体验过的不再出现
export function reroll(card) {
  const fresh = buildFortune(rollSeed(), state.plan, { keep: card });
  const keep = { id: card.id, hidden: !!card.hidden, revealed: card.revealed, palette: card.palette, eyebrow: card.eyebrow, title: card.title };
  for (const k of Object.keys(card)) delete card[k];
  Object.assign(card, fresh, keep);
}

// ---------- 仪式 ----------
export function wireRitual(cardEl, spec, onReveal) {
  const box = cardEl.querySelector(".ft-ritual");
  if (!box || !spec || spec.revealed) return () => {};
  let fired = false;
  const done = () => {
    if (fired) return;
    fired = true;
    spec.revealed = true;
    box.classList.add("is-clear");
    setTimeout(() => box.remove(), 480);
    cardEl.querySelector(".cin")?.classList.remove("ft-wait");
    onReveal?.();
  };
  const wire = { draw: wireDraw, scratch: wireScratch, shake: wireShake }[spec.ritual] || wireDraw;
  return wire(box, done, spec);
}

function wireDraw(box, done) {
  const back = box.querySelector(".ft-back");
  let drag = null;
  const down = (e) => {
    if (e.button) return;
    drag = { id: e.pointerId, x: e.clientX, dx: 0, far: 0 };
    back.classList.add("is-drag");
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    drag.far = Math.max(drag.far, Math.abs(drag.dx));
    back.style.transform = `translate(${(drag.dx * 0.55).toFixed(1)}px, ${(Math.abs(drag.dx) * 0.05).toFixed(1)}px) rotate(${(drag.dx * 0.045).toFixed(2)}deg)`;
  };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    try {
      box.releasePointerCapture(e.pointerId);
    } catch {}
    back.classList.remove("is-drag");
    back.style.transform = "";
    // 抽出去，或者点一下，都算抽牌
    if (Math.abs(d.dx) > 64 || d.far < 8) flip();
  };
  const cancel = () => {
    drag = null;
    back.classList.remove("is-drag");
    back.style.transform = "";
  };
  let flipped = false;
  const flip = () => {
    if (flipped) return;
    flipped = true;
    box.classList.add("is-flip");
    setTimeout(done, 300);
  };
  const key = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    flip();
  };
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", cancel);
  box.addEventListener("keydown", key);
  return () => {
    box.removeEventListener("pointerdown", down);
    box.removeEventListener("pointermove", move);
    box.removeEventListener("pointerup", up);
    box.removeEventListener("pointercancel", cancel);
    box.removeEventListener("keydown", key);
  };
}

// 刮层：一张不透明的涂层盖在结果上，手指抹过的地方变透明，抹开一半就全部揭开
export function eraseLayer(canvas, { onDone, seed = 1, sig = "", ratio = 0.5 } = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 400, hh = canvas.clientHeight || 380;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(hh * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const cs = getComputedStyle(canvas);
  const ink = cs.getPropertyValue("--ink").trim() || "#1b1a18";
  const paper = cs.getPropertyValue("--paper").trim() || "#f3eee4";
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, hh);
  ctx.strokeStyle = paper;
  ctx.globalAlpha = 0.07;
  ctx.lineWidth = 7;
  for (let x = -hh; x < w + hh; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + hh, hh);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = paper;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(Math.min(30, w / 10))}px ${cs.fontFamily}`;
  ctx.fillText("刮开看看", w / 2, hh / 2 - 14);
  ctx.font = `12px ${cs.fontFamily}`;
  ctx.globalAlpha = 0.7;
  if (sig) ctx.fillText(`№ ${sig}`, w / 2, hh / 2 + 20);
  ctx.globalAlpha = 1;

  // 取样用的小图：抹掉的比例从它的透明度里数
  const probe = h("canvas", { width: 24, height: 24 });
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  let left = 0, done = false;
  const check = () => {
    pctx.clearRect(0, 0, 24, 24);
    pctx.drawImage(canvas, 0, 0, 24, 24);
    const d = pctx.getImageData(0, 0, 24, 24).data;
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 40) clear++;
    if (clear / (24 * 24) >= ratio && !done) (done = true), onDone?.();
  };
  canvas.style.touchAction = "none";
  const pos = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * w, y: ((e.clientY - b.top) / b.height) * hh };
  };
  let last = null;
  const scratch = (p) => {
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 52;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    last = p;
    if (++left % 6 === 0) check();
  };
  const down = (e) => {
    last = pos(e);
    scratch(last);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  };
  const move = (e) => {
    if (!last) return;
    scratch(pos(e));
  };
  const up = () => {
    if (last) check();
    last = null;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
  };
}

function wireScratch(box, done, spec) {
  const canvas = h("canvas", { "aria-hidden": "true" });
  box.prepend(canvas);
  const stop = eraseLayer(canvas, { onDone: done, seed: spec.seed, sig: spec.signature });
  const skip = box.querySelector("[data-skip]");
  const onSkip = (e) => {
    e.stopPropagation();
    done();
  };
  skip?.addEventListener("click", onSkip);
  return () => {
    stop();
    skip?.removeEventListener("click", onSkip);
  };
}

function wireShake(box, done) {
  let last = null, peaks = [], fired = false, timer = 0;
  const fire = () => {
    if (fired) return;
    fired = true;
    clearTimeout(timer);
    window.removeEventListener("devicemotion", onMotion);
    box.classList.add("is-shake");
    setTimeout(done, 620);
  };
  // 真的摇：一秒之内两次明显的晃动
  const onMotion = (e) => {
    const g = e.accelerationIncludingGravity;
    if (!g) return;
    if (last && Math.abs(g.x - last.x) + Math.abs(g.y - last.y) > 16) {
      const now = performance.now();
      peaks = peaks.filter((t) => now - t < 900);
      peaks.push(now);
      if (peaks.length >= 2) fire();
    }
    last = { x: g.x, y: g.y };
  };
  window.addEventListener("devicemotion", onMotion);
  // 长按也算摇：没有传感器，或者系统没给权限时，照样揭得开
  let down = null;
  const press = (e) => {
    down = { t: performance.now(), x: e.clientX, y: e.clientY };
    clearTimeout(timer);
    timer = setTimeout(fire, 520);
  };
  const lift = () => clearTimeout(timer);
  // iPhone 上读传感器要先征得同意：轻点一下这张签时问（滑动翻页不问），点了同意，摇才有效
  const tap = (e) => {
    if (fired || !down || performance.now() - down.t > 400 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    try {
      window.DeviceMotionEvent?.requestPermission?.()?.catch?.(() => {});
    } catch {}
  };
  box.addEventListener("pointerdown", press);
  box.addEventListener("pointerup", lift);
  box.addEventListener("pointercancel", lift);
  box.addEventListener("pointerleave", lift);
  box.addEventListener("click", tap);
  const btn = box.querySelector("[data-skip]");
  const onSkip = async (e) => {
    e.stopPropagation();
    try {
      if (typeof window.DeviceMotionEvent?.requestPermission === "function") await window.DeviceMotionEvent.requestPermission();
    } catch {}
    fire();
  };
  btn?.addEventListener("click", onSkip);
  const key = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    fire();
  };
  box.addEventListener("keydown", key);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("devicemotion", onMotion);
    box.removeEventListener("pointerdown", press);
    box.removeEventListener("pointerup", lift);
    box.removeEventListener("pointercancel", lift);
    box.removeEventListener("pointerleave", lift);
    box.removeEventListener("click", tap);
    btn?.removeEventListener("click", onSkip);
    box.removeEventListener("keydown", key);
  };
}
