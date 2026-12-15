// 动效：每次生成抽一个种子（state.seed），入场方向、时序、装饰位置都从种子长出来。
// 浏览同一套贺卡时种子不变，换一套才换。只在全屏翻卡里挂，整理台、编辑预览和导出都不带。
import { h } from "./util.js";
import { CARD_W, CARD_H, postmarkSvg, yearOnCard } from "./cards.js";

export const rollSeed = () => {
  const u = new Uint32Array(1);
  try {
    crypto.getRandomValues(u);
  } catch {}
  return (u[0] || Math.floor(Math.random() * 4294967296)) >>> 0 || 1;
};

// mulberry32：同一个种子给同一串数，所以同一套贺卡每次翻到都是同一个样子
export function seeded(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const at = (r, arr) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const pick = (seed, arr) => at(seeded(seed)(), arr || [null]);
export function shuffle(arr, r) {
  const a = (arr || []).slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 非线性的错峰：越靠后的元素等得越久，再加一点由种子决定的抖动
export const stagger = (seed, i, base = 36) => Math.round(base * Math.pow(i, 1.7) + seeded((seed ^ Math.imul(i + 1, 7919)) >>> 0)() * base * 1.4);

// 每张卡的入场主方向、翻页时往哪一侧滑、滑多少
export function planFor(seed, i) {
  const r = seeded((seed ^ Math.imul(i + 1, 2654435761)) >>> 0);
  return {
    primary: at(r(), ["L", "R", "T", "B"]),
    dir: r() < 0.5 ? -1 : 1,
    mag: +(6 + r() * 8).toFixed(1), // 滑出卡片宽度的百分之几
    ry: +(6 + r() * 10).toFixed(1),
    rz: +((r() - 0.5) * 5).toFixed(2),
    base: 26 + r() * 22, // 错峰的基准毫秒
  };
}

// 哪类元素用哪几种进场
const KINDS = [
  [".stamp, .seal, .postmark", ["mStamp"]], // 印章盖下
  [".tile", ["mPop", "mSide", "mFloat"]],
  [".bg, .photo", ["mZoom"]],
  [".print", ["mFloat"]], // 纸片飘落
  [".num-wrap", ["mPop"]], // 过冲
  [".theme, .h-display, .h-serif, .lines", ["mSide", "mSide", "mDrop", "mChars"]], // 左右弹入 / 翻页落下 / 字符错位
  [".eyebrow, .addr, .cf, .tag, .chip, .flag", ["mTicket", "mChars", "mSide"]], // 票根抽出
];
// 本机拼的两张卡有自己的时序（选择器、进场、等多少毫秒、走多久），不走抽签：
// 人格卡：键帽先浮起、落下回弹，称号和短评顺势显现；关联页：两个来源先合拢，对得上的那一样再落到结论里
const SCORE = {
  persona: [
    [".ps-art", "psRise", 40, 1.25],
    [".ps-shadow", "psShadow", 40, 1.25],
    [".eyebrow", "mTicket", 120, 0.8],
    [".ps-faint, .ps-orbit", "psFade", 320, 0.9],
    [".ps-title", "psText", 560, 0.8],
    [".ps-blurb", "psText", 680, 0.8],
    [".ps-foot", "psText", 860, 0.7],
    [".seal", "mStamp", 900, 0.9],
    [".cf", "mTicket", 980, 0.8],
  ],
  link: [
    [".lk-side.l", "lkL", 60, 0.9],
    [".lk-side.r", "lkR", 60, 0.9],
    [".lk-x", "psFade", 520, 0.5],
    [".lk-common", "lkDrop", 620, 0.9],
    [".lk-insight", "psText", 900, 0.8],
    [".lk-caution", "psText", 1000, 0.7],
    [".lk-ask, .lk-note", "psText", 1100, 0.7],
  ],
};
const EASES = ["cubic-bezier(.22,.61,.36,1)", "cubic-bezier(.34,1.3,.64,1)", "cubic-bezier(.2,.9,.28,1.16)"];
const SIDES = ["L", "R", "T", "B"];
const DIRS = { L: [1, 0], R: [-1, 0], T: [0, 1], B: [0, -1] }; // 指向卡片内部

// 给卡片里每个要进场的元素写下：用哪种进场、从哪个方向来、等多久、往哪个方向退场
export function decorate(card, seed, i) {
  const plan = planFor(seed, i);
  const nodes = [...card.querySelectorAll(".rv, .grow, .growx, .bg, .photo, .print, .tile")].filter((n, k, all) => all.indexOf(n) === k);
  const maxIdx = nodes.reduce((m, n) => Math.max(m, Number(n.style.getPropertyValue("--i")) || 0), 0);
  nodes.forEach((n, k) => {
    const r = seeded((seed ^ Math.imul(k + 11, 7919)) >>> 0);
    const rule = KINDS.find(([sel]) => n.matches(sel));
    let kind = rule ? at(r(), rule[1]) : at(r(), ["mSide", "mPop", "mFloat"]);
    if (n.classList.contains("grow")) kind = "cardGrow";
    else if (n.classList.contains("growx")) kind = "cardGrowX";
    const idx = Number(n.style.getPropertyValue("--i")) || Math.min(k, 3);
    const cue = (SCORE[card.dataset.layout] || []).find(([sel]) => n.matches(sel));
    // 大多数元素从这张卡的主方向进来，少数从别的方向
    const from = r() < 0.68 ? plan.primary : at(r(), SIDES);
    const [ux, uy] = DIRS[from];
    const side = (r() - 0.5) * 44;
    const far = kind === "mStamp" ? 260 + r() * 260 : kind === "mChars" ? 12 + r() * 14 : 80 + r() * 150;
    const s = n.style;
    s.setProperty("--fx", `${(ux ? -ux * far : side).toFixed(1)}px`);
    s.setProperty("--fy", `${(uy ? -uy * far : side).toFixed(1)}px`);
    s.setProperty("--fr", `${((r() - 0.5) * (kind === "mFloat" ? 24 : 8)).toFixed(1)}deg`);
    // 时序：越靠后等得越久（非线性），再按种子抖一抖，偶尔和邻居换位
    const j = Math.max(0, idx > 0 && r() < 0.3 ? idx + (r() < 0.5 ? -1 : 1) : idx);
    if (cue) {
      // 组合键的两颗键帽一前一后
      kind = cue[1];
      s.setProperty("--d", `${cue[2] + (cue[1] === "psRise" || cue[1] === "psShadow" ? idx * 90 : 0)}ms`);
      s.setProperty("--dur", `${cue[3]}s`);
      s.setProperty("--me", "cubic-bezier(.3,.7,.3,1)");
    } else {
      s.setProperty("--d", `${stagger(seed ^ Math.imul(i + 1, 131), j, plan.base)}ms`);
      s.setProperty("--dur", kind === "cardGrow" ? ".95s" : kind === "cardGrowX" ? "1s" : `${(0.82 + r() * 0.34).toFixed(2)}s`);
      s.setProperty("--me", kind === "cardGrow" || kind === "cardGrowX" ? "cubic-bezier(.34,1.3,.64,1)" : at(r(), EASES));
    }
    n.style.transformOrigin = kind === "mDrop" ? "50% 0" : kind === "mTicket" ? (from === "R" ? "100% 50%" : "0% 50%") : "";
    // 退场换一个方向，不能只是淡出
    const to = at(r(), SIDES.filter((d) => d !== from));
    const out = 60 + r() * 90;
    s.setProperty("--ox", `${(-DIRS[to][0] * out).toFixed(1)}px`);
    s.setProperty("--oy", `${(-DIRS[to][1] * out).toFixed(1)}px`);
    s.setProperty("--orot", `${((r() - 0.5) * 14).toFixed(1)}deg`);
    s.setProperty("--od", `${stagger(seed ^ 0x5bd1, Math.max(0, maxIdx - idx), 15)}ms`);
    s.setProperty("--m", kind);
    n.classList.add("m-in");
  });
}

// 重新播一遍进场（揭开签之后，推荐条目再进来一次）
export function replay(els) {
  const list = [...els];
  if (!list.length) return;
  list.forEach((n) => n.classList.remove("m-in"));
  void document.documentElement.offsetWidth;
  list.forEach((n) => n.classList.add("m-in"));
}

// ---------- 装饰：邮戳、票根、编号、细线、胶带、邮票 ----------
// 位置从种子来；只放在不压字的地方，从卡片外面飞进来，退场再往另一个方向出去。
const DECO = ["stamp", "post", "stub", "no", "rule", "tape"];
const pad2 = (n) => String(n).padStart(2, "0");

function decoNode(type, r, i, sig) {
  const tilt = (deg) => ({ "--tilt": `${deg.toFixed(1)}deg` });
  switch (type) {
    case "tape":
      return h("i", { class: "dc dc-tape", style: tilt((r() < 0.5 ? -1 : 1) * (26 + r() * 18)) });
    case "stamp":
      return h("div", { class: "stamp deco dc", style: tilt((r() - 0.5) * 20) }, h("span", { class: "y", text: String(yearOnCard()) }), h("span", { class: "s", text: "贺卡" }));
    case "post": {
      const s = postmarkSvg();
      s.setAttribute("class", "postmark deco dc");
      s.style.setProperty("--tilt", `${((r() - 0.5) * 36).toFixed(1)}deg`);
      return s;
    }
    case "stub":
      return h("div", { class: `dc dc-stub ${r() < 0.5 ? "left" : "right"}` }, h("span", { text: `№ ${sig} · ${yearOnCard()}` }));
    case "no":
      return h("span", { class: "dc dc-no", text: `N° ${pad2(i + 1)}` });
    default:
      return h("i", { class: "dc dc-rule", style: { width: `${Math.round(60 + r() * 80)}px` } });
  }
}

// 每种装饰可以落在哪几个位置（卡片自己的 480 宽坐标）
function decoSpots(type, r, node, W, H) {
  const mid = 44 + r() * (W - 88 - 70);
  switch (type) {
    case "tape": {
      // 胶带是斜着贴的：按旋转后的外框找空位，再把胶带本身摆到外框的中心
      const cw = node.offsetWidth || 88, ch = node.offsetHeight || 26;
      const a = (Math.abs(parseFloat(node.style.getPropertyValue("--tilt"))) * Math.PI) / 180;
      const bw = cw * Math.cos(a) + ch * Math.sin(a), bh = cw * Math.sin(a) + ch * Math.cos(a);
      const off = [(bw - cw) / 2, (bh - ch) / 2];
      return shuffle([[3, 3], [W - 3 - bw, 3], [3, H - 3 - bh], [W - 3 - bw, H - 3 - bh]], r).map(([x, y]) => ({ x, y, w: bw, h: bh, off }));
    }
    case "stub": {
      const left = node.classList.contains("left");
      const y = H * (0.16 + r() * 0.4);
      return [{ x: left ? 0 : W - 26, y, w: 26, h: 150 }, { x: left ? W - 26 : 0, y: H - y - 150, w: 26, h: 150 }];
    }
    case "no":
      return shuffle([{ x: mid, y: 11, w: 62, h: 20 }, { x: W - 62 - mid, y: H - 31, w: 62, h: 20 }], r);
    case "rule": {
      const w = parseFloat(node.style.width) || 80;
      return shuffle([{ x: 44 + r() * (W - 88 - w), y: 20, w, h: 2 }, { x: 44 + r() * (W - 88 - w), y: H - 21, w, h: 2 }], r);
    }
    default: {
      // 邮票和邮戳要落在内容区里：在一张三列五行的网格上找空位（照片上也行，像贴在照片上）
      // 它们自己是歪着贴的，避让按旋转之后的外框算
      const w = type === "stamp" ? 58 : 112, hh = type === "stamp" ? 70 : 56;
      const a = (Math.abs(parseFloat(node.style.getPropertyValue("--tilt"))) * Math.PI) / 180;
      const bw = w * Math.cos(a) + hh * Math.sin(a), bh = w * Math.sin(a) + hh * Math.cos(a);
      const off = [(bw - w) / 2, (bh - hh) / 2];
      const xs = [W - 40 - bw, (W - bw) / 2, 40], ys = [42, H * 0.26, H * 0.46, H * 0.66, H - 40 - bh - 46];
      return shuffle(xs.flatMap((x) => ys.map((y) => ({ x, y, w: bw, h: bh, off }))), r);
    }
  }
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function placeDecorations(card, seed, i, sig = "") {
  card.querySelectorAll(".deco").forEach((n) => n.remove());
  const r = seeded((seed ^ Math.imul(i + 3, 104729)) >>> 0);
  const W = CARD_W, H = CARD_H[card.classList.contains("r916") ? "9:16" : "3:4"];
  const rect = card.getBoundingClientRect(), k = rect.width / W || 1;
  const rel = (b) => ({ x: (b.left - rect.left) / k, y: (b.top - rect.top) / k, w: b.width / k, h: b.height / k });
  // 不能压的：有字的元素、路线图和轨迹线、柱子和数字、身份卡的数据块、现成的邮票邮戳、信封边条、互动区。照片可以压（像贴在照片上）
  const of = (n) => rel(n.getBoundingClientRect());
  const keep = [...card.querySelectorAll(".cin *")]
    .filter((n) => !n.classList.contains("deco") && !/^(IMG)$/.test(n.tagName) && (n instanceof SVGElement || n.matches(".bar, .fill, .num, .im-mask, .st, .ps-ev, .ft-row") || [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())))
    .map(of)
    .filter((b) => b.w > 0 && b.h > 0);
  keep.push(...[...card.querySelectorAll(".airmail, .ft-ritual")].map(of));
  const hit = (a) => keep.some((b) => overlap({ ...a, x: a.x - 5, y: a.y - 5, w: a.w + 10, h: a.h + 10 }, b));
  // 封面自己就贴着邮票、盖着邮戳，不再加第二枚；整幅照片的上沿和下沿不画细线，看着像手机的主屏条
  const skip = card.classList.contains("l-cover") ? ["stamp", "post"] : card.classList.contains("l-photo") ? ["rule"] : [];
  const placed = [];
  for (const type of shuffle(DECO.filter((t) => !skip.includes(t)), r).slice(0, 3 + Math.floor(r() * 2))) {
    const node = decoNode(type, r, i, sig);
    const box = decoSpots(type, r, node, W, H).find((b) => !hit(b) && !placed.some((p) => overlap({ ...b, x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 }, p)));
    if (!box) continue;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const from = cx < W / 3 ? "L" : cx > (W * 2) / 3 ? "R" : cy < H / 2 ? "T" : "B";
    const to = at(r(), SIDES.filter((d) => d !== from));
    const out = 120 + r() * 160;
    const [ox, oy] = box.off || [0, 0];
    Object.assign(node.style, { left: `${(box.x + ox).toFixed(1)}px`, top: `${(box.y + oy).toFixed(1)}px` });
    node.style.setProperty("--fx", `${(-DIRS[from][0] * (W + r() * 120)).toFixed(1)}px`);
    node.style.setProperty("--fy", `${(-DIRS[from][1] * (H + r() * 160)).toFixed(1)}px`);
    node.style.setProperty("--ox", `${(-DIRS[to][0] * out).toFixed(1)}px`);
    node.style.setProperty("--oy", `${(-DIRS[to][1] * out).toFixed(1)}px`);
    node.style.setProperty("--d", `${Math.round(360 + r() * 620)}ms`);
    node.style.setProperty("--od", `${Math.round(r() * 70)}ms`);
    node.style.setProperty("--dur", `${(0.9 + r() * 0.35).toFixed(2)}s`);
    node.style.setProperty("--m", type === "stamp" || type === "post" ? "mStamp" : "mSide");
    node.classList.add("deco", "m-in");
    card.append(node);
    placed.push(box);
  }
}

export function mountMotion({ pages, seed, sig = "" }) {
  for (const p of pages) decorate(p.card, seed, p.i);
  let placed = false;
  return {
    // 要等卡片量完尺寸、挂在页面上之后才能摆
    place() {
      if (placed) return;
      placed = true;
      pages.forEach((p) => placeDecorations(p.card, seed, p.i, sig));
    },
  };
}
