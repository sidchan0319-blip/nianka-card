// 流程页：素材整理 -> 分析进度 -> 确认亮点。真实的识别与设计请求也从这里发起。
import { state, setState, subscribe } from "./store.js";
import { go, show, actions } from "./router.js";
import { h, sleep } from "./util.js";
import { button, icon, toast, sheet, lightbox, maskStyle } from "./ui.js";
import { addFiles, loadSample, removeImage, ImageError } from "./upload.js";
import { analyze, design, ApiError } from "./api.js";
import { SAMPLE_IMAGES, SAMPLE_NOTE } from "../shared/demo-data.js";
import { buildFortune, freshSeed } from "./fortune.js";
import { writeProfile } from "./profile.js";

const demo = () => state.status?.ai !== "ok";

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
export async function startSample() {
  if (state.busy) return;
  if (state.images.some((i) => !i.sample) && !(await confirmSheet({ title: "换成示例素材？", body: "你现在上传的图片会被示例替换掉。", ok: "换成示例" }))) return;
  setState({ busy: true, images: [], analysis: null, plan: null, note: SAMPLE_NOTE, exported: false });
  try {
    await loadSample(SAMPLE_IMAGES);
  } catch (e) {
    setState({ busy: false });
    return toast("示例素材没有加载出来，刷新页面再试一次", { type: "error" });
  }
  // 看示例 = 直接走完整条流程，进度照常显示，并标明是演示模式
  try {
    const data = await runAnalyze();
    if (!data) return;
    const plan = await runDesign();
    if (plan) go("viewer");
  } catch (e) {
    console.error(e);
    toast("示例没有走完，刷新页面再试一次", { type: "error" });
  } finally {
    setState({ busy: false });
  }
}

// ---------- 第一步：素材 ----------
export function mountCollect(opts = {}) {
  const isSample = state.images.length > 0 && state.images.every((i) => i.sample);
  const list = h("ul", { class: "thumbs", role: "list" });
  const count = h("span", { class: "count" });
  const goBtn = button("交给 AI 整理", { variant: "primary", size: "lg", icon: "spark", onClick: submit });
  const note = h("textarea", { class: "note-input", rows: "3", maxlength: "300", placeholder: "比如：10 月在青岛跑了人生第一个半马。相册里那张湖是 4 月在大理拍的。", oninput: (e) => (state.note = e.target.value) });
  note.value = state.note;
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
      h(
        "ul",
        { class: "tips" },
        h("li", { text: "手机号、证件号、订单号会被自动打码。拿不准的，上传前先遮一下。" }),
        h("li", { text: "图片只用于这一次识别，服务器不保存。" }),
      ),
    ),
    h(
      "div",
      { class: "sticky-bar" },
      h("button", { class: "btn btn-ghost", type: "button", onclick: clearAll }, h("span", { text: state.images.length ? "清空" : "返回" })),
      count,
      goBtn,
    ),
  );

  function renderList() {
    list.replaceChildren(
      ...state.images.map((im, i) =>
        h(
          "li",
          { class: "thumb" },
          h("img", { src: im.preview, alt: im.name, onclick: () => lightbox(im, { caption: im.name }) }),
          (im.mask || []).map((r) => h("span", { class: "thumb-mask", title: `已遮挡：${r.type}` , style: maskStyle(r) })),
          im.dupOf != null ? h("span", { class: "thumb-tag", text: "重复" }) : null,
          h("span", { class: "thumb-no", text: String(i + 1).padStart(2, "0") }),
          h("button", { class: "thumb-x", type: "button", "aria-label": `移除第 ${i + 1} 张`, onclick: () => removeImage(im.id) }, icon("close", 14)),
        ),
      ),
    );
    const n = state.images.length;
    count.textContent = n ? `${n} 张素材` : "还没有图片";
    goBtn.disabled = n === 0 || state.busy;
    goBtn.querySelector("span:last-child").textContent = n && state.images.every((x) => x.sample) && demo() ? "看这套示例贺卡" : "交给 AI 整理";
    el.querySelector(".dropzone").classList.toggle("compact", n > 0);
    el.querySelector(".sticky-bar .btn-ghost span:last-child").textContent = n ? "清空" : "返回";
  }
  async function clearAll() {
    if (!state.images.length) return go("home");
    if (await confirmSheet({ title: "清空这些素材？", body: "图片只存在当前页面里，清空后需要重新上传。", ok: "清空" })) {
      setState({ images: [], analysis: null, plan: null });
      renderList();
    }
  }
  async function submit() {
    if (!state.images.length) return toast("先加几张图片，截图或照片都可以");
    setState({ busy: true });
    try {
      const data = await runAnalyze();
      // 先解除忙碌再跳页：亮点页的「做成贺卡」按这个状态决定能不能点
      setState({ busy: false });
      if (data) go("highlights");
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
function progressView({ title, steps, demoNote = "" }) {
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

// 发起识别，返回整理好的亮点；中途出错会停在进度页并给出出口
export async function runAnalyze() {
  const view = progressView({ title: "正在读你的 2026", steps: [["上传素材"], ["逐张识别"], ["整理成亮点"]], demoNote: "演示模式：接下来看到的是内置示例的结果，不是对你图片的实时分析。你的图片不会被分析，也不会被保存。" });
  show(view, "analyze", { keepScroll: true });
  view.set(0, "doing");
  let ctrl = new AbortController();
  const onRetry = () => ctrl.abort();
  window.addEventListener("flow:retry", onRetry);
  try {
    const data = await analyze({
      signal: ctrl.signal,
      onEvent: (ev) => {
        if (ev.stage === "upload") {
          view.say("正在上传……");
          view.set(0, "doing", `${ev.total} 张`);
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
    const dup = (data.items || []).map((it, i) => (it.duplicateOf != null && Number.isInteger(it.duplicateOf) ? [i, it.duplicateOf] : null)).filter(Boolean);
    if (dup.length) setState((s) => ({ images: s.images.map((im, i) => { const d = dup.find(([a]) => a === i); return d ? { ...im, dupOf: d[1] } : im; }) }));
    setState({ analysis: { ...data, demo: Boolean(data.demo) } });
    return data;
  } catch (e) {
    if (e.name === "AbortError") return null;
    view.fail(e);
    return null;
  } finally {
    window.removeEventListener("flow:retry", onRetry);
  }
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
    for (const c of data.cards || []) c.hidden = false;
    // 每次生成抽一个种子：入场动效、装饰、签卡的仪式和互动项都从它来，浏览这一套时不变。
    // 设计结果有几张就是几张，末尾固定再追加一张签卡（不假设有身份卡，也不改章节和顺序）
    const seed = freshSeed();
    const cards = [...(data.cards || [])];
    const plan = { ...data, cards, demo: Boolean(data.demo) };
    cards.push(buildFortune(seed, plan));
    setState({ plan, exported: false, seed });
    writeProfile(); // 画像跟着每次生成写进本机，逐年累积
    await sleep(350);
    return plan;
  } catch (e) {
    view.fail(e);
    return null;
  }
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
  return h("ul", { class: "warnings" }, ...lis, more);
}

export function mountHighlights() {
  const a = state.analysis;
  if (!a) return mountCollect();
  const list = h("ol", { class: "hl-list" });
  const goBtn = button("做成贺卡", { variant: "primary", size: "lg", icon: "spark", onClick: submit });
  const count = h("span", { class: "count" });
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
        h("h2", { class: "page-title", text: "先确认，这是不是你的 2026。" }),
        h("p", { class: "sub", text: "AI 把你的素材整理成了下面这些。说错了可以改，不想放上去的取消勾选。" }),
      ),
      a.demo ? h("p", { class: "inline-note", role: "note" }, icon("image", 16), h("span", { text: "演示模式：下面的亮点来自内置示例，不是对你图片的实时分析。" })) : null,
      makeWarnings(a.warnings || []),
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
    h("div", { class: "sticky-bar" }, h("button", { class: "btn btn-ghost", type: "button", onclick: () => go("collect") }, icon("back", 16), h("span", { text: "返回素材" })), count, goBtn),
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
              h("span", { class: "cat", text: hl.category || "其他" }),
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
  async function submit() {
    const n = a.highlights.filter((x) => x.include !== false).length;
    if (!n) return;
    setState({ busy: true });
    try {
      const plan = await runDesign();
      setState({ busy: false });
      if (plan) go("viewer");
    } finally {
      setState({ busy: false });
    }
  }
  renderList();
  // 忙碌状态变化时刷新按钮：跳到这一页时分析可能刚结束，不能让按钮一直灰着
  const unsub = subscribe(() => update());
  return { el, cleanup: unsub };
}
