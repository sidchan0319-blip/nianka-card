// 流程页：素材整理 -> 分析进度 -> 确认亮点 -> 一次一题的问答。真实的识别与设计请求也从这里发起。
import { state, setState, subscribe, yearOf, noteText } from "./store.js";
import { go, show, actions } from "./router.js";
import { h, sleep, deepClone } from "./util.js";
import { button, icon, toast, sheet, lightbox, maskStyle } from "./ui.js";
import { addFiles, loadSample, removeImage, ImageError } from "./upload.js";
import { analyze, design, ApiError } from "./api.js";
import { SAMPLE_IMAGES, SAMPLE_NOTE, DEMO_ANALYSIS, DEMO_RECOGNITION, DEMO_PLAN } from "../shared/demo-data.js";
import { norm } from "../shared/catalog.js";
import { buildFortune, freshSeed } from "./fortune.js";
import { writeProfile } from "./profile.js";
import { buildQuestions } from "./qa.js";
import { buildPersona } from "./keycap.js";
import { buildOverview, buildLink, findConflicts, paperOf, fromNote } from "./discovery.js";

const demo = () => state.status?.ai !== "ok";

// ---------- 进度：回首页、继续、清空、看示例时收起来 ----------
const PROGRESS = ["images", "note", "extra", "year", "analysis", "plan", "questions", "answers", "seed", "entered", "linkNotes", "exported", "qAt"];
const hasProgress = () => Boolean(state.images.length || state.analysis || state.plan);
const isReal = () => Boolean(state.images.some((i) => !i.sample) || (state.analysis && !state.analysis.demo) || (state.plan && !state.plan.demo));
// 继续做：已经做成贺卡的回到贺卡，认完的回到问答，否则回到素材
export function resumeView() {
  return state.plan ? "viewer" : state.analysis ? "questions" : "collect";
}
function stashProgress() {
  const s = {};
  for (const k of PROGRESS) s[k] = state[k];
  state.stash = s;
}
export function restoreProgress() {
  if (!state.stash) return false;
  const s = state.stash;
  state.stash = null;
  setState(s);
  return true;
}
export function resetProgress() {
  setState({ images: [], note: "", extra: {}, analysis: null, plan: null, questions: [], answers: {}, linkNotes: {}, stash: null, seed: 0, entered: false, exported: false, qAt: 0 });
}

// 加图片的统一入口：成功就进素材页，失败只提示不跳转
export async function intake(fn) {
  try {
    const r = await fn();
    if (state.view !== "collect") go("collect");
    else window.dispatchEvent(new CustomEvent("collect:refresh"));
    for (const e of r?.errors || []) toast(e.message, { type: "error", ms: 5600 });
    return r;
  } catch (e) {
    toast(e.message || "没能加进来，换一张试试", { type: "error", ms: 5600 });
  }
}

function confirmSheet({ title, body, ok, cancel = "先不了" }) {
  return new Promise((resolve) => {
    // 先记结果再关弹窗：关闭本身会触发 onClose，不能让「确定」被它改成「取消」
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    const s = sheet({
      title,
      body: h("p", { class: "sheet-text", text: body }),
      actions: [button(cancel, { onClick: () => (finish(false), s.close()) }), button(ok, { variant: "primary", onClick: () => (finish(true), s.close()) })],
      onClose: () => finish(false),
    });
  });
}

// ---------- 示例 ----------
// 示例即时打开：不走识别和设计，直接用内置的结果；全程标「示例」，不写进本人的历年档案。
// 本人手上有进度时先收起来（state.stash），书桌上能回到自己的记录
function demoAnalysis() {
  const data = deepClone({ ...DEMO_ANALYSIS, items: DEMO_RECOGNITION, demo: true });
  for (const x of data.highlights || []) x.include = true;
  for (const x of data.connections || []) x.include = true;
  for (const it of data.items || []) {
    const im = state.images[it.index];
    if (im && Array.isArray(it.sensitiveRegions) && it.sensitiveRegions.length) im.mask = it.sensitiveRegions.filter((r) => [r.x, r.y, r.w, r.h].every((n) => Number.isFinite(n))).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, type: r.type || "敏感信息" }));
  }
  return data;
}

export async function startSample() {
  if (state.busy) return;
  if (isReal() && !(await confirmSheet({ title: "先看一套示例？", body: "你现在的进度会先收起来，看完示例可以从书桌回到自己的记录。示例是虚构的，不会写进你的历年档案。", ok: "看示例" }))) return;
  if (isReal()) stashProgress();
  setState({ busy: true, images: [], analysis: null, plan: null, note: SAMPLE_NOTE, extra: {}, exported: false, questions: [], answers: {}, linkNotes: {}, seed: freshSeed(), entered: false, year: 2026 });
  try {
    await loadSample(SAMPLE_IMAGES);
  } catch (e) {
    setState({ busy: false });
    return toast("示例素材没有加载出来，刷新页面再试一次", { type: "error" });
  }
  const data = demoAnalysis();
  // 示例也先给可核对的记录摘要，允许直接继续
  setState({ analysis: data, busy: false });
  go("highlights");
}

// 这份总结是哪一年：默认今年，可以往前选。卡片上的年份、档案存哪一年、和哪一年对照，都跟着它
function yearField() {
  const now = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => now - i);
  const sel = h("select", { class: "year-select", "aria-label": "这份总结是哪一年", onchange: (e) => setState({ year: Number(e.target.value) || null }) }, years.map((y) => h("option", { value: String(y), selected: y === yearOf() ? "" : null }, `${y} 年`)));
  return h("label", { class: "field field-year" }, h("span", { class: "field-label" }, "这份总结是哪一年"), sel, h("span", { class: "field-hint", text: "卡片上的年份和落款跟着它；画像存进这一年的档案，明年可以对照。" }));
}

// 几项只有本人知道的数：项目、视频、差旅、城市。和补充的一段话一起发给识别
const EXTRA = [
  ["projects", "做了几个项目", "个"],
  ["videos", "拍了几条视频", "条"],
  ["trips", "出差几次", "次"],
  ["cities", "去了哪些城市", "城市名，用顿号隔开"],
];
function extraField() {
  const box = h("div", { class: "extra-grid" });
  const draw = () => {
    box.replaceChildren(
      ...EXTRA.map(([k, label, ph]) => {
        const el = h("input", { class: "in", type: k === "cities" ? "text" : "number", min: "0", max: "9999", inputmode: k === "cities" ? "text" : "numeric", placeholder: ph, "aria-label": label, value: state.extra?.[k] || "", oninput: (e) => (state.extra = { ...state.extra, [k]: e.target.value }) });
        return h("label", { class: "extra-item" }, h("span", { text: label }), el);
      }),
    );
  };
  draw();
  return h("div", { class: "field" }, h("span", { class: "field-label" }, "App 没记下来的几项数", h("em", { text: "选填" })), box);
}

// ---------- 第一步：素材 ----------
export function mountCollect(opts = {}) {
  const isSample = state.images.length > 0 && state.images.every((i) => i.sample);
  const list = h("ul", { class: "thumbs", role: "list" });
  const count = h("span", { class: "count" });
  const goBtn = button("交给 AI 整理", { variant: "primary", size: "lg", icon: "spark", onClick: submit });
  const note = h("textarea", { class: "note-input", rows: "3", maxlength: "300", placeholder: "比如：10 月在青岛跑了人生第一个半马。相册里那张湖是 4 月在大理拍的。", oninput: (e) => (state.note = e.target.value) });
  note.value = state.note || "";
  const growNote = () => {
    note.style.height = "auto";
    note.style.height = `${note.scrollHeight + 2}px`;
  };
  note.addEventListener("input", growNote);

  const el = h(
    "div",
    { class: "page collect" },
    h(
      "main",
      { class: "narrow" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "第一步 · 上传年度记忆"),
        h("h2", { class: "page-title", text: "把这一年的碎片交给我。" }),
        h("p", { class: "sub", text: "听歌、出行、运动、阅读的年度报告，账单，相册里的照片，都行。不用分类，认出来的事交给 AI。" }),
      ),
      isSample ? h("p", { class: "inline-note", role: "note" }, icon("image", 16), h("span", { text: "这是一套示例素材，人物和数字都是虚构的。" })) : null,
      h(
        "div",
        { class: `dropzone ${state.images.length ? "compact" : ""}`, role: "button", tabindex: "0", "aria-label": "添加图片", onclick: () => actions.pick?.(), onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), actions.pick?.()) },
        h("div", { class: "dz-inner" }, h("span", { class: "dz-icon" }, icon("image", 26)), h("b", { text: state.images.length ? "继续添加" : "拖进来，或点这里选图" }), h("span", { text: "截图、照片都行。也可以直接粘贴（⌘V / Ctrl+V）" })),
      ),
      list,
      h(
        "label",
        { class: "field" },
        h("span", { class: "field-label" }, "补充一件今年很重要的事", h("em", { text: "选填" })),
        note,
        h("span", { class: "field-hint", text: "App 没记下来的事写在这里，AI 会把它和你的截图放在一起看。" }),
      ),
      extraField(),
      isSample ? null : yearField(),
      h(
        "ul",
        { class: "tips" },
        h("li", { text: "手机号、证件号、订单号会被自动打码。拿不准的，上传前先遮一下。" }),
        h("li", { text: "重复的截图会自动跳过，只认一次。" }),
        h("li", { text: "图片只用于这一次识别，服务器不保存。" }),
      ),
    ),
    h(
      "div",
      { class: "sticky-bar bar-collect" },
      h("div", { class: "bar-left" }, h("button", { class: "btn btn-ghost", type: "button", "aria-label": "回首页", onclick: () => go("home") }, icon("back", 16), h("span", { text: "回首页" })), state.images.length ? h("button", { class: "btn btn-ghost", type: "button", "aria-label": "清空", onclick: clearAll }, icon("trash", 16), h("span", { text: "清空" })) : null),
      count,
      goBtn,
    ),
  );

  function renderList() {
    list.replaceChildren(
      ...state.images.map((im, i) =>
        h(
          "li",
          { class: `thumb${im.dupOf != null ? " is-dup" : ""}` },
          h("img", { src: im.preview, alt: im.name, onclick: () => lightbox(im, { caption: im.name }) }),
          (im.mask || []).map((r) => h("span", { class: "thumb-mask", title: `已遮挡：${r.type}` , style: maskStyle(r) })),
          im.dupOf != null ? h("span", { class: "thumb-tag", text: "重复·跳过" }) : null,
          h("span", { class: "thumb-no", text: String(i + 1).padStart(2, "0") }),
          h("button", { class: "thumb-x", type: "button", "aria-label": `移除第 ${i + 1} 张`, onclick: () => removeImage(im.id) }, icon("close", 14)),
        ),
      ),
    );
    const n = state.images.filter((x) => x.dupOf == null).length;
    count.textContent = state.images.length ? `${state.images.length} 张素材${n !== state.images.length ? ` · ${state.images.length - n} 张重复` : ""}` : "还没有图片";
    goBtn.disabled = !state.images.length || state.busy;
    goBtn.querySelector("span:last-child").textContent = state.images.length && state.images.every((x) => x.sample) && demo() ? "看这套示例贺卡" : "交给 AI 整理";
    el.querySelector(".dropzone").classList.toggle("compact", state.images.length > 0);
  }
  async function clearAll() {
    if (!state.images.length) return;
    if (await confirmSheet({ title: "清空这些素材？", body: "图片只存在当前页面里，清空后需要重新上传。已经认出来的结果也会一起清掉。", ok: "清空" })) {
      setState({ images: [], analysis: null, plan: null, questions: [], answers: {} });
      renderList();
    }
  }
  async function submit() {
    if (!state.images.some((x) => x.dupOf == null)) return toast("这几张都是重复的，换一张试试");
    setState({ busy: true });
    try {
      const data = await runAnalyze();
      // 先解除忙碌再跳页：亮点页的按钮按这个状态决定能不能点
      setState({ busy: false });
      // 中途取消会停在这里：回素材页
      if (!data) return go("collect");
      go("highlights");
    } finally {
      setState({ busy: false });
    }
  }
  const onRefresh = () => renderList();
  window.addEventListener("collect:refresh", onRefresh);
  renderList();
  requestAnimationFrame(growNote); // 等挂到页面上再量高度
  return { el, cleanup: () => window.removeEventListener("collect:refresh", onRefresh) };
}

// ---------- 进度页：步骤照实显示，不用假进度 ----------
function progressView({ title, steps, demoNote = "", cancel = false }) {
  const label = h("p", { class: "ps-label", text: "准备中……" });
  const bar = h("i", { class: "ps-bar" });
  const rows = steps.map(([name]) => h("li", { class: "live-step" }, h("i", { class: "ls-dot" }), h("b", { text: name }), h("span", { class: "ls-detail" })));
  const errBox = h("div", { class: "flow-error", hidden: true });
  const el = h(
    "div",
    { class: "page analyze" },
    h(
      "main",
      { class: "narrow center" },
      h("div", { class: "progress-stage" }, h("div", { class: "ps-cards", "aria-hidden": "true" }, h("div", { class: "sk sk2" }), h("div", { class: "sk sk1" }), h("div", { class: "sk sk0" }, h("i"), h("i"), h("b"), h("i"), h("i", { class: "short" }))), h("p", { class: "kicker center" }, title), label, h("div", { class: "ps-track" }, bar)),
      h("ol", { class: "live-steps" }, rows),
      demo() && demoNote ? h("p", { class: "inline-note", role: "note" }, icon("image", 16), h("span", { text: demoNote })) : null,
      cancel ? h("p", { class: "center" }, h("button", { class: "btn btn-ghost", type: "button", onclick: () => window.dispatchEvent(new CustomEvent("flow:cancel")) }, "取消这次识别，回到素材")) : null,
      errBox,
    ),
  );
  let timers = [];
  const api = {
    el,
    set(i, stateName, detail = "") {
      rows.forEach((r, k) => {
        const d = r.querySelector(".ls-detail");
        if (k < i) r.className = "live-step done";
        else if (k === i) {
          r.className = `live-step ${stateName}`;
          if (detail) d.textContent = detail;
        } else {
          r.className = "live-step";
          d.textContent = "";
        }
      });
      bar.style.width = `${Math.min(100, ((i + (stateName === "done" ? 1 : 0.5)) / steps.length) * 100)}%`;
    },
    say(text) {
      label.textContent = text;
    },
    cycle(lines) {
      api.stop();
      if (!lines?.length) return;
      let k = 0;
      api.say(lines[0]);
      timers.push(setInterval(() => { k = (k + 1) % lines.length; api.say(lines[k]); }, 1700));
    },
    stop() {
      timers.forEach(clearInterval);
      timers = [];
    },
    fail(e) {
      api.stop();
      api.say("这一步没走完");
      el.querySelector(".progress-stage").classList.add("failed");
      errBox.hidden = false;
      const sampleOnly = e.code === "demo_unavailable";
      errBox.replaceChildren(
        h("h3", { text: e.title || (sampleOnly ? "AI 识别还没有开通" : "出了点问题") }),
        h("p", { text: e.message || "请再试一次。" }),
        h("div", { class: "row" },
          sampleOnly ? button("用示例走一遍", { variant: "primary", onClick: () => startSample() }) : button("重试", { variant: "primary", onClick: () => window.dispatchEvent(new CustomEvent("flow:retry")) }),
          button("返回素材", { onClick: () => go("collect") }),
        ),
      );
    },
    cleanup: () => api.stop(),
  };
  return api;
}

const HINTS = ["正在整理你的旅行足迹……", "正在寻找你的年度主题曲……", "正在回顾你的运动轨迹……", "正在连接这一年的不同记忆……"];

// 发起识别，返回整理好的亮点；中途出错会停在进度页并给出出口，取消就回到素材页
export async function runAnalyze() {
  const skipped = state.images.filter((x) => x.dupOf != null).length;
  const view = progressView({ title: `正在读你的 ${yearOf()}`, steps: [["上传素材"], ["逐张识别"], ["整理成亮点"]], demoNote: "演示模式：接下来看到的是内置示例的结果，不是对你图片的实时分析。你的图片不会被分析，也不会被保存。", cancel: true });
  show(view, "analyze", { keepScroll: true });
  view.set(0, "doing");
  let ctrl = new AbortController();
  const onRetry = () => ctrl.abort();
  const onCancel = () => ctrl.abort(); // 回素材页交给调用方：请求一断开它就知道了
  window.addEventListener("flow:retry", onRetry);
  window.addEventListener("flow:cancel", onCancel);
  try {
    const data = await analyze({
      signal: ctrl.signal,
      onEvent: (ev) => {
        if (ev.stage === "upload") {
          view.say("正在上传……");
          view.set(0, "doing", `${ev.total} 张${skipped ? ` · 跳过 ${skipped} 张重复` : ""}`);
          setTimeout(() => view.set(1, "doing"), 260);
        } else if (ev.stage === "recognize") {
          if (ev.done === 1) view.set(0, "done");
          view.set(1, "doing", `已认出 ${ev.done} / ${ev.total}${ev.category ? " · 上一张是" + ev.category : ""}`);
          view.say(`正在读第 ${ev.done} 张……`);
          document.querySelector(".sk0")?.classList.add("inked");
        } else if (ev.stage === "integrate") {
          view.set(1, "done");
          view.set(2, "doing");
          document.querySelector(".sk0")?.classList.add("filled");
          view.cycle(ev.labels?.length ? ev.labels : HINTS);
        }
      },
    });
    view.set(2, "done");
    view.say("整理好了。");
    await sleep(demo() ? 500 : 300);
    // 给每条亮点加上默认的选中状态
    for (const x of data.highlights || []) x.include = true;
    for (const x of data.connections || []) x.include = true;
    // 识别出的敏感区域，挂到素材上，预览和贺卡里都会盖住
    for (const it of data.items || []) {
      if (!Array.isArray(it.sensitiveRegions) || !it.sensitiveRegions.length) continue;
      const im = state.images[it.index];
      if (im) im.mask = it.sensitiveRegions.filter((r) => [r.x, r.y, r.w, r.h].every((n) => Number.isFinite(n))).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, type: r.type || "敏感信息" }));
    }
    // 服务端也认出的重复截图：记在素材上，缩略图上标出来
    const dup = (data.items || []).map((it, i) => (it.duplicateOf != null && Number.isInteger(it.duplicateOf) ? [i, it.duplicateOf] : null)).filter(Boolean);
    if (dup.length) setState((s) => ({ images: s.images.map((im, i) => { const d = dup.find(([a]) => a === i); return d ? { ...im, dupOf: d[1] } : im; }) }));
    setState({ analysis: { ...data, demo: Boolean(data.demo), excluded: [] }, questions: [], answers: {}, linkNotes: {}, plan: null, exported: false });
    return data;
  } catch (e) {
    if (e.name === "AbortError") return null;
    view.fail(e);
    return null;
  } finally {
    window.removeEventListener("flow:retry", onRetry);
    window.removeEventListener("flow:cancel", onCancel);
  }
}

// ---------- 本机拼的几张卡：年度概览、最有意思的一条关联、人格卡、签卡 ----------
// 概览和关联放在封面后面（整套的前面），人格卡跟在内容卡后面，签卡永远在最后。都只从确认过的记录里来
const LOCAL = ["overview", "link", "persona", "fortune"];
export function localCards(plan, seed = state.seed, { keepFortune, prev = [] } = {}) {
  const a = state.analysis || {};
  const out = [];
  const wasHidden = (id) => Boolean(prev.find((c) => c.id === id && LOCAL.includes(c.layout))?.hidden);
  const ov = buildOverview(a, plan);
  if (ov) {
    ov.hidden = wasHidden("o1");
    out.push(ov);
  }
  const lk = buildLink(a, plan);
  if (lk) {
    lk.hidden = wasHidden("k1");
    out.push(lk);
  }
  const p = buildPersona(a, state.questions, state.answers);
  if (p) {
    const ids = [...new Set((p.evidence || []).flatMap((e) => e.ids || []))];
    out.push({ id: "p1", layout: "persona", chapter: "年度人格", eyebrow: `${yearOf()} 年度人格`, title: p.title, blurb: p.blurb, persona: p, evidence: p.evidence || [], source: ids, sourceLabel: "", palette: paperOf(plan), hidden: wasHidden("p1") });
  }
  const fortune = buildFortune(seed, plan, { keep: keepFortune });
  if (keepFortune) {
    fortune.hidden = !!keepFortune.hidden;
    fortune.revealed = !!keepFortune.revealed; // 已经揭开过的，换完直接是结果
  }
  out.push(fortune);
  return out;
}
// 第一次成套：封面之后是概览和关联，内容卡之后是人格卡和签卡
function assemble(content, seed, opts) {
  const local = localCards({ cards: content }, seed, opts);
  const front = local.filter((c) => c.layout === "overview" || c.layout === "link");
  const tail = local.filter((c) => c.layout === "persona" || c.layout === "fortune");
  const [cover, ...rest] = content;
  return cover?.layout === "cover" ? [cover, ...front, ...rest, ...tail] : [...front, ...content, ...tail];
}
// 重算：本机拼的几张原地换掉；整理台里调过的顺序和隐藏状态都保留。新出来的概览和关联放封面后，新出来的人格卡放签卡前
function mergeLocal(cards, fresh) {
  const rest = cards.filter((c) => !LOCAL.includes(c.layout));
  const out = [...rest];
  const fortuneAt = cards.findIndex((c) => c.layout === "fortune");
  for (const c of [...fresh].reverse()) {
    const at = cards.findIndex((old) => old.id === c.id && LOCAL.includes(old.layout));
    let pos = at >= 0 ? cards.slice(0, at).filter((old) => !LOCAL.includes(old.layout)).length : c.layout === "overview" || c.layout === "link" ? Math.min(1, out.length) : fortuneAt >= 0 ? fortuneAt : out.length;
    out.splice(Math.max(0, Math.min(out.length, pos)), 0, c);
  }
  return out;
}

// 发起设计，返回整套方案
export async function runDesign() {
  const view = progressView({ title: "正在为每一页做设计", steps: [["确认亮点"], ["创意设计"]], demoNote: "演示模式：这套设计是内置的示例方案，「换一张」也只是在几套预设之间切换。" });
  show(view, "analyze", { keepScroll: true });
  view.set(0, "done");
  view.set(1, "doing");
  view.cycle(["正在确定年度主题……", "正在给每一页挑版式……", "正在从你的内容里取颜色……", "正在核对每一个数字……"]);
  try {
    const data = await design({ onEvent: () => {} });
    view.stop();
    view.set(1, "done");
    view.say("做好了。");
    const content = (data.cards || []).map((c) => ({ ...c, hidden: false }));
    // 每次生成抽一个种子：入场动效、装饰、签卡的仪式和互动项都从它来，浏览这一套时不变。
    // 设计结果有几张就是几张，不改章节和顺序；只在前面接上本机的概览和关联，后面接上人格卡和签卡
    const seed = freshSeed();
    const plan = { ...data, cards: [], demo: Boolean(data.demo) };
    plan.cards = assemble(content, seed);
    setState({ plan, exported: false, seed, entered: false, qAt: 0 });
    writeProfile(); // 画像跟着每次生成写进本机，逐年累积
    await sleep(350);
    return plan;
  } catch (e) {
    view.fail(e);
    return null;
  }
}
// 改答、撤来源、确认关联之后调它：本机拼的几张卡原地换掉，画像跟着更新；不重跑识别和设计，也不多发请求
export function applyLocal() {
  const plan = state.plan;
  if (!plan) return;
  const oldF = plan.cards.find((c) => c.layout === "fortune");
  const content = plan.cards.filter((c) => !LOCAL.includes(c.layout));
  const fresh = localCards({ ...plan, cards: content }, plan.seed || state.seed, { keepFortune: oldF, prev: plan.cards });
  plan.cards = mergeLocal(plan.cards, fresh);
  if (!plan.demo && !state.analysis?.demo) writeProfile();
  setState({ plan, exported: false });
}

// ---------- 第三步：确认亮点 ----------
const grow = (ta) => {
  if (!ta.isConnected) return requestAnimationFrame(() => grow(ta));
  ta.style.height = "auto";
  ta.style.height = `${ta.scrollHeight + 2}px`;
};

// 整体提醒是直接给用户看的。条数多时先露两条，其余收起，免得一进页面满屏都是黄框
function makeWarnings(list) {
  if (!list.length) return null;
  const lis = list.map((w, i) => h("li", { hidden: i > 1 ? "" : null }, icon("warn", 16), h("span", { text: w })));
  const more = h("li", { class: "warn-more" });
  more.append(h("button", { type: "button", onclick: () => { lis.forEach((li, i) => i > 1 && li.removeAttribute("hidden")); more.remove(); } }, `还有 ${list.length - 2} 条提醒`));
  return h("ul", { class: "warnings" }, ...lis, ...(list.length > 2 ? [more] : []));
}

// 几处数字对不上：同一个类别的两条记录标题一样、数字不同。请本人选一条，另一条不再采用。
// 几条都还采用着时不替本人选（单选框空着）；只有一条在采用就显示那一条
function conflictBlock(groups, rerender) {
  const sec = h("section", { class: "conflicts" }, h("h3", { class: "sec-title", text: "有几处数字对不上，请选一条" }), h("p", { class: "sec-sub", text: "多半是两张截图统计的时间不一样。你选的那条会用在贺卡里。" }));
  const list = h("ul", { class: "conflict-list" });
  sec.unresolved = () => groups.some((g) => g.filter((x) => x.include !== false).length > 1);
  const draw = () => {
    list.replaceChildren(
      ...groups.map((g) => {
        const on = g.filter((x) => x.include !== false);
        return h(
          "li",
          { class: "conflict" },
          h("div", { class: "cf-opts", role: "radiogroup", "aria-label": "采用哪一条" },
            ...g.map((hl) =>
              h("label", { class: "q-opt compact" },
                h("input", { type: "radio", name: `cf-${g[0].id}`, checked: on.length === 1 && on[0] === hl ? "" : null, onchange: () => { for (const x of g) x.include = x === hl; draw(); rerender(); } }),
                h("i"), h("span", null, h("b", { text: hl.title }), hl.keyInfo ? h("em", { text: hl.keyInfo }) : null)))),
        );
      }),
    );
    sec.hidden = false;
  };
  draw();
  sec.append(list);
  return sec;
}

export function mountHighlights() {
  const a = state.analysis;
  if (!a) return mountCollect();
  const list = h("ol", { class: "hl-list" });
  const goBtn = button(a.demo ? "没问题，继续" : "继续", { variant: "primary", size: "lg", icon: "spark", onClick: submit });
  const count = h("span", { class: "count" });
  const conflicts = findConflicts(a.highlights || []);
  const conflictSec = conflicts.length ? conflictBlock(conflicts, () => renderList()) : null;
  const el = h(
    "div",
    { class: "page highlights" },
    h(
      "main",
      { class: "narrow" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "第三步 · 确认年度亮点"),
        h("h2", { class: "page-title", text: a.demo ? `这是一套示例的 ${yearOf()}，先看一眼。` : `先确认，这是不是你的 ${yearOf()}。` }),
        h("p", { class: "sub", text: a.demo ? "人物和数字都是虚构的。可以逐条核对，也可以直接继续。" : "AI 把你的素材整理成了下面这些。说错了可以改，不想放上去的取消勾选。" }),
      ),
      a.demo ? h("p", { class: "inline-note", role: "note" }, icon("image", 16), h("span", { text: "示例：下面是一套虚构的记录，用来走通整个流程，不会写进你的历年档案。" })) : null,
      makeWarnings(a.warnings || []),
      conflictSec,
      list,
      a.connections?.length
        ? h(
            "section",
            { class: "connections" },
            h("h3", { class: "sec-title", text: "AI 发现的几次重合" }),
            h("p", { class: "sec-sub", text: "跨平台的关联只在数据站得住时才会出现。它只是一个有意思的巧合，不一定是谁导致了谁。" }),
            h(
              "ul",
              { class: "conn-list" },
              a.connections.map((c) =>
                h(
                  "li",
                  { class: "conn" },
                  h("label", { class: "check" }, h("input", { type: "checkbox", checked: c.include !== false, onchange: (e) => (c.include = e.target.checked) }), h("i")),
                  h("div", { class: "conn-body" }, h("b", { text: c.title }), h("p", { text: c.detail }), h("span", { class: "caution", text: c.caution })),
                ),
              ),
            ),
          )
        : null,
    ),
    h("div", { class: "sticky-bar" }, h("button", { class: "btn btn-ghost", type: "button", onclick: () => go("collect") }, icon("back", 16), h("span", { text: "上一步" })), count, goBtn),
  );

  function renderList() {
    list.replaceChildren(
      ...a.highlights.map((hl) => {
        const issues = h("ul", { class: "issues" }, (hl.issues || []).map((t) => h("li", null, icon("warn", 14), h("span", { text: t }))));
        // 标题用能自动撑高的多行框：模型的标题常常比一行长，用单行输入框会被截掉
        const title = h("textarea", { class: "hl-title", rows: "1", "aria-label": "亮点标题", oninput: (e) => ((hl.title = e.target.value), grow(title)) });
        title.value = hl.title;
        const copy = h("textarea", { class: "hl-copy", rows: "1", "aria-label": "推荐文案", oninput: (e) => ((hl.copy = e.target.value), grow(copy)) });
        copy.value = hl.copy || "";
        const sources = (hl.sourceImages || []).map((i) => state.images[i]).filter(Boolean);
        const row = h(
          "li",
          { class: `hli ${hl.include === false ? "off" : ""}`, "data-id": hl.id },
          h("label", { class: "check" }, h("input", { type: "checkbox", checked: hl.include !== false, onchange: (e) => ((hl.include = e.target.checked), row.classList.toggle("off", !e.target.checked), update()) }), h("i")),
          h(
            "div",
            { class: "hl-body" },
            h(
              "div",
              { class: "hl-top" },
              h("span", { class: "cat", text: hl.category || "其他" }, fromNote(hl) ? h("i", { class: "cat-note", text: "本人补充" }) : null),
              sources.length
                ? h(
                    "span",
                    { class: "srcs", role: "button", tabindex: "0", title: "看来源", onclick: () => showSource(hl, sources), onkeydown: (e) => e.key === "Enter" && showSource(hl, sources) },
                    sources.slice(0, 3).map((im) => h("span", { class: "srcs-th" }, h("img", { src: im.preview, alt: "" }), (im.mask || []).map((r) => h("i", { class: "thumb-mask", style: maskStyle(r) })))),
                    h("span", { class: "srcs-n", text: sources.length > 1 ? `${sources.length} 张来源` : "看来源" }),
                  )
                : null,
            ),
            title,
            copy,
            hl.keyInfo ? h("p", { class: "hl-key", text: hl.keyInfo }) : null,
            issues,
            h(
              "label",
              { class: "toggle" },
              h("input", { type: "checkbox", checked: hl.standalone !== false, onchange: (e) => (hl.standalone = e.target.checked) }),
              h("i"),
              h("span", { text: "单独做成一张贺卡" }),
            ),
            h(
              "label",
              { class: "hl-mood" },
              h("span", { text: "这条算" }),
              h("select", { "aria-label": "这条记录算什么", onchange: (e) => (hl.mood = e.target.value || undefined) },
                [["", "个人喜欢"], ["work", "工作需要"], ["passive", "被动听的、看的"], ["unsure", "说不准"]].map(([v, t]) => h("option", { value: v, selected: (hl.mood || "") === v ? "" : null }, t))),
            ),
          ),
        );
        grow(copy);
        grow(title);
        return row;
      }),
    );
    update();
  }
  function update() {
    const n = a.highlights.filter((x) => x.include !== false).length;
    count.textContent = `已选 ${n} 条`;
    goBtn.disabled = n === 0 || state.busy;
  }
  function showSource(hl, sources) {
    let s;
    s = sheet({
      title: "这条亮点从哪来",
      subtitle: "每一项数据都应该能回到这张原图。",
      className: "sheet-source",
      body: h(
        "div",
        { class: "source-body" },
        h("div", { class: "source-grid" }, sources.map((im) => h("button", { class: "source-img", type: "button", onclick: () => lightbox(im, { caption: im.name }) }, h("img", { src: im.dataUrl, alt: im.name }), (im.mask || []).map((r) => h("i", { class: "thumb-mask", style: maskStyle(r) }))))),
        h("dl", { class: "source-facts" }, h("dt", { text: "图里的原始数据" }), h("dd", { text: hl.rawData || "（没有记录）" }), h("dt", { text: "AI 提取的关键信息" }), h("dd", { text: hl.keyInfo || "（没有）" })),
      ),
      actions: [button("知道了", { variant: "primary", onClick: () => s.close() })],
    });
  }
  function submit() {
    // 对不上的几处还没选：先请本人选，带着两个数往下走，贺卡上的数字就没有准数了
    if (conflictSec?.unresolved()) {
      conflictSec.scrollIntoView({ behavior: "smooth", block: "center" });
      conflictSec.classList.remove("nudge");
      void conflictSec.offsetWidth;
      conflictSec.classList.add("nudge");
      return toast("有几处数字对不上，先选一条再继续", { type: "error", ms: 4200 });
    }
    const n = a.highlights.filter((x) => x.include !== false).length;
    if (!n) return;
    // 设计之前先在本机出几道题：答案会改变人格卡和来年推荐，不多发一个请求
    setState({ questions: buildQuestions(a), answers: {}, qAt: 0 });
    go("questions");
  }
  renderList();
  // 忙碌状态变化时刷新按钮：跳到这一页时分析可能刚结束，不能让按钮一直灰着
  const unsub = subscribe(() => update());
  return { el, cleanup: unsub };
}

// ---------- 第三步半：一次一题 ----------
const NONE_TEXT = "都不是，我只是随手看的";

// 一道题：先给一两条记录，再问一件只有本人知道的事。问答页和做完之后的「改答」面板共用。
// 整张选项都能点；选中样式跟着原生 checked 走（样式里用 :has，这里再同步一次 .on，老的浏览器也亮）；点选不重绘，焦点不丢
function questionField(q, { onAdjust } = {}) {
  const cur = state.answers[q.id];
  const opts = [...q.options.map((o) => ({ v: o.v, t: o.label, hint: o.hint || "" })), { v: "none", t: q.deny || NONE_TEXT, hint: "这一类的记录不拿来说你的口味" }];
  const group = h("div", { class: "q-opts", role: "radiogroup", "aria-label": q.stem });
  const labels = opts.map((o) => {
    const input = h("input", { type: "radio", name: q.id, value: o.v, checked: cur === o.v ? "" : null, onchange: () => setState({ answers: { ...state.answers, [q.id]: o.v } }) });
    return h("label", { class: `q-opt${cur === o.v ? " on" : ""}` }, input, h("i"), h("span", null, h("b", { text: o.t }), o.hint ? h("em", { text: o.hint }) : null));
  });
  group.append(...labels);
  group.addEventListener("change", () => {
    for (const l of labels) l.classList.toggle("on", l.querySelector("input").checked);
  });
  return h(
    "form",
    { class: "q", "data-id": q.id, onsubmit: (e) => e.preventDefault() },
    h("div", { class: "q-head" }, h("b", { class: "q-kind", text: q.kind === "next" ? "补一问" : q.name }), onAdjust ? h("button", { type: "button", class: "q-adjust", onclick: () => onAdjust(q) }, icon("edit", 13), "调整依据") : null),
    q.records?.length ? h("div", { class: "q-records" }, h("span", { class: "q-rec-k", text: "从你的记录看" }), ...q.records.map((r) => h("span", { class: "q-rec", text: r.text }))) : null,
    h("p", { class: "q-stem", text: q.stem }),
    group,
  );
}

// 示例的整套方案：内置的内容卡 + 本机拼的几张，不走接口
function demoPlan() {
  const data = deepClone(DEMO_PLAN);
  const content = (data.cards || []).map((c) => ({ ...c, hidden: false }));
  const seed = freshSeed();
  const plan = { ...data, cards: [], demo: true };
  plan.cards = assemble(content, seed);
  setState({ plan, exported: false, seed, entered: false });
  return plan;
}

export function mountQuestions() {
  const a = state.analysis;
  if (!a) return go("collect");
  if (!Array.isArray(state.questions)) state.questions = buildQuestions(a);
  const box = h("div", { class: "q-one", "aria-live": "polite" });
  const dots = h("ol", { class: "q-steps", "aria-label": "第几题" });
  const empty = h("div", { class: "q-empty", hidden: "" }, icon("check", 18), h("p", { text: "没有要问的。你的记录里，暂时找不出「回答不同、人格或推荐就不同」的地方，直接做贺卡就行。" }));
  // 贴底这个按钮随题走：不是最后一题就是「下一题」，最后一题才是「做成贺卡」
  const goBtn = button("下一题", { variant: "primary", size: "lg", icon: "spark", onClick: () => next() });
  const count = h("span", { class: "count" });
  const prevB = h("button", { class: "btn btn-ghost", type: "button", onclick: () => prev() }, icon("back", 16), h("span", { text: "上一步" }));
  const skipB = h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => skip() }, "跳过这题");
  const el = h(
    "div",
    { class: "page questions" },
    h(
      "main",
      { class: "narrow" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "问几句 · 一次一题"),
        h("h2", { class: "page-title", text: "有几处，只有你知道答案。" }),
        h("p", { class: "sub", text: "先给你看一两条记录，再问一句记录里看不出来的事。不想答可以跳过；之后随时能改，改了只在本机重算。" }),
      ),
      a.demo ? h("p", { class: "inline-note", role: "note" }, icon("image", 16), h("span", { text: "示例：问题和推荐都来自内置的示例记录。" })) : null,
      empty,
      dots,
      box,
      h("div", { class: "q-foot" }, skipB, h("p", { class: "fine", text: "工作需要、被动循环着播的记录，可以在上一步标掉，它们不会拿来说你的口味。" })),
    ),
    h("div", { class: "sticky-bar" }, prevB, count, goBtn),
  );
  const qs = () => state.questions;
  const curIndex = () => Math.max(0, Math.min(qs().length - 1, Math.round(Number(state.qAt) || 0)));
  function render(focus = false) {
    const list = qs();
    const cur = curIndex();
    box.replaceChildren(...(list.length ? [questionField(list[cur], { onAdjust: adjust })] : []));
    box.hidden = !list.length;
    empty.hidden = list.length > 0;
    skipB.hidden = !list.length;
    dots.hidden = !list.length;
    dots.replaceChildren(...list.map((q, i) => h("li", { class: i === cur ? "on" : state.answers[q.id] ? "done" : "" }, h("span", { text: q.kind === "next" ? "补" : String(i + 1) }))));
    count.textContent = list.length ? `${cur + 1} / ${list.length}` : "";
    goBtn.querySelector("span:last-child").textContent = !list.length || cur === list.length - 1 ? "做成贺卡" : "下一题";
    goBtn.disabled = state.busy;
    state.qAt = cur;
    if (focus) box.querySelector("input:checked, input")?.focus({ preventScroll: true });
  }
  const next = () => {
    const cur = curIndex();
    if (cur >= qs().length - 1) return submit();
    state.qAt = cur + 1;
    render(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const prev = () => {
    const cur = curIndex();
    if (cur <= 0) return go("highlights");
    state.qAt = cur - 1;
    render(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // 跳过：这道题不记答案，和「都不是」不是一回事
  function skip() {
    const q = qs()[curIndex()];
    if (!q) return next();
    const { [q.id]: _drop, ...rest } = state.answers;
    state.answers = rest;
    next();
  }
  // 调整依据：这道题用到的记录和作品，不想要的在这里去掉。按作品去，不动同一张截图里的别的作品；改完题和推荐重算，能撤销
  function adjust(q) {
    const hls = a.highlights || [];
    a.excluded = a.excluded || [];
    const before = { excluded: [...a.excluded], include: hls.map((x) => [x.id, x.include]) };
    const body = h("div", { class: "adj" });
    const draw = () => {
      const recs = (q.records || []).map((r) => r.ids.map((id) => hls.find((x) => x.id === id)).filter(Boolean)).flat();
      const toggle = (on, label, fn) => h("label", { class: "toggle" }, h("input", { type: "checkbox", checked: on ? "" : null, onchange: (e) => fn(e.target.checked) }), h("i"), h("span", { text: label }));
      body.replaceChildren(
        recs.length ? h("div", { class: "adj-sec" }, h("b", { text: "这道题用到的记录" }), ...recs.map((hl) => toggle(hl.include !== false, hl.title, (on) => (hl.include = on)))) : null,
        q.works?.length ? h("div", { class: "adj-sec" }, h("b", { text: "涉及的作品" }), ...q.works.map((w) => toggle(!a.excluded.some((t) => norm(t) === norm(w.title)), `还用《${w.title}》${w.creator ? ` · ${String(w.creator).split(/[·•]/).pop()}` : ""}`, (on) => (a.excluded = on ? a.excluded.filter((t) => norm(t) !== norm(w.title)) : [...a.excluded, w.title])))) : null,
        h("p", { class: "fine", text: "去掉一部作品，只影响它自己出的题和推荐；同一张截图里的其他内容照常用。改动会同步到人格卡、来年推荐和导出。" }),
      );
    };
    draw();
    let s;
    s = sheet({
      title: "调整依据",
      subtitle: "不想用的记录或作品，在这里去掉。",
      className: "sheet-answers",
      body,
      actions: [button("撤销改动", { onClick: () => { a.excluded = before.excluded; for (const [id, inc] of before.include) { const hl = hls.find((x) => x.id === id); if (hl) hl.include = inc; } draw(); } }), button("完成", { variant: "primary", onClick: () => { s.close(); rebuild(); } })],
    });
  }
  // 依据变了：题重新出，答案只留还在的题、还在的选项；已经做好的贺卡在本机重算，旧的导出作废
  function rebuild() {
    const prevAns = state.answers;
    state.questions = buildQuestions(a);
    const nextAns = {};
    for (const q of state.questions) {
      const v = prevAns[q.id];
      if (v === "none" || q.options.some((o) => o.v === v)) nextAns[q.id] = v;
    }
    state.answers = nextAns;
    setState({ exported: false });
    if (state.plan) applyLocal();
    render();
    toast("题和推荐都重新算了", { ms: 2800 });
  }
  async function submit() {
    setState({ busy: true });
    try {
      const plan = a.demo ? demoPlan() : await runDesign();
      setState({ busy: false });
      if (plan) go("viewer");
    } finally {
      setState({ busy: false });
    }
  }
  const onKey = (e) => {
    if (e.key === "Enter" && e.target.closest?.(".q-opt input")) {
      e.preventDefault();
      next();
    }
  };
  el.addEventListener("keydown", onKey);
  render();
  // 只在忙碌状态变化时重画（按钮要灰）：点选选项不重绘，焦点不会丢，选中样式靠样式表跟着 checked 走
  let wasBusy = state.busy;
  const unsub = subscribe(() => {
    if (state.busy === wasBusy) return;
    wasBusy = state.busy;
    goBtn.disabled = wasBusy;
  });
  return { el, cleanup: () => (unsub(), el.removeEventListener("keydown", onKey)) };
}

// 做完贺卡之后改答：面板里改完按「更新」，人格卡、签卡和画像在本机重算；取消就恢复成打开前的样子
export function openAnswerSheet({ onDone, focus = "" } = {}) {
  const qs = state.questions || [];
  const before = { ...state.answers };
  let saved = false;
  let s;
  const body = h("div", { class: "q-list in-sheet" }, ...qs.map((q) => questionField(q)));
  // 一次只展开一道：面板里和问答页一样，一道一道看
  const steps = h("ol", { class: "q-steps in-sheet" }, ...qs.map((q, i) => h("li", { class: i === 0 ? "on" : "" }, h("button", { type: "button", onclick: () => show(i) }, h("span", { text: q.kind === "next" ? "补" : String(i + 1) })))));
  const forms = [...body.children];
  const show = (i) => {
    forms.forEach((f, k) => (f.hidden = k !== i));
    [...steps.children].forEach((li, k) => li.classList.toggle("on", k === i));
  };
  show(Math.max(0, qs.findIndex((q) => q.id === focus)));
  const nav = h("div", { class: "sheet-pager" }, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => show(Math.max(0, forms.findIndex((f) => !f.hidden) - 1)) }, icon("back", 14), "上一题"), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => show(Math.min(qs.length - 1, forms.findIndex((f) => !f.hidden) + 1)) }, "下一题", icon("chev", 14)));
  s = sheet({
    title: "改一改我的回答",
    subtitle: qs.length ? "改了只在本机重算人格卡和来年推荐，别的不动。" : "",
    className: "sheet-answers",
    body: qs.length ? h("div", null, steps, body, nav) : h("p", { class: "sheet-text", text: "这次没有要问的：记录里找不出答案不同、人格或推荐就不同的地方。" }),
    actions: [button("取消", { onClick: () => s.close() }), button("更新贺卡", { variant: "primary", onClick: () => { saved = true; s.close(); applyLocal(); onDone?.(); } })],
    onClose: () => {
      if (!saved) setState({ answers: before });
    },
  });
}
