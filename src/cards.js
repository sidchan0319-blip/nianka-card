// 贺卡渲染引擎：一套可组合的版式族，配色与版式参数由 AI 设计方案给出，这里负责把结构化数据变成真实的排版。
import { h, fmt, normalizePalette, rgbCss } from "./util.js";
import { ART, PLACE, keyName } from "./jmti.js";

export const CARD_W = 480;
export const CARD_H = { "3:4": 640, "9:16": 853.3333 };
export const EXPORT_PX = { "3:4": { w: 1440, h: 1920 }, "9:16": { w: 1080, h: 1920 } };
export const LAYOUTS = ["cover", "stat", "ranking", "timeline", "route", "photo", "collage", "editorial", "quote", "split", "tiles", "identity", "overview", "link", "persona", "fortune"];
// 本机拼的几张：内容不由模型写，整理台里不往别的版式换，别的版式也不往它们换
export const LOCAL_LAYOUTS = ["overview", "link", "persona", "fortune"];
const FALLBACK = { paper: [243, 238, 228], ink: [27, 26, 24], accent: [216, 64, 44] };
// 版式的中文名，编辑面板里给普通人看
export const LAYOUT_LABEL = { cover: "封面 · 寄给自己的信", stat: "超大数字", ranking: "榜单", timeline: "月度柱状", route: "路线图", photo: "整幅照片", collage: "照片拼贴", editorial: "杂志页", quote: "纯文字", split: "两次重合", tiles: "年度图鉴", identity: "年度身份卡", overview: "年度概览", link: "一条关联", persona: "年度人格 · 键帽", fortune: "寄给来年 · 最后一签" };

// 每种版式可编辑的字段（整理台 -> 编辑面板用）
export const FIELDS = {
  cover: ["eyebrow", "lines", "to", "from", "body"],
  stat: ["eyebrow", "number", "unit", "title", "body", "sourceLabel"],
  ranking: ["eyebrow", "title", "items", "unit", "body", "sourceLabel"],
  timeline: ["eyebrow", "title", "months", "unit", "note", "body", "sourceLabel"],
  route: ["eyebrow", "title", "body", "sourceLabel"],
  photo: ["chip", "title", "body", "sourceLabel"],
  collage: ["eyebrow", "title", "body", "sourceLabel"],
  editorial: ["eyebrow", "title", "body", "aside", "sourceLabel"],
  quote: ["eyebrow", "lines", "body"],
  split: ["eyebrow", "blocks", "body", "sourceLabel"],
  tiles: ["eyebrow", "title", "tiles"],
  identity: ["eyebrow", "lines", "stats", "keywords", "body"],
  overview: ["eyebrow", "title"],
  link: ["eyebrow", "title"],
  persona: ["eyebrow", "title", "blurb"],
  // 签卡上的推荐由这次认出来的类别决定，整理台里只能改小标签和标题
  fortune: ["eyebrow", "title"],
};

export function applyPalette(el, palette) {
  const p = normalizePalette(palette, FALLBACK);
  const s = el.style;
  s.setProperty("--paper", rgbCss(p.paper));
  s.setProperty("--ink", rgbCss(p.ink));
  s.setProperty("--accent", rgbCss(p.accent));
  s.setProperty("--accent-ink", rgbCss(p.accentInk));
  for (const [k, a] of [["06", 0.06], ["10", 0.1], ["14", 0.14], ["22", 0.22], ["45", 0.45], ["70", 0.7], ["86", 0.86]]) s.setProperty(`--ink-${k}`, rgbCss(p.ink, a));
  return p;
}

// 封面上的收件人 / 寄信人：版式上已经有 TO / FROM 标签，去掉模型常加的「给」「来自」，并限制长度
const party = (v, fallback) => {
  const s = String(v ?? "").replace(/^(给|寄给|送给|来自|写给|致)\s*/, "").trim();
  return s ? s.slice(0, 7) : fallback;
};

export function normalizeCard(c = {}) {
  const out = { ...c };
  if (!LAYOUTS.includes(out.layout)) out.layout = "quote";
  if (!["left", "center"].includes(out.align)) out.align = "left";
  if (out.layout === "cover") {
    out.to = party(out.to, "明年的我");
    out.from = party(out.from, "这一年的我");
  }
  if (typeof out.title === "string") out.title = out.title.replace(/\r/g, "");
  if (out.number != null && out.number !== "") {
    const n = Number(String(out.number).replace(/,/g, ""));
    if (Number.isFinite(n)) out.number = n;
  }
  // photoIdx 约定是数组，但模型偶尔会只写一个数字
  const pi = Array.isArray(out.photoIdx) ? out.photoIdx : out.photoIdx != null && out.photoIdx !== "" && Number.isFinite(Number(out.photoIdx)) ? [out.photoIdx] : null;
  if (pi) out.photoIdx = pi.map(Number).filter(Number.isInteger);
  if (out.layout === "collage" && out.photoIdx.length < 2) out.layout = "photo";
  if (["photo", "editorial"].includes(out.layout) && !out.photoIdx.length) out.layout = "quote";
  if (Array.isArray(out.items)) out.items = out.items.filter((it) => it && it.label != null).slice(0, 6);
  if (Array.isArray(out.months)) out.months = out.months.filter((m) => m && Number.isFinite(Number(m.value))).map((m) => ({ m: Number(m.m), value: Number(m.value) }));
  if (Array.isArray(out.places)) out.places = out.places.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)).slice(0, 7);
  if (Array.isArray(out.blocks)) out.blocks = out.blocks.filter((b) => b && b.title).slice(0, 3);
  if (Array.isArray(out.tiles)) out.tiles = out.tiles.filter((t) => t && t.v).slice(0, 4);
  if (Array.isArray(out.stats)) out.stats = out.stats.filter((t) => t && t.v).slice(0, 4);
  if (Array.isArray(out.keywords)) out.keywords = out.keywords.filter(Boolean).slice(0, 5);
  if (Array.isArray(out.rows)) out.rows = out.rows.filter((r) => r && r.k).slice(0, 9);
  if (Array.isArray(out.sides)) out.sides = out.sides.filter((x) => x && x.id).slice(0, 2);
  if (Array.isArray(out.evidence)) out.evidence = out.evidence.filter((e) => e && (e.text || e.answer)).slice(0, 5);
  if (typeof out.blurb === "string") out.blurb = out.blurb.replace(/\s+/g, " ").trim().slice(0, 120);
  if (out.layout === "fortune")
    out.groups = (Array.isArray(out.groups) ? out.groups : []).filter((g) => g && Array.isArray(g.candidates) && g.candidates.some((x) => x && x.title)).map((g) => ({ ...g, candidates: g.candidates.filter((x) => x && x.title), current: Number.isInteger(g.current) ? g.current : 0 }));
  return out;
}

// ---------- 小部件 ----------
const rv = (i, extra = {}) => ({ class: `rv${extra.class ? " " + extra.class : ""}`, style: { "--i": String(i) } });

function eyebrow(c, i = 0) {
  return c.eyebrow ? h("p", rv(i, { class: "eyebrow" }), c.eyebrow) : null;
}

// 落款写哪一家模型，由服务端如实告知（app.js 拿到接口状态后设置）。没拿到之前只写「智谱 GLM」
let cardYear = 2026;
export const setYear = (y) => {
  if (Number(y)) cardYear = Number(y);
};
export const yearOnCard = () => cardYear;
let creditShort = "智谱 GLM";
export const setCredit = (short) => {
  if (short) creditShort = String(short).slice(0, 40);
};
const colophon = () => `${creditShort} · 年度贺卡`;

function foot(c, ctx, page, total) {
  const colo = ctx?.colophon ? colophon() : "";
  return h(
    "footer",
    rv(7, { class: "cf" }),
    h("span", { class: "src micro", text: c.sourceLabel ? `数据来自 ${c.sourceLabel}` : colo }),
    // 没告知页码（比如单独渲染一张）就留空，不要写成一个错的「1 / 1」
    h("span", { class: "pg micro", text: ctx?.page == null ? "" : `${page} / ${total}` }),
  );
}

// 邮戳：封面用；翻卡里的装饰和「盖章」反馈用的是同一个
export function postmarkSvg() {
  return h(
    "svg:svg",
    { viewBox: "0 0 150 74", fill: "none" },
    h("svg:circle", { cx: 37, cy: 37, r: 34, stroke: "var(--ink)", "stroke-width": 2 }),
    h("svg:circle", { cx: 37, cy: 37, r: 26, stroke: "var(--ink)", "stroke-width": 1.2 }),
    h("svg:text", { x: 37, y: 35, "text-anchor": "middle", "font-size": 14, fill: "var(--ink)" }, String(cardYear)),
    h("svg:text", { x: 37, y: 50, "text-anchor": "middle", "font-size": 9, "letter-spacing": 1, fill: "var(--ink)" }, "12.31"),
    [14, 28, 42].map((y) => h("svg:path", { d: `M80 ${y} q 9 -7 18 0 t 18 0 t 18 0 t 18 0`, stroke: "var(--ink)", "stroke-width": 1.6 })),
  );
}
const postmark = (cls, i) => {
  const svg = postmarkSvg();
  svg.setAttribute("class", cls);
  svg.style.setProperty("--i", String(i));
  return svg;
};

function motif(c) {
  const m = c.motif && c.motif !== "none" ? c.motif : null;
  if (!m) return null;
  if (m === "repeat") {
    const word = c.repeatWord || (c.title || c.eyebrow || String(cardYear)).replace(/\s/g, "").slice(0, 6);
    return h("div", { class: "motif motif-repeat" }, Array.from({ length: 8 }, () => h("span", { text: word })));
  }
  if (m === "track") return h("div", { class: "motif" }, trackSvg(c));
  return h("div", { class: `motif motif-${m}` });
}

// 一条贯穿画面的运动轨迹，从左下角绕到右上角
function trackSvg(c) {
  const w = 480, hh = CARD_H[c.__ratio] || 640;
  const d1 = `M-30 ${hh * 0.66} C ${w * 0.2} ${hh * 0.7}, ${w * 0.36} ${hh * 0.5}, ${w * 0.6} ${hh * 0.56} S ${w * 0.86} ${hh * 0.46}, ${w + 20} ${hh * 0.42}`;
  const d2 = `M-30 ${hh * 0.6} C ${w * 0.2} ${hh * 0.64}, ${w * 0.36} ${hh * 0.44}, ${w * 0.6} ${hh * 0.5} S ${w * 0.86} ${hh * 0.4}, ${w + 20} ${hh * 0.36}`;
  return h(
    "svg:svg", { "data-track": "", viewBox: `0 0 ${w} ${hh}`, fill: "none", preserveAspectRatio: "none" },
    h("svg:path", { d: d1, stroke: "var(--accent)", "stroke-width": 5, "stroke-linecap": "round", opacity: 0.9 }),
    h("svg:circle", { cx: w * 0.6, cy: hh * 0.56, r: 7, fill: "var(--paper)", stroke: "var(--accent)", "stroke-width": 3 }),
    h("svg:path", { d: d2, stroke: "var(--accent)", "stroke-width": 2, "stroke-linecap": "round", "stroke-dasharray": "2 12", opacity: 0.85 }),
  );
}

const estW = (text, size) => [...String(text)].reduce((s, ch) => s + (/[\u2e80-\uffff]/.test(ch) ? size : size * 0.6), 0);

// ---------- 版式 ----------
const B = {};

B.cover = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    h("div", { class: "airmail" }),
    h(
      "div",
      { class: "cov-in" },
      h(
        "header",
        { class: "cov-top" },
        h("div", { class: "addr rv", style: { "--i": "0" } }, h("span", { class: "micro", text: "TO" }), h("b", { text: c.to || "明年的我" })),
        h("div", { class: "addr rv", style: { "--i": "1" } }, h("span", { class: "micro", text: "FROM" }), h("b", { text: c.from || "这一年的我" })),
        h("div", { class: "stamp rv", style: { "--i": "2" } }, h("span", { class: "y", text: String(cardYear) }), h("span", { class: "s", text: "年度贺卡" })),
        postmark("postmark rv", 3),
      ),
      h(
        "div",
        { class: "cov-mid" },
        eyebrow(c, 3),
        h("h1", { ...rv(4, { class: "theme" }), "data-maxl": "3" }, (c.lines || []).join("\n") || c.title || ""),
      ),
      h(
        "footer",
        { class: "cov-foot" },
        h("div", { class: "rv", style: { "--i": "5" } }, h("p", { class: "body" }, c.body || ""), ctx?.colophon ? h("span", { class: "micro colo" }, colophon()) : null),
        h("span", { class: "micro pg rv", style: { "--i": "6" } }, ctx?.page == null ? "" : `${page} / ${total}`),
      ),
    ),
  );

B.stat = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    motif(c),
    eyebrow(c, 0),
    h(
      "div",
      { class: "stat-main" },
      c.number != null
        ? h("div", rv(1, { class: "num-wrap" }), h("span", { class: "num", "data-count": String(c.number), "data-decimals": String(c.decimals || 0), "data-size": String(c.numberSize || 210), text: fmt(c.number, c.decimals || 0) }), c.unit ? h("span", { class: "unit", text: c.unit }) : null)
        : null,
    ),
    c.title ? h("h2", { ...rv(2, { class: "h-display" }), "data-maxl": "2" }, c.title) : null,
    c.body ? h("p", { ...rv(3, { class: "body" }), style: { "--i": "3", "margin-top": "12px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );

B.ranking = (c, ctx, page, total) => {
  const items = c.items || [];
  const max = Math.max(1, ...items.map((it) => Number(it.value) || 0));
  return h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2", style: { "--i": "1", "margin-top": "16px" } }, c.title || ""),
    h(
      "ol",
      { class: "rk" },
      items.map((it, i) =>
        h(
          "li",
          null,
          h("span", { class: "no", text: String(i + 1).padStart(2, "0") }),
          h(
            "div",
            { class: "head" },
            h("b", { text: it.label }),
            it.sub ? h("span", { class: "by", text: it.sub }) : null,
            h("span", { class: "val" }, fmt(it.value), c.unit ? h("i", { text: c.unit }) : null),
          ),
          h("div", { class: "track" }, h("div", { class: "fill growx", style: { "--w": `${((Number(it.value) || 0) / max) * 100}%`, "--i": String(i) } })),
        ),
      ),
    ),
    c.body ? h("p", { class: "body", style: { "margin-bottom": "14px", "font-size": "14px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );
};

B.timeline = (c, ctx, page, total) => {
  const months = (c.months || []).slice(0, 12);
  const max = Math.max(1, ...months.map((m) => m.value));
  const hot = Number(c.hot);
  return h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2", style: { "--i": "1", "margin-top": "16px" } }, c.title || ""),
    h(
      "div",
      { class: "plot" },
      months.map((m, i) =>
        h(
          "div",
          { class: `col ${m.m === hot ? "hot" : ""}` },
          m.m === hot && c.note ? h("span", { class: "flag rv", style: { "--i": "5" } }, c.note) : null,
          h("div", { class: "bar grow", style: { "--hv": `${Math.max(3, (m.value / max) * 100)}%`, "--i": String(i) }, title: `${m.m} 月 ${fmt(m.value)} ${c.unit || ""}` }),
          h("span", { class: "v", text: m.m === hot && !c.note ? fmt(m.value) : "" }),
          h("span", { class: "m", text: String(m.m) }),
        ),
      ),
    ),
    c.body ? h("p", { class: "body", style: { "margin-bottom": "16px", "font-size": "14px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );
};

B.route = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2", style: { "--i": "1", "margin-top": "16px" } }, c.title || ""),
    h("div", { class: "map rv", style: { "--i": "2" } }, routeSvg(c)),
    h(
      "div",
      { class: "legend rv", style: { "--i": "3" } },
      (c.places || []).map((p) => h("span", null, h("b", { text: p.tag ? `${p.tag} ${p.name}` : p.name }), p.note || "")),
    ),
    c.body ? h("p", { class: "body", style: { "margin-bottom": "14px", "font-size": "14px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );

// 把城市按真实经纬度投到一张抽象的坐标纸上，标签自动避让
function routeSvg(c) {
  const W = 480, H = 368, pad = 72;
  const home = c.home && Number.isFinite(c.home.lat) ? c.home : null;
  const places = c.places || [];
  if (!places.length) return h("span");
  const pts = [...(home ? [home] : []), ...places];
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  const latMin = Math.min(...lats) - 3, latMax = Math.max(...lats) + 3, lngMin = Math.min(...lngs) - 3, lngMax = Math.max(...lngs) + 3;
  const X = (lng) => pad + ((lng - lngMin) / (lngMax - lngMin)) * (W - 2 * pad);
  const Y = (lat) => H - pad - ((lat - latMin) / (latMax - latMin)) * (H - 2 * pad);
  const P = pts.map((p) => [X(p.lng), Y(p.lat)]);
  let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
  for (let i = 1; i < P.length; i++) {
    const [x0, y0] = P[i - 1], [x1, y1] = P[i];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, k = Math.min(30, len * 0.2) * (i % 2 ? 1 : -1);
    d += ` Q${(mx - (dy / len) * k).toFixed(1)} ${(my + (dx / len) * k).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const dots = [];
  for (let x = 18; x < W; x += 26) for (let y = 16; y < H; y += 26) dots.push(h("svg:circle", { cx: x, cy: y, r: 1.2, fill: "var(--ink-14)" }));
  const placed = [];
  const labels = pts.map((p, i) => {
    const [x, y] = P[i];
    const isHome = home && i === 0;
    const last = i === P.length - 1;
    const name = p.name || "", tag = `${Math.abs(p.lat).toFixed(1)}°N ${p.lng.toFixed(1)}°E${p.tag ? " · " + p.tag : ""}`;
    const w = Math.max(estW(name, 15), estW(tag, 9.5)) + 6, hh = 32;
    const cands = i % 2 ? [[14, 14], [-w - 14, 14], [14, -hh - 12], [-w - 14, -hh - 12], [-w / 2, 18], [-w / 2, -hh - 22]] : [[14, -hh - 12], [-w - 14, -hh - 12], [14, 14], [-w - 14, 14], [-w / 2, -hh - 22], [-w / 2, 18]];
    let best = cands[0], bestOver = Infinity;
    for (const [ox, oy] of cands) {
      const r = { x: x + ox, y: y + oy, w, h: hh };
      const out = Math.max(0, 6 - r.x) + Math.max(0, r.x + r.w - (W - 6)) + Math.max(0, 6 - r.y) + Math.max(0, r.y + r.h - (H - 6));
      let over = out * 60;
      for (const q of placed) over += (Math.max(0, Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x)) * Math.max(0, Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y))) / 30;
      if (over < bestOver) { bestOver = over; best = r; }
      if (over === 0) break;
    }
    placed.push(best);
    const anchor = best.x > x + 4 ? "start" : best.x + w < x - 4 ? "end" : "middle";
    const tx = anchor === "start" ? best.x : anchor === "end" ? best.x + w : x;
    return h(
      "svg:g",
      null,
      isHome ? h("svg:circle", { cx: x, cy: y, r: 7, fill: "var(--paper)", stroke: "var(--ink)", "stroke-width": 2 }) : h("svg:circle", { cx: x, cy: y, r: last ? 9 : 6.5, fill: last ? "var(--accent)" : "var(--ink)" }),
      h("svg:text", { x: tx, y: best.y + 13, "text-anchor": anchor, "font-size": 15, "font-weight": 600, fill: "var(--ink)" }, name),
      h("svg:text", { x: tx, y: best.y + 27, "text-anchor": anchor, "font-size": 9.5, fill: "var(--ink-70)" }, tag),
    );
  });
  return h("svg:svg", { viewBox: `0 0 ${W} ${H}`, fill: "none" }, dots, h("svg:path", { d, stroke: "var(--accent)", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }), labels);
}

const img = (ctx, idx) => {
  const src = ctx?.images?.[idx];
  if (!src) return h("div", { class: "ph-empty" });
  // 识别出敏感信息（手机号、证件号……）的图，在贺卡里也要把那一块盖住，导出的图同样带着盖
  const regions = ctx?.masks?.[idx];
  // data-photo 记着这是第几张图：翻页时相邻两张卡用的是同一张，就让它自己飞过去（翻页引擎按这个认）
  if (!regions?.length) return h("img", { src, alt: "", "data-photo": String(idx) });
  return h("span", { class: "imw", "data-photo": String(idx) }, h("img", { src, alt: "", onload: (e) => placeMasks(e.currentTarget.parentElement) }), regions.map((r) => h("i", { class: "im-mask", "data-r": JSON.stringify([r.x, r.y, r.w, r.h]) })));
};

// 敏感区域是相对原图的比例；图片按 cover 裁切铺满后，要换算到显示框上
function placeMasks(w) {
  const img = w.querySelector("img");
  const iw = img?.naturalWidth, ih = img?.naturalHeight, cw = w.clientWidth, ch = w.clientHeight;
  if (!iw || !ih || !cw || !ch) return;
  const s = Math.max(cw / iw, ch / ih), ox = (cw - iw * s) / 2, oy = (ch - ih * s) / 2;
  w.querySelectorAll(".im-mask").forEach((m) => {
    const [x, y, mw, mh] = JSON.parse(m.dataset.r);
    const left = ox + x * iw * s, top = oy + y * ih * s;
    Object.assign(m.style, { left: `${(left / cw) * 100}%`, top: `${(top / ch) * 100}%`, width: `${(Math.min(mw * iw * s, cw - left) / cw) * 100}%`, height: `${(Math.max(mh * ih * s, 6) / ch) * 100}%` });
  });
}
export function layoutMasks(el) {
  el.querySelectorAll(".imw").forEach(placeMasks);
}

B.photo = (c, ctx, page, total) => {
  const idx = c.photoIdx?.[0];
  return h(
    "div",
    { class: "cin" },
    h("div", { class: "bg" }, img(ctx, idx)),
    h("span", { class: "tag rv", style: { "--i": "5" } }, `${page} / ${total}`),
    h(
      "div",
      { class: "cap" },
      c.chip ? h("span", { class: "chip rv", style: { "--i": "1" } }, c.chip) : null,
      c.title ? h("h2", { ...rv(2), "data-maxl": "3" }, c.title) : null,
      c.body ? h("p", { ...rv(3, { class: "body" }) }, c.body) : null,
    ),
  );
};

// 拼贴的摆位：按照片数量选一组不对称的槽位（单位为画布 px，高度按可用空间等比缩放）
const SLOTS = {
  2: [{ x: 6, y: 12, w: 270, h: 214, r: -2.4 }, { x: 246, y: 152, w: 198, h: 226, r: 2.2 }],
  3: [{ x: 6, y: 0, w: 246, h: 196, r: -2.2 }, { x: 246, y: 76, w: 198, h: 238, r: 2 }, { x: 40, y: 212, w: 218, h: 158, r: 1.2 }],
  4: [{ x: 6, y: 0, w: 222, h: 176, r: -2.4 }, { x: 238, y: 56, w: 206, h: 206, r: 2.2 }, { x: 28, y: 190, w: 208, h: 142, r: 1.2 }, { x: 252, y: 276, w: 184, h: 112, r: -1.4 }],
};
B.collage = (c, ctx, page, total) => {
  const idx = (c.photoIdx || []).slice(0, 4);
  return h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2", style: { "--i": "1", "margin-top": "16px" } }, c.title || ""),
    h(
      "div",
      { class: "stage" },
      idx.map((i, k) => {
        const s = SLOTS[idx.length][k];
        return h(
          "figure",
          { class: "print", "data-slot": k, style: { left: `${s.x}px`, top: `${s.y}px`, width: `${s.w}px`, height: `${s.h}px`, transform: `translate(var(--mx, 0px), var(--my, 0px)) rotate(${s.r}deg)`, "z-index": String(k + 1) } },
          h("div", { class: "im" }, img(ctx, i)),
          c.captions?.[k] ? h("figcaption", { class: "cap", text: c.captions[k] }) : null,
        );
      }),
    ),
    c.body ? h("p", { class: "body", style: { "margin-bottom": "14px", "font-size": "14px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );
};

B.editorial = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    h("div", { class: "photo" }, img(ctx, c.photoIdx?.[0])),
    h(
      "div",
      { class: "txt" },
      eyebrow(c, 1),
      h("h2", { ...rv(2, { class: "h-serif" }), "data-maxl": "2" }, c.title || ""),
      c.body ? h("p", rv(3, { class: "body" }), c.body) : null,
      c.aside ? h("p", rv(4, { class: "aside" }), c.aside) : null,
      foot(c, ctx, page, total),
    ),
  );

B.quote = (c, ctx, page, total) => {
  const lines = c.lines?.length ? c.lines : [c.title || ""];
  const hl = Number.isInteger(c.accentLine) ? c.accentLine : lines.length - 1;
  return h(
    "div",
    { class: `cin ${c.align === "center" ? "align-center" : ""}` },
    motif(c),
    eyebrow(c, 0),
    // 每一行都是断好的句子：放不下就整行缩小字号，不要在词中间折开
    h("div", { class: "lines", "data-maxl": "4" }, lines.map((l, i) => h("span", { class: i === hl ? "hl" : "", "data-one": "", text: l }))),
    c.body ? h("p", rv(5, { class: "body" }), c.body) : null,
    foot(c, ctx, page, total),
  );
};

B.split = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h(
      "div",
      { class: "blocks" },
      (c.blocks || []).map((b, i) =>
        h(
          "div",
          rv(i + 1, { class: "blk" }),
          b.k ? h("span", { class: "k", text: b.k }) : null,
          h("h3", { "data-maxl": "3", text: b.title }),
          b.body ? h("p", { text: b.body }) : null,
        ),
      ),
    ),
    c.body ? h("p", { class: "body", style: { "margin-bottom": "18px", "font-size": "14px" } }, c.body) : null,
    foot(c, ctx, page, total),
  );

B.tiles = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2", style: { "--i": "1", "margin-top": "16px" } }, c.title || ""),
    h(
      "div",
      { class: "grid" },
      (c.tiles || []).map((t, i) =>
        t.photoIdx != null
          ? h("div", { class: "tile photo" }, img(ctx, t.photoIdx), h("span", { class: "k", text: t.k }), h("span", { class: "v", text: t.v }))
          : h("div", rv(i + 2, { class: `tile ${i === 0 ? "acc" : ""}` }), h("span", { class: "k", text: t.k }), h("span", { class: "v", text: t.v })),
      ),
    ),
    foot(c, ctx, page, total),
  );

B.identity = (c, ctx, page, total) => {
  const lines = c.lines?.length ? c.lines : [c.title || ""];
  return h(
    "div",
    { class: "cin" },
    h("div", rv(2, { class: "seal" }), h("b", { text: String(cardYear) }), h("i", { text: "年度身份" })),
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "theme" }), "data-maxl": "2" }, lines.join("\n")),
    h(
      "div",
      { class: "stats" },
      (c.stats || []).map((t, i) => h("div", rv(i + 3, { class: `st ${i === 0 ? "acc" : ""}` }), h("span", { class: "v", text: t.v }), t.u ? h("span", { class: "unit u", text: t.u }) : null, h("div", { class: "k", text: t.k || "" }))),
    ),
    c.keywords?.length ? h("div", rv(6, { class: "kw" }), c.keywords.map((k) => h("span", { text: k }))) : null,
    c.body ? h("p", rv(7, { class: "sum" }), c.body) : null,
    foot(c, ctx, page, total),
  );
};

// ---------- 年度概览 ----------
// 每一类有几条、头一条说了什么；本人补充的单独标出来
B.overview = (c, ctx, page, total) =>
  h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "theme" }), "data-maxl": "2" }, c.title || ""),
    h("ul", { class: "ov-list" }, ...(c.rows || []).map((r, i) => h("li", rv(2 + i, { class: `ov-row${r.mine ? " mine" : ""}` }), h("span", { class: "k", text: r.k }), r.v ? h("span", { class: "v", text: r.v }) : null, h("span", { class: "n", text: r.note || "" })))),
    foot(c, ctx, page, total),
  );

// ---------- 最有意思的一条跨 App 关联 ----------
// 两侧各带平台、标题和原始数据，点得开出处；中间是对得上的那一样。同月的联系要问本人一句，回答记在 spec.note
B.link = (c, ctx, page, total) => {
  const live = Boolean(ctx.animate) && !ctx.share;
  const [A, B] = c.sides || [];
  const side = (sd, cls, i) =>
    sd
      ? h(
          live ? "button" : "div",
          { type: "button", class: `rv lk-side ${cls}`, "data-lk": sd.id, "data-dent": live ? "" : undefined, style: { "--i": String(i) }, "aria-label": live ? `看出处：${sd.platform}` : undefined },
          h("span", { class: "lk-plat", text: sd.platform }),
          h("b", { class: "lk-title", text: sd.title }),
          h("span", { class: "lk-raw", text: sd.keyInfo || sd.raw }),
        )
      : h("i", { class: `rv lk-side ${cls}`, style: { "--i": String(i) } });
  const note = c.note;
  return h(
    "div",
    { class: "cin" },
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "theme" }), "data-maxl": "2" }, c.title || ""),
    h("div", { class: "lk-sides" }, side(A, "l", 2), h("span", rv(4, { class: "lk-x" }), "×"), side(B, "r", 3)),
    h("div", rv(5, { class: "lk-common" }), h("span", { class: "lk-cap", text: c.time ? "同在" : "对得上的" }), h("b", { text: c.common || "" })),
    h("p", rv(6, { class: "lk-insight" }), c.insight || ""),
    h("p", { class: "lk-caution", text: c.caution || "" }),
    c.time
      ? note
        ? h("p", rv(7, { class: "lk-note" }), h("b", { text: "本人补充：" }), h("span", { text: `${note.yes ? "有关系" : "只是碰巧"}${note.text ? `，${note.text}` : ""}` }), live ? h("button", { type: "button", class: "lk-edit", "data-lk-edit": "", "data-dent": "", text: "改" }) : null)
        : live
          ? h("div", rv(7, { class: "lk-ask" }), h("span", { text: "这两件事有关系吗？" }), h("button", { type: "button", "data-lk-yes": "", "data-dent": "", text: "有关系" }), h("button", { type: "button", "data-lk-no": "", "data-dent": "", text: "只是碰巧" }))
          : h("p", { class: "lk-caution", text: "这两件事有没有关系，要本人说了算。" })
      : null,
    foot(c, ctx, page, total),
  );
};

// ---------- 年度人格：键帽 ----------
// 称号、短评、键位、依据都由 keycap.js 算好放在 spec.persona 里，这里只负责画。
// 键帽是原站的透明角色（assets/jmti，用到才加载），摆位抄原站（jmti.js 的 PLACE，数字是 900 宽画布上的）
B.persona = (c, ctx, page, total) => {
  const p = c.persona || {};
  const live = Boolean(ctx.animate) && !ctx.share;
  const keys = Array.isArray(p.keys) && p.keys.length ? p.keys : ["SHIFT"];
  const units = keys.slice(0, 2).map((code, i) => {
    const [x, y, size, rot] = keys.length > 1 ? (i === 0 ? PLACE.left : PLACE.right) : PLACE.single;
    return h(
      "div",
      { class: "ps-unit", "data-dent": live ? "" : undefined, "aria-hidden": "true", style: { "--as": `${((size * 480) / 900).toFixed(1)}px`, "--ax": `${(((x - 450) * 480) / 900).toFixed(1)}px`, "--ay": `${(((y - 474) * 640) / 1200).toFixed(1)}px`, "--ar": `${rot}rad`, "--i": String(i) } },
      h("img", { ...rv(i, { class: "ps-art" }), src: `assets/jmti/${ART[code]}.webp`, alt: "", draggable: "false", decoding: "async" }),
      h("i", rv(i, { class: "ps-shadow" })),
    );
  });
  return h(
    "div",
    { class: "cin" },
    h("div", rv(2, { class: "seal" }), h("b", { text: String(cardYear) }), h("i", { text: "年度人格" })),
    eyebrow(c, 0),
    h("h2", { ...rv(1, { class: "theme ps-title" }), "data-maxl": "2" }, c.title || "", p.tentative ? h("i", { class: "ps-tent", text: "暂定" }) : null),
    c.blurb ? h("p", rv(3, { class: "ps-blurb" }), c.blurb) : null,
    h(
      "div",
      { class: "ps-stage" },
      h("span", { ...rv(4, { class: "ps-faint" }), "data-len": String((p.code || keys.join("+")).length) }, keyName(p.code || keys.join("+"))),
      h("svg:svg", { ...rv(4, { class: "ps-orbit" }), viewBox: "0 0 400 130", fill: "none", "aria-hidden": "true" }, h("svg:ellipse", { cx: 200, cy: 65, rx: 178, ry: 46, stroke: "currentColor", "stroke-width": 1.2 }), h("svg:circle", { cx: 372, cy: 52, r: 3.2, fill: "currentColor" })),
      ...units,
    ),
    // 底部细线分栏：左边是 JMTI 和键名，右边是「为什么是这颗键」和保存
    h(
      "div",
      rv(7, { class: "ps-foot" }),
      h("span", { class: "ps-jmti" }, h("b", { text: "JMTI" }), h("i", { text: keyName(p.code || keys.join("+")) })),
      live
        ? h("span", { class: "ps-actions" }, h("button", { type: "button", class: "ps-btn", "data-ps-save": "", "data-dent": "", text: "保存这张" }), h("button", { type: "button", class: "ps-btn ps-why", "data-ps": "0", "data-dent": "", text: "为什么是这颗键？" }))
        : ctx.share ? null : h("span", { class: "ps-actions" }, h("span", { class: "ps-btn is-text", text: "为什么是这颗键？" })),
    ),
    ctx.share && ctx.evidence && (c.evidence || []).length ? h("ul", { class: "ps-evs" }, ...c.evidence.slice(0, 2).map((e) => h("li", { class: "ps-ev", text: e.answer ? `你选了「${e.answer}」` : e.text }))) : null,
    foot(c, ctx, page, total),
  );
};

// ---------- 最后一签：寄给来年 ----------
// 推荐、仪式、互动项都在 spec 里（由 fortune.js 按这次的种子和认出来的类别生成），这里只负责画。
// 揭开之前用一层仪式盖住结果；静态展示（整理台、导出）跳过仪式，直接是揭开后的样子。
const at = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];

export function fortuneRow(spec, gi, interactive) {
  const g = spec.groups?.[gi];
  const cur = g?.candidates?.length ? g.candidates[Math.min(g.candidates.length - 1, Math.max(0, g.current))] : null;
  if (!cur) return null;
  const act = (name, text, on) => h("button", { type: "button", "data-ft": name, "data-g": String(gi), "data-dent": "", "aria-pressed": on ? "true" : null }, text);
  return h(
    "div",
    rv(gi + 2, { class: "ft-row" }),
    h("span", { class: "ft-kind" }, g.kind, cur.explore ? h("i", { class: "ft-explore", text: "探索推荐" }) : null),
    interactive
      ? h("div", { class: "ft-act" }, act("like", cur.liked ? "已喜欢" : "喜欢", cur.liked), act("done", "已体验"), g.candidates.length > 1 ? act("swap", "换一个") : null)
      : cur.liked
        ? h("span", { class: "ft-liked", text: "已喜欢" }) // 导出和整理台里没有按钮，喜欢过的留一个小标记
        : null,
    h(
      "div",
      { class: "ft-main" },
      h("b", { class: "ft-title", text: cur.title }),
      cur.creator || cur.year ? h("span", { class: "ft-meta", text: [cur.creator, cur.year].filter(Boolean).join(" · ") }) : null,
      cur.reason ? h("span", { class: "ft-reason", text: cur.reason }) : null,
    ),
  );
}

function fortuneRitual(c) {
  const sig = `№ ${c.signature || ""}`.trim();
  if (c.ritual === "scratch")
    return h("div", { class: "ft-ritual ft-scratch", "data-ritual": "scratch", "aria-label": "刮开看看" }, h("button", { type: "button", class: "ft-skip", "data-dent": "", "data-skip": "", text: "直接揭开" }));
  if (c.ritual === "shake")
    return h(
      "div",
      { class: "ft-ritual ft-shake", "data-ritual": "shake", tabindex: "0", role: "button", "aria-label": "摇一摇，揭开" },
      h("div", { class: "ft-stick" }, h("span", { class: "cap", text: "签" }), h("span", { class: "tail", text: sig })),
      h("b", { class: "ft-hint", text: "摇一摇，揭开这一签" }),
      h("span", { class: "micro", text: "长按也可以" }),
      h("button", { type: "button", class: "ft-skip", "data-dent": "", "data-skip": "", text: "摇不了？点这里" }),
    );
  return h(
    "div",
    { class: "ft-ritual ft-draw", "data-ritual": "draw", tabindex: "0", role: "button", "aria-label": "抽一张" },
    h("i", { class: "ft-under u2" }),
    h("i", { class: "ft-under u1" }),
    h("div", { class: "ft-back" }, h("span", { class: "ft-sig", text: sig }), h("b", { text: "按住，抽一张" }), h("span", { class: "micro", text: "松手揭开" })),
  );
}

B.fortune = (c, ctx, page, total) => {
  const live = Boolean(ctx.animate) && !c.revealed;
  const groups = c.groups || [];
  return h(
    "div",
    { class: `cin${live ? " ft-wait" : ""}` },
    eyebrow(c, 0),
    c.title ? h("h2", { ...rv(1, { class: "h-display" }), "data-maxl": "2" }, c.title) : null,
    h(
      "div",
      { class: "ft-body" },
      h(
        "div",
        { class: "ft-list", "data-n": String(Math.min(6, groups.length)) },
        groups.length ? groups.map((_, gi) => fortuneRow(c, gi, live)).filter(Boolean) : h("p", { class: "ft-empty", text: c.emptyNote || "今年没有能拿来推荐的音乐、影视和游戏，节目单先空着。" }),
      ),
      live ? fortuneRitual(c) : null,
    ),
    foot(c, ctx, page, total),
  );
};

// ---------- 对外 ----------
export function renderCard(spec, ctx = {}) {
  const c = normalizeCard(spec);
  c.__ratio = ctx.ratio || "3:4";
  const total = ctx.total || 1, page = ctx.page || 1;
  const el = h("section", {
    class: `card l-${c.layout} align-${c.align} ${c.__ratio === "9:16" ? "r916" : ""} ${ctx.animate ? "" : "is-static"}`,
    "data-id": c.id || "", "data-layout": c.layout, "aria-label": `第 ${page} 张贺卡`,
  });
  applyPalette(el, c.palette);
  el.append((B[c.layout] || B.quote)(c, ctx, page, total));
  return el;
}

// 排版质检：数字缩到不溢出、标题不超过行数、拼贴按可用空间缩放、整页放不下就整体等比缩小。返回检查记录。
export function fitCard(el) {
  const notes = [];
  el.querySelectorAll(".num").forEach((n) => {
    const target = Number(n.dataset.size) || 210;
    const wrap = n.parentElement, box = wrap.parentElement;
    const unit = wrap.querySelector(".unit");
    const measure = (withUnit) => {
      const maxW = box.clientWidth - (withUnit && unit ? unit.offsetWidth + 14 : 0) - 2;
      let size = target;
      n.style.fontSize = size + "px";
      let guard = 0;
      while (n.scrollWidth > maxW && size > 28 && guard++ < 90) {
        size -= 3;
        n.style.fontSize = size + "px";
      }
      return size;
    };
    let size = measure(true);
    if (unit && size < 150) {
      wrap.classList.add("stack");
      const stacked = measure(false);
      if (stacked > size * 1.15) size = stacked;
      else { wrap.classList.remove("stack"); size = measure(true); }
    }
    if (size < target - 5) notes.push(`number ${target}→${size}px`);
  });
  el.querySelectorAll("[data-maxl]").forEach((t) => {
    const maxL = Number(t.dataset.maxl);
    const start = parseFloat(getComputedStyle(t).fontSize);
    let fs = start;
    const lines = () => {
      const lh = parseFloat(getComputedStyle(t).lineHeight) || fs * 1.3;
      return Math.round(t.scrollHeight / lh);
    };
    let guard = 0;
    while (lines() > maxL && fs > 17 && guard++ < 60) {
      fs -= 1.5;
      t.style.fontSize = fs + "px";
    }
    if (guard && fs < start) notes.push(`title ${start}→${fs.toFixed(1)}px`);
  });
  // 标了 data-one 的元素必须自己占满一行：折行了就缩小字号，最多缩到六成
  el.querySelectorAll("[data-one]").forEach((t) => {
    t.style.fontSize = "";
    const start = parseFloat(getComputedStyle(t).fontSize);
    let fs = start, guard = 0;
    while (t.getClientRects().length > 1 && fs > start * 0.6 && guard++ < 24) t.style.fontSize = `${(fs -= 1.5)}px`;
  });
  el.querySelectorAll(".flag").forEach((f) => {
    const col = f.parentElement, plot = col.parentElement;
    const pr = plot.getBoundingClientRect(), fr = f.getBoundingClientRect();
    f.classList.remove("left", "right");
    if (fr.left < pr.left + 4) f.classList.add("left");
    else if (fr.right > pr.right - 4) f.classList.add("right");
  });
  el.querySelectorAll(".stage").forEach((stage) => {
    const prints = [...stage.querySelectorAll(".print")];
    if (!prints.length) return;
    const need = Math.max(...prints.map((p) => parseFloat(p.style.top) + parseFloat(p.style.height))) + 18;
    const k = (stage.clientHeight + 14) / need;
    if (k < 0.999 || k > 1.001) {
      const kk = Math.min(1.1, k);
      prints.forEach((p) => {
        for (const key of ["left", "top", "width", "height"]) p.style[key] = `${parseFloat(p.style[key]) * kk}px`;
      });
      notes.push(`collage ${Math.round(kk * 100)}%`);
    }
  });
  placeTrack(el);
  fitParty(el);
  const cin = el.querySelector(".cin");
  if (cin) {
    cin.style.cssText += ";transform:none;width:100%;left:auto;top:auto;position:relative;height:100%";
    if (cin.scrollHeight - cin.clientHeight > 1) {
      const s = Math.max(0.7, cin.clientHeight / cin.scrollHeight);
      cin.style.position = "absolute";
      cin.style.left = "50%";
      cin.style.top = "50%";
      cin.style.width = `${100 / s}%`;
      cin.style.height = `${100 / s}%`;
      cin.style.transform = `translate(-50%,-50%) scale(${s})`;
      notes.push(`content shrunk to ${Math.round(s * 100)}%`);
    }
  }
  layoutMasks(el); // 拼贴缩放之后遮挡块的位置才定得下来
  el.dataset.qa = notes.length ? "adjusted" : "ok";
  return { ok: true, notes };
}

// 轨迹线（motif: track）是装饰，不能压在文字上：量出各段内容之间最大的空档，把线挪过去并压扁到放得下；实在没有空档就淡化成底纹
function placeTrack(el) {
  const svg = el.querySelector(".motif svg[data-track]");
  const cin = el.querySelector(".cin");
  if (!svg || !cin) return;
  const card = el.getBoundingClientRect();
  const k = card.width / CARD_W || 1; // 卡片可能被整体缩放过，换算回 480 宽的坐标
  const top = (r) => (r.top - card.top) / k, bottom = (r) => (r.bottom - card.top) / k;
  const blocks = [...cin.children].filter((n) => !n.classList.contains("motif") && n.getBoundingClientRect().height > 0).map((n) => n.getBoundingClientRect());
  let bandTop = 0, bandH = 0;
  for (let i = 0; i + 1 < blocks.length; i++) {
    const g = top(blocks[i + 1]) - bottom(blocks[i]);
    if (g > bandH) { bandH = g; bandTop = bottom(blocks[i]); }
  }
  const hh = CARD_H[el.classList.contains("r916") ? "9:16" : "3:4"];
  const c0 = hh * 0.36, c1 = hh * 0.69; // 线在纵向上的范围
  const center = (c0 + c1) / 2;
  svg.style.transformOrigin = `50% ${center}px`;
  if (bandH >= 56) {
    const s = Math.max(0.3, Math.min(1, (bandH - 8) / (c1 - c0)));
    svg.style.transform = `translate(var(--mx, 0px), var(--my, 0px), 0) translateY(${(bandTop + bandH / 2 - center).toFixed(1)}px) scaleY(${s.toFixed(3)})`;
    svg.style.opacity = "";
  } else {
    svg.style.transform = "";
    svg.style.opacity = ".2";
  }
}

// 封面的收件人 / 寄信人一行放下，放不下就缩小字号，不折行
function fitParty(el) {
  el.querySelectorAll(".l-cover .addr b").forEach((b) => {
    b.style.fontSize = "";
    let size = parseFloat(getComputedStyle(b).fontSize) || 19;
    let guard = 0;
    while (b.scrollWidth > b.clientWidth + 1 && size > 14 && guard++ < 12) b.style.fontSize = `${--size}px`;
  });
}

// 翻到这一张时，让数字从 0 跑到真实值（尊重系统「减弱动态效果」）
export function animateCard(el) {
  const reduce = matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.querySelectorAll(".num[data-count]").forEach((n) => {
    const end = Number(n.dataset.count), dec = Number(n.dataset.decimals) || 0;
    if (reduce || !Number.isFinite(end) || n.dataset.done) return;
    n.dataset.done = "1";
    const t0 = performance.now(), dur = 1050;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      n.textContent = fmt(end * e, dec);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
