// 入口：注册页面、接上全局的选图 / 拖拽 / 粘贴，渲染首页。
import { state, setState, subscribe, yearOf } from "./store.js";
import { go, registerViews, actions } from "./router.js";
import { sleep } from "./util.js";
import { getStatus } from "./api.js";
import { addFiles, ImageError } from "./upload.js";
import { renderTopbar, toast } from "./ui.js";
import { setCredit, setYear } from "./cards.js";
import { mountDesk } from "./desk.js";
import { mountCollect, mountHighlights, mountQuestions, startSample, intake } from "./flow.js";
import { mountViewer, mountGrid } from "./report.js";

// ---------- 首页在 desk.js：年末书桌 ----------

// ---------- 全局：选图 / 拖拽 / 粘贴 ----------
function pick() {
  const input = document.getElementById("picker");
  input.value = "";
  input.click();
}

function bindGlobals() {
  const input = document.getElementById("picker");
  input.addEventListener("change", async () => {
    if (!input.files?.length) return;
    try {
      await intake(() => addFiles(input.files));
    } finally {
      input.value = "";
    }
  });

  document.addEventListener("paste", (e) => {
    if (!["home", "collect"].includes(state.view)) return;
    const files = [...(e.clipboardData?.items || [])].filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter(Boolean);
    if (!files.length) return;
    e.preventDefault();
    intake(() => addFiles(files));
  });

  // 拖拽：整页任意位置都能放
  let depth = 0;
  const overlay = document.getElementById("drop");
  window.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    if (!["home", "collect"].includes(state.view)) return;
    depth++;
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add("in"));
  });
  window.addEventListener("dragleave", () => {
    if (--depth <= 0) {
      depth = 0;
      overlay.classList.remove("in");
      setTimeout(() => (overlay.hidden = true), 260);
    }
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    overlay.classList.remove("in");
    setTimeout(() => (overlay.hidden = true), 260);
    if (!["home", "collect"].includes(state.view)) return;
    if (e.dataTransfer?.files?.length) intake(() => addFiles(e.dataTransfer.files));
  });

  // 做好了贺卡还没导出就刷新，桌面端提醒一句
  window.addEventListener("beforeunload", (e) => {
    if (state.plan && !state.exported && matchMedia("(hover:hover)").matches) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  window.addEventListener("view:change", () => renderTopbar());
  window.addEventListener("view:error", (e) => toast(e.detail.message, { type: "error" }));
  subscribe((s) => {
    if (s.view !== "viewer") renderTopbar();
  });
}

// 兜底：任何没被接住的异常都至少让用户知道出了问题，而不是点了没反应
function guardGlobals() {
  const say = () => {
    if (document.querySelector(".toast-error")) return;
    toast("出了点问题，请刷新页面再试一次", { type: "error", ms: 6000 });
  };
  window.addEventListener("error", (e) => {
    if (e.message) console.error(e.error || e.message);
    say();
  });
  window.addEventListener("unhandledrejection", (e) => {
    console.error(e.reason);
    say();
  });
}

async function boot() {
  guardGlobals();
  registerViews({ home: mountDesk, collect: mountCollect, highlights: mountHighlights, questions: mountQuestions, viewer: mountViewer, grid: mountGrid });
  actions.pick = pick;
  actions.sample = startSample;
  bindGlobals();
  // 首页的按钮和提示取决于当前是不是演示模式：先等接口状态（最多 1.2 秒）再画，免得先画一遍又跳一下
  const st = await Promise.race([getStatus(), sleep(1200).then(() => ({ ok: false, ai: "none", model: "", pending: true }))]);
  setState({ status: st });
  setCredit(st.credit?.short);
  setYear(yearOf()); // 卡片上的年份、落款跟着这份总结的年份走
  subscribe(() => setYear(yearOf()));
  go("home");
  if (st.pending) {
    const real = await getStatus();
    setState({ status: real });
    setCredit(real.credit?.short);
    if (state.view === "home") go("home", { keepScroll: true });
  }
}

boot();
