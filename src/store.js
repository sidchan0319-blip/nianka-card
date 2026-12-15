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
  seed: 0, // 这一次生成的种子：入场动效、装饰、签卡的仪式和互动项都从它来，浏览同一套时不变
  year: null, // 这份总结是哪一年；没选就是今年（示例固定 2026）
  questions: [], // 核对之后、设计之前在本机出的题（qa.js）
  answers: {}, // 本人给的回答：题 id -> 选项标签；"none" 是「都不是」
  entered: false, // 这一套的入场（书桌 -> 星图纸扇）演过没有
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
export const yearOf = () => Number(state.year) || new Date().getFullYear();
export const visibleCards = () => (state.plan?.cards || []).filter((c) => !c.hidden);
