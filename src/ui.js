// 界面公共件：顶栏、卡片缩放框、底部面板、轻提示、图标
import { h, uid } from "./util.js";
import { state, yearOf } from "./store.js";
import { renderCard, fitCard, CARD_W, CARD_H } from "./cards.js";
import { go, actions } from "./router.js";

// ---------- 图标：细线，统一 1.6 描边 ----------
const I = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  hide: '<path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.6 3.6 10 7-1 2.4-2.9 4.6-5.4 5.8M6.5 6.6C4.4 8 2.8 10 2 12c1.4 3.4 5 7 10 7 1.3 0 2.5-.2 3.6-.6"/>',
  show: '<path d="M2 12c1.4-3.4 5-7 10-7s8.6 3.6 10 7c-1.4 3.4-5 7-10 7S3.4 15.4 2 12z"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l5-5 4 4 3-3 3 3"/>',
  warn: '<path d="M12 4l9 16H3L12 4zM12 10v4M12 17.2v.3"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  more: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
  trash: '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
};
export const icon = (name, size = 18) => {
  const span = h("span", { class: "ic", "aria-hidden": "true", style: { width: `${size}px`, height: `${size}px` } });
  span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${I[name] || ""}</svg>`;
  return span;
};

// ---------- 轻提示 ----------
export function toast(message, { type = "info", ms = 3200 } = {}) {
  const box = document.getElementById("toasts");
  const el = h("div", { class: `toast toast-${type}`, role: "status" }, icon(type === "error" ? "warn" : "check"), h("span", { text: message }));
  box.append(el);
  requestAnimationFrame(() => el.classList.add("in"));
  setTimeout(() => {
    el.classList.remove("in");
    setTimeout(() => el.remove(), 320);
  }, ms);
  return el;
}

// ---------- 按钮 ----------
export function button(label, { variant = "", icon: ic = null, size = "", onClick, disabled = false, title = "", type = "button", attrs = {} } = {}) {
  const b = h("button", { ...attrs, type, class: `btn ${variant ? "btn-" + variant : ""} ${size ? "btn-" + size : ""}`, title, onclick: onClick }, ic ? icon(ic) : null, h("span", { text: label }));
  b.disabled = disabled;
  return b;
}

// ---------- 顶栏 ----------
const TITLES = { collect: "整理我的记录", analyze: "正在读你的记录", highlights: "先确认，再做贺卡", questions: "问你几句", grid: "整理台" };
export function renderTopbar() {
  const bar = document.getElementById("topbar");
  if (!bar) return;
  const v = state.view;
  if (v === "viewer") return bar.replaceChildren();
  const demo = state.status?.ai !== "ok";
  const status = h(
    "span",
    { class: `status ${demo ? "is-demo" : "is-live"}`, title: demo ? "还没有连接 GLM 接口，只能体验内置示例" : `AI 在线 · ${state.status?.credit?.names || state.status?.model || "GLM"}` },
    h("i", { class: "dot" }),
    h("span", { text: state.status?.ai === "none" ? "离线" : demo ? "演示模式" : "AI 在线" }),
  );
  let left;
  if (v === "home") left = h("a", { class: "brand", href: "./" }, h("span", { class: "brand-mark", text: String(yearOf()).slice(2) }), h("span", { text: "年度贺卡" }));
  else {
    const backTo = v === "grid" ? "viewer" : v === "questions" ? "highlights" : "collect";
    const label = v === "grid" ? "返回翻卡" : v === "questions" ? "返回亮点" : v === "highlights" ? "返回素材" : "首页";
    left = h("div", { class: "tb-left" }, h("button", { class: "btn btn-ghost btn-sm", onclick: () => go(backTo), type: "button" }, icon("back", 16), h("span", { text: label })), h("span", { class: "tb-title", text: TITLES[v] || "" }));
  }
  const right = h("div", { class: "tb-right" }, v === "home" ? h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => actions.sample?.() }, icon("image", 16), h("span", { text: "看示例" })) : null, status);
  bar.replaceChildren(left, right);
}

// ---------- 卡片缩放框 ----------
// 贺卡永远按 480 宽真实排版，这里只做整体缩放。量的是外层容器（格子）的宽度，容器变宽变窄都会跟着重算。
const frames = new Map(); // 容器 -> fit
if (typeof ResizeObserver !== "undefined") {
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const fn = frames.get(e.target);
      if (fn) fn(e.contentRect.width);
    }
  });
  window.__frameRO = ro;
}
export function cardFrame(spec, ctx = {}, { maxHeight = 0, observe = true, maxScale = 1 } = {}) {
  const ratio = ctx.ratio || state.ratio;
  const box = h("div", { class: "frame" });
  // 观察的是这条零高度的探针，而不是外框本身：在回调里改外框高度不会再触发自己，浏览器也就不会报布局循环
  const probe = h("i", { class: "frame-probe", "aria-hidden": "true" });
  const stage = h("div", { class: "frame-stage" });
  const card = renderCard(spec, { images: state.images.map((i) => i.dataUrl), masks: state.images.map((i) => i.mask || []), colophon: state.colophon, ...ctx, ratio });
  // 卡片永远 480 宽、原尺寸排版，中心钉在舞台中心；缩放围绕中心，舞台的尺寸就是缩放后的尺寸
  card.style.left = `${-CARD_W / 2}px`;
  card.style.top = `${-CARD_H[ratio] / 2}px`;
  stage.append(card);
  box.append(probe, stage);
  const st = { scale: 1, width: -1 };
  const fit = (width) => {
    if (width != null && Math.abs(width - st.width) < 0.5) return; // 高度变化也会触发回调，宽度没变就不用重排
    if (width == null && !box.isConnected) return; // 还没挂到页面上量不到宽度，挂上后观察器会立刻回调一次
    let w = width || box.clientWidth;
    // 有的容器在居中布局下宽度是 0：往上找一个量得到宽度的祖先
    for (let el = box.parentElement; !w && el; el = el.parentElement) w = el.clientWidth;
    if (!w) return;
    st.width = width ?? -1;
    let s = Math.min(maxScale, w / CARD_W);
    const mh = typeof maxHeight === "function" ? maxHeight() : maxHeight;
    if (mh > 0) s = Math.min(s, mh / CARD_H[ratio]);
    s = Math.max(0.05, s);
    st.scale = s;
    box.style.height = `${CARD_H[ratio] * s}px`;
    card.style.transform = `scale(${s})`;
    fitCard(card);
  };
  fit();
  if (observe && window.__frameRO) {
    frames.set(probe, fit);
    window.__frameRO.observe(probe);
  }
  const destroy = () => {
    if (window.__frameRO) window.__frameRO.unobserve(probe);
    frames.delete(probe);
    box.remove();
  };
  return { wrap: box, card, fit, st, get scale() { return st.scale; }, destroy };
}

// ---------- 底部面板（编辑 / 导出 / 来源） ----------
export function sheet({ title, subtitle = "", body, actions = [], onClose, className = "" }) {
  const id = uid("sheet");
  const root = document.getElementById("sheets");
  const mask = h("div", { class: "sheet-mask", onclick: (e) => e.target === mask && close() });
  const panel = h(
    "section",
    { class: `sheet ${className}`, role: "dialog", "aria-modal": "true", "aria-label": title },
    h(
      "header",
      { class: "sheet-head" },
      h("div", null, h("h3", { text: title }), subtitle ? h("p", { class: "sheet-sub", text: subtitle }) : null),
      h("button", { class: "icon-btn", type: "button", "aria-label": "关闭", onclick: () => close() }, icon("close", 20)),
    ),
    h("div", { class: "sheet-body" }, body),
    actions.length ? h("footer", { class: "sheet-actions" }, actions) : null,
  );
  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  let closed = false;
  const close = () => {
    if (closed) return; // 关过一次就不再触发，免得 onClose 被重复调用
    closed = true;
    document.removeEventListener("keydown", onKey);
    panel.classList.remove("in");
    mask.classList.remove("in");
    document.body.classList.remove("has-sheet");
    setTimeout(() => {
      mask.remove();
      panel.remove();
    }, 340);
    onClose?.();
  };
  mask.append(panel);
  root.append(mask);
  requestAnimationFrame(() => {
    mask.classList.add("in");
    panel.classList.add("in");
  });
  document.body.classList.add("has-sheet");
  document.addEventListener("keydown", onKey);
  return { close, panel, mask };
}

// ---------- 来源查看：点开看原图，敏感区域盖着 ----------
export function lightbox(image, { caption = "" } = {}) {
  const root = document.getElementById("sheets");
  const mask = h("div", { class: "lightbox in", role: "dialog", "aria-label": "查看原图", onclick: () => close() });
  const box = h("figure", { class: "lb-fig" }, h("img", { src: image.dataUrl, alt: caption || "原图" }), (image.mask || []).map((r) => h("span", { class: "lb-mask", style: maskStyle(r) })), caption ? h("figcaption", { text: caption }) : null);
  mask.append(box);
  root.append(mask);
  document.body.classList.add("has-sheet");
  const close = () => {
    mask.remove();
    document.body.classList.remove("has-sheet");
  };
  const onKey = (e) => e.key === "Escape" && (close(), document.removeEventListener("keydown", onKey));
  document.addEventListener("keydown", onKey);
  return close;
}
export function maskStyle(region) {
  return { left: `${region.x * 100}%`, top: `${region.y * 100}%`, width: `${region.w * 100}%`, height: `${Math.max(region.h, 0.022) * 100}%` };
}
