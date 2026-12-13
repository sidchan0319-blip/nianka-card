// 全局状态：一个普通对象 + 订阅，够用且好调试。
const subs = new Set();

export const state = {
  view: "home", // home | collect | analyze | highlights | viewer | grid
  images: [], // { id, name, kind, w, h, dataUrl, preview, size, sample, dupOf }
  note: "",
  status: null, // /api/status：{ ai: "ok" | "demo", model }
  analysis: null, // 识别 + 整理结果：{ items, highlights, connections, warnings, demo }
  plan: null, // 设计方案：{ theme, cards, demo }
  ratio: "3:4",
  colophon: true,
  exported: false,
  busy: false,
};

export function setState(patch) {
  Object.assign(state, typeof patch === "function" ? patch(state) : patch);
  subs.forEach((fn) => fn(state));
}

export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
export const isDemo = () => state.status?.ai !== "ok";
export const visibleCards = () => (state.plan?.cards || []).filter((c) => !c.hidden);
