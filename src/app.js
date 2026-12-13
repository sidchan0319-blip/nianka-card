// 入口：注册页面、接上全局的选图 / 拖拽 / 粘贴，渲染首页。
import { state, setState, subscribe } from "./store.js";
import { go, registerViews, actions } from "./router.js";
import { h, ensureFonts, sleep } from "./util.js";
import { getStatus } from "./api.js";
import { addFiles, ImageError } from "./upload.js";
import { renderTopbar, button, toast, cardFrame, icon } from "./ui.js";
import { renderCard, fitCard } from "./cards.js";
import { DEMO_PLAN, SAMPLE_IMAGES } from "../shared/demo-data.js";
import { mountCollect, mountHighlights, startSample, intake } from "./flow.js";
import { mountViewer, mountGrid } from "./report.js";

// ---------- 首页 ----------
let sampleCache = null;
export function sampleImages() {
  if (!sampleCache) {
    sampleCache = Promise.all(
      SAMPLE_IMAGES.map((s) =>
        fetch(`assets/sample/${s.file}`)
          .then((r) => r.blob())
          .then((b) => new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.onerror = rej;
            fr.readAsDataURL(b);
          })),
      ),
    );
    sampleCache.catch(() => (sampleCache = null));
  }
  return sampleCache;
}

function heroStack() {
  const box = h("div", { class: "hero-stack", "aria-hidden": "true" });
  const tilt = h("div", { class: "stack-tilt" });
  const stack = h("div", { class: "fanned" });
  tilt.append(stack);
  box.append(tilt);
  const picks = ["c6", "c2", "c1"].map((id) => DEMO_PLAN.cards.find((c) => c.id === id));
  let alive = true;
  (async () => {
    const [imgs] = await Promise.all([sampleImages(), ensureFonts()]);
    if (!alive) return;
    picks.forEach((spec, i) => {
      const item = h("div", { class: `stack-item s${i}` });
      const card = renderCard(spec, { images: imgs, page: 1, total: DEMO_PLAN.cards.length, animate: false });
      card.style.transformOrigin = "0 0";
      card.querySelector(".cf .pg")?.remove(); // 首页的卡片只是装饰，不带页码
      item.append(card);
      stack.append(item);
    });
    const size = () => {
      const wide = matchMedia("(min-width: 981px)").matches;
      const s = Math.min(wide ? 0.9 : 1, box.clientWidth / 420, (box.clientHeight || 600) / 560);
      stack.querySelectorAll(".card").forEach((c) => {
        c.style.transform = `scale(${s})`;
        fitCard(c);
      });
      stack.style.setProperty("--s", s);
    };
    size();
    window.addEventListener("resize", size);
    requestAnimationFrame(() => stack.classList.add("ready"));
    // 指针设备上给一点视差；触屏没有悬停，只留呼吸感
    if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
      box.addEventListener("pointermove", (e) => {
        const r = box.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
        stack.style.setProperty("--px", x.toFixed(3));
        stack.style.setProperty("--py", y.toFixed(3));
      });
      box.addEventListener("pointerleave", () => (tilt.style.transform = ""));
    }
  })();
  return { box, cleanup: () => (alive = false) };
}

function home() {
  const stack = heroStack();
  const el = h(
    "div",
    { class: "page home" },
    h(
      "main",
      { class: "hero" },
      h(
        "div",
        { class: "hero-copy" },
        h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "2026 · 年终"),
        h("h1", { class: "hero-title" }, "给自己的", h("br"), "年度贺卡"),
        h("p", { class: "lede", text: "每个 App 都只记得你的一部分。把这一年的截图和照片交给 AI，拼成一个完整的你，再做成一套寄给自己的贺卡。" }),
        // 当前是什么模式，一进首页就说清楚：没接 AI 时主按钮换成示例，免得传完图才发现识别不了
        (() => {
          const mode = state.status?.ai;
          const demo = mode !== "ok" && mode !== "none";
          const upload = button("上传我的年度记忆", { variant: demo ? "ghost" : "primary", size: "xl", icon: "up", onClick: () => actions.pick?.() });
          const sample = button("先看一个示例", { variant: demo ? "primary" : "ghost", size: "xl", onClick: () => actions.sample?.() });
          const note =
            mode === "ok"
              ? h("p", { class: "fine", text: "截图、照片都可以。拖进来，或直接粘贴也行。" })
              : mode === "none"
                ? h("p", { class: "fine mode-note", role: "note" }, icon("warn", 15), "暂时连不上服务器，稍后刷新再试。")
                : mode === "down"
                  ? h("p", { class: "fine mode-note is-demo", role: "note" }, icon("warn", 15), "AI 的额度暂时用完了，稍后会自动恢复。先用内置示例走一遍完整流程。")
                  : h("p", { class: "fine mode-note is-demo", role: "note" }, icon("image", 15), "当前是演示模式：先用内置示例走一遍完整流程。接上智谱 GLM 接口后，就能识别你自己的截图和照片。");
          return [h("div", { class: "hero-actions" }, demo ? [sample, upload] : [upload, sample]), note];
        })(),
      ),
      stack.box,
    ),
    h(
      "section",
      { class: "how" },
      ...[
        ["01", "上传这一年的截图和照片", "不用分类，混着放就行"],
        ["02", "AI 认出来、串起来", "先给你确认，再动手设计"],
        ["03", "一套能翻、能存的贺卡", "每一张都能单独发出去"],
      ].map(([n, t, d]) => h("div", { class: "how-item" }, h("span", { class: "how-n", text: n }), h("b", { text: t }), h("span", { text: d }))),
    ),
    h(
      "section",
      { class: "promise" },
      h("p", { text: "图片只用于这一次识别，服务器不保存。手机号、证件号、订单号会自动打码。你的贺卡默认不公开。" }),
    ),
    h("footer", { class: "site-foot" }, h("span", { text: "由智谱 GLM-5.4 驱动" }), h("span", { class: "sep", text: "·" }), h("span", { text: "用 ZCode 制作" })),
  );
  return { el, cleanup: stack.cleanup };
}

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
  registerViews({ home, collect: mountCollect, highlights: mountHighlights, viewer: mountViewer, grid: mountGrid });
  actions.pick = pick;
  actions.sample = startSample;
  bindGlobals();
  // 首页的按钮和提示取决于当前是不是演示模式：先等接口状态（最多 1.2 秒）再画，免得先画一遍又跳一下
  const st = await Promise.race([getStatus(), sleep(1200).then(() => ({ ok: false, ai: "none", model: "", pending: true }))]);
  setState({ status: st });
  go("home");
  if (st.pending) {
    const real = await getStatus();
    setState({ status: real });
    if (state.view === "home") go("home", { keepScroll: true });
  }
}

boot();
