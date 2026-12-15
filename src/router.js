// 极简视图路由：一次只挂载一个页面，切换时旧页淡出、新页进场。
import { setState, state } from "./store.js";

const registry = new Map();
let current = null;
export const actions = {}; // 各页面模块把需要被别处调用的动作挂在这里（例如「看示例」）

export function registerViews(map) {
  for (const [name, factory] of Object.entries(map)) registry.set(name, factory);
}

export function go(name, opts = {}) {
  const factory = registry.get(name);
  if (!factory) return;
  let next;
  try {
    next = factory(opts);
  } catch (e) {
    // 新页面没建起来时保留当前页面，至少让用户还能操作
    console.error(e);
    window.dispatchEvent(new CustomEvent("view:error", { detail: { message: "这个页面没有打开，请再试一次" } }));
    return;
  }
  return show(next, name, opts);
}

// 进度页这类「现场拼出来」的页面直接把对象交进来
export function show(next, name = state?.view || "analyze", opts = {}) {
  const root = document.getElementById("app");
  const old = current;
  next.el.classList.add("view");
  current = next;
  setState({ view: name });
  // 从年报回到书桌：书桌从左边推回来，旧页往右让开（滚动位置不变，由调用方传 keepScroll）
  if (opts.fromLeft) {
    next.el.classList.add("enter-left");
    old?.el.classList.add("leave-push");
  }
  if (old) {
    old.el.classList.add("leaving");
    try {
      old.cleanup?.();
    } catch (e) {
      console.warn(e);
    }
    setTimeout(() => old.el.remove(), 360);
  }
  root.append(next.el);
  window.dispatchEvent(new CustomEvent("view:change", { detail: { name, opts } }));
  if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  return next;
}

export const currentView = () => current;
