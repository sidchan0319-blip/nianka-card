// 全局状态：一个普通对象 + 订阅，够用且好调试。
const subs = new Set();

export const state = {
  view: "home", // home | collect | analyze | highlights | viewer | grid
  images: [], // { id, name, kind, w, h, dataUrl, preview, size, sample, dupOf }
  note: "", // 本人补充的一段话
  extra: {}, // 本人补充的几项数：项目、视频、差旅、城市（collect 页），发请求时并进 note
  status: null, // /api/status：{ ai: "ok" | "demo", model }
  analysis: null, // 识别 + 整理结果：{ items, highlights, connections, warnings, demo }
  plan: null, // 设计方案：{ theme, cards, demo }
  ratio: "3:4",
  seed: 0, // 这一次生成的种子：入场动效、装饰、签卡的仪式和互动项都从它来，浏览同一套时不变
  year: null, // 这份总结是哪一年；没选就是今年（示例固定 2026）
  questions: [], // 核对之后、设计之前在本机出的题（qa.js）
  answers: {}, // 本人给的回答：题 id -> 选项的值（一颗基础键）；"none" 是「都不是」；没答是跳过
  qAt: 0, // 问答页停在第几题
  linkNotes: {}, // 本人对「同月的两条记录有没有关系」的回答和补充：联系 id -> { yes, note }
  stash: null, // 看示例之前收起来的本人进度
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
// 补充文字：自由写的一段 + 几项数。发给接口的是合在一起的一段
const EXTRA_LINES = { projects: (v) => (v > 0 ? `今年做了 ${v} 个项目` : ""), videos: (v) => (v > 0 ? `今年拍了 ${v} 条视频` : ""), trips: (v) => (v > 0 ? `今年出差 ${v} 次` : ""), cities: (v) => (v ? `今年去了这些城市：${v}` : "") };
export const noteText = () => [String(state.note || "").trim(), ...Object.entries(state.extra || {}).map(([k, v]) => (EXTRA_LINES[k] || (() => ""))(String(v || "").trim()))].filter(Boolean).join("\n");
