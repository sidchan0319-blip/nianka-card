// 通用小工具：DOM 构建、数字格式化、颜色运算

export function h(tag, attrs, ...children) {
  const el = tag.startsWith("svg:") ? document.createElementNS("http://www.w3.org/2000/svg", tag.slice(4)) : document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.setAttribute("class", v);
      else if (k === "style" && typeof v === "object") for (const [p, pv] of Object.entries(v)) el.style.setProperty(p, pv);
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// 千分位；decimals 固定小数位
export function fmt(n, decimals = 0) {
  if (n == null || Number.isNaN(Number(n))) return String(n ?? "");
  return Number(n).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// 颜色：hex -> rgb，混合，相对亮度，对比度
export function hexRgb(hex) {
  let s = String(hex || "").replace("#", "").trim();
  if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
export const rgbCss = (rgb, a = 1) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
export function luminance([r, g, b]) {
  const f = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
export function mix(a, b, t) {
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
}
export function toHex(rgb) {
  return "#" + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
}

// 感知亮度近似（HSL 的 L），用来在纸上判断该用深字还是浅字
export function lightness([r, g, b]) {
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255;
}

// 修正 AI 给的配色：非法值回落默认；纸与字对比度不足就加深/提亮字；强调色在纸上至少能看清大字
export function normalizePalette(p = {}, fallback) {
  const out = { paper: hexRgb(p.paper) || fallback.paper.slice(), ink: hexRgb(p.ink) || fallback.ink.slice(), accent: hexRgb(p.accent) || fallback.accent.slice() };
  let guard = 0;
  while (contrast(out.ink, out.paper) < 7 && guard++ < 40) {
    out.ink = lightness(out.paper) > 0.5 ? mix(out.ink, [12, 12, 12], 0.18) : mix(out.ink, [250, 248, 242], 0.18);
  }
  guard = 0;
  while (contrast(out.accent, out.paper) < 2.4 && guard++ < 40) {
    out.accent = lightness(out.paper) > 0.5 ? mix(out.accent, [10, 10, 10], 0.16) : mix(out.accent, [255, 255, 250], 0.16);
  }
  // 压在强调色上的反白字
  const accentInk = contrast(out.accent, [255, 255, 255]) >= 3.2 && lightness(out.accent) < 0.62 ? [255, 255, 255] : [16, 16, 16];
  return { ...out, accentInk };
}

export const prefersReducedMotion = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function uid(prefix = "id") {
  return prefix + "_" + Math.random().toString(36).slice(2, 8);
}

// 贺卡用到的字体面。浏览器只在元素用到时才加载，排版质检必须等它们到位，否则量到的是回退字体的宽度。
const FACES = [["Inter", 400], ["Inter", 500], ["Inter", 600], ["Inter", 700], ["Anton", 400], ["Instrument Serif", 400, "italic"], ["Instrument Serif", 400], ["IBM Plex Mono", 400], ["IBM Plex Mono", 500]];
export async function ensureFonts() {
  if (!document.fonts?.load) return;
  await Promise.all(FACES.map(([fam, w, it]) => document.fonts.load(`${it ? it + " " : ""}${w} 20px "${fam}"`, "0123456789 年度贺卡").catch(() => {})));
}

// 结构化数据里只有 JSON 类型，这样克隆足够，也不会把原型带进去
export function deepClone(v) {
  return v == null ? v : JSON.parse(JSON.stringify(v));
}
