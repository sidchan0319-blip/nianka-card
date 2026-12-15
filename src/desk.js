// 首页：年末书桌。深胡桃木桌面，暖光照着错落叠放的纸页、照片、票据，夹子压住纸边。
// 右侧窄栏竖排三个入口。做完一次之后回到这里，桌面换成这个人确认过的素材缩略图，有证据的跨 App 记录之间用细红线连起来。
// 新年感只靠两样东西：年份，和寄给来年的落款。
import { state, setState, yearOf } from "./store.js";
import { actions, go } from "./router.js";
import { h } from "./util.js";
import { icon, sheet, button, lightbox, maskStyle } from "./ui.js";
import { findLinks } from "./qa.js";
import { loadProfiles, exportArchive, validateArchive, importProfile } from "./profile.js";
import { resumeView, restoreProgress, resetProgress } from "./flow.js";

const PHOTOS = ["p-erhai.jpg", "p-run.jpg", "p-tokyo.jpg"];
const clip = (style, n = "") => h("i", { class: `dk-clip${n}`, style, "aria-hidden": "true" });

// 还没做过的书桌：纸页、照片、票据都是摆设。摆件不能压到字，所以量过标题的位置，再定纸叠多大、票据放哪
function propsDefault(desk, title) {
  const year = String(yearOf());
  const paper = (n, style) => h("i", { class: `dk-paper p${n}`, style, "aria-hidden": "true" }, n === 1 ? h("b", { class: "dk-hand", text: year }) : null);
  const photo = (n, style, file) => h("i", { class: `dk-photo ph${n}`, style, "aria-hidden": "true" }, h("img", { src: `assets/sample/${file}`, alt: "", loading: "lazy", draggable: "false" }));
  const ticket = (n, style, text) => h("i", { class: `dk-ticket t${n}`, style, "aria-hidden": "true" }, h("b", { text }), h("span", { text: `NO. ${year}-12` }));
  // 纸叠两页，各有一条不能越过的线：后面那张伸到标题上沿往上一点，前面那张要整个在「寄给」那行之上
  const papers = [
    [paper(2, { "--x": "22%", "--y": "4%", "--w": "25%", "--r": "4.5deg", "--z": "1" }), 0.25, ".dk-h1", 24],
    [paper(1, { "--x": "12%", "--y": "3.5%", "--w": "24%", "--r": "-7deg", "--z": "2" }), 0.24, ".dk-kicker", 14],
  ];
  const ticket1 = ticket(1, { "--x": "54%", "--y": "67%", "--w": "29%", "--r": "2deg", "--z": "2" }, "年度听众");
  desk.append(
    h("div", { class: "dk-light", "aria-hidden": "true" }),
    papers[0][0],
    papers[1][0],
    clip({ "--x": "15.5%", "--y": "2%", "--z": "3", "--r": "-7deg" }, " c1"),
    photo(1, { "--x": "62%", "--y": "7%", "--w": "23%", "--r": "6deg", "--z": "2" }, PHOTOS[0]),
    photo(2, { "--x": "55%", "--y": "37%", "--w": "25%", "--r": "-4deg", "--z": "3" }, PHOTOS[1]),
    clip({ "--x": "64%", "--y": "33%", "--z": "4", "--r": "-4deg" }, " c2"),
    ticket1,
    ticket(2, { "--x": "72%", "--y": "76%", "--w": "25%", "--r": "-6deg", "--z": "3" }, "年度玩家"),
  );
  const kicker = title.querySelector(".dk-kicker");
  const ink = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }; // 只量字，不量整行
  const pad = (b, m) => ({ left: b.left - m, right: b.right + m, top: b.top - m, bottom: b.bottom + m });
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const fit = () => {
    const d = desk.getBoundingClientRect();
    if (!d.width || !d.height) return;
    // 手机桌面小：后面那张纸和第二张票据不摆（样式里定的），剩下的一张票据挪到标题右边
    const narrow = matchMedia("(max-width: 760px)").matches;
    for (const [k, v] of Object.entries(narrow ? { "--x": "60%", "--y": "59%", "--w": "34%" } : { "--x": "54%", "--y": "67%", "--w": "29%" })) ticket1.style.setProperty(k, v);
    const line = pad(ink(kicker), 8);
    for (const [el, w, sel, margin] of papers) {
      const until = title.querySelector(sel).getBoundingClientRect().top - margin;
      for (let px = d.width * w; ; px -= 6) {
        el.style.setProperty("--w", `${px.toFixed(1)}px`);
        const r = el.getBoundingClientRect();
        if (px <= 90 || (r.bottom <= until && !hit(r, line))) break;
      }
    }
  };
  const ro = new ResizeObserver(fit);
  ro.observe(desk);
  ro.observe(title);
  return () => ro.disconnect();
}

// 做完一次的书桌：只摆这个人确认过的素材；红线只连有证据的跨 App 记录
function propsMine(desk) {
  const a = state.analysis;
  const hls = (a?.highlights || []).filter((x) => x && x.include !== false);
  const links = findLinks(a || {});
  const linked = new Set(hls.filter((x) => links.some((l) => l.evidence.includes(x.id))).flatMap((x) => x.sourceImages || []).map(Number));
  // 有联系的素材排在前面：手机上只摆得下八张，这样红线也在
  const idx = [...new Set(hls.flatMap((x) => x.sourceImages || []).map(Number))].filter((i) => state.images[i]).sort((x, y) => Number(linked.has(y)) - Number(linked.has(x)));
  const pins = idx.map((i, k) => {
    const im = state.images[i];
    const pin = h("button", { type: "button", class: "dk-pin", "data-idx": String(i), style: { "--k": String(k), "--n": String(idx.length) }, "aria-label": `看 ${im.name}`, onclick: () => lightbox(im, { caption: im.name }) }, h("span", { class: "dk-imw" }, h("img", { src: im.preview, alt: im.name, draggable: "false" }), (im.mask || []).map((r) => h("i", { class: "thumb-mask", style: maskStyle(r) }))), clip({}));
    return pin;
  });
  const lines = h("svg:svg", { class: "dk-lines", "aria-hidden": "false" });
  // 缩略图摆在书桌上方的一块区域里（左下角留给标题），几列按张数定；手机桌面小，最多摆八张
  const shown = matchMedia("(max-width: 760px)").matches ? Math.min(8, idx.length) : idx.length;
  const cols = shown <= 3 ? shown : shown <= 8 ? 4 : shown <= 12 ? 5 : 6;
  const box = h("div", { class: "dk-pins" });
  desk.style.setProperty("--cols", String(cols));
  box.append(...pins.slice(0, shown), lines);
  desk.replaceChildren(h("div", { class: "dk-light", "aria-hidden": "true" }), box);
  const rows = Math.max(1, Math.ceil(shown / cols));
  // 每张多大：横向排得下，纵向也排得下，取小的那个
  const fit = () => {
    const r = box.getBoundingClientRect();
    const pw = Math.max(48, Math.min((r.width - (cols - 1) * 16) / cols, ((r.height - (rows - 1) * 14) / rows) * (4 / 3)));
    box.style.setProperty("--pw", `${pw.toFixed(1)}px`);
  };
  const draw = () => {
    fit();
    const r = box.getBoundingClientRect();
    const at = {};
    for (const p of pins) if (p.isConnected) at[p.dataset.idx] = p.getBoundingClientRect();
    const seg = (x1, y1, x2, y2, attrs) => h("svg:line", { x1: (x1 - r.left).toFixed(1), y1: (y1 - r.top).toFixed(1), x2: (x2 - r.left).toFixed(1), y2: (y2 - r.top).toFixed(1), ...attrs });
    const nodes = [];
    for (const l of links) {
      // 这条联系用到的素材，两两连线
      const src = [...new Set(hls.filter((x) => l.evidence.includes(x.id)).flatMap((x) => x.sourceImages || []).map(Number))].filter((i) => at[i]);
      for (let i = 0; i < src.length; i++)
        for (let j = i + 1; j < src.length; j++) {
          const p = at[src[i]], q = at[src[j]];
          const x1 = p.left + p.width / 2, y1 = p.top + p.height / 2, x2 = q.left + q.width / 2, y2 = q.top + q.height / 2;
          const hit = seg(x1, y1, x2, y2, { class: "dk-hit", "data-link": l.id, tabindex: "0", role: "button", "aria-label": `看这条联系：${l.label}` });
          hit.addEventListener("click", () => showLink(l));
          hit.addEventListener("keydown", (e) => e.key === "Enter" && showLink(l));
          nodes.push(seg(x1, y1, x2, y2, { class: "dk-line" }), hit);
        }
    }
    lines.replaceChildren(...nodes);
    lines.style.width = `${r.width}px`;
    lines.style.height = `${r.height}px`;
  };
  const showLink = (l) => {
    const rows = hls.filter((x) => l.evidence.includes(x.id));
    let s;
    s = sheet({
      title: "这两条记录对得上",
      subtitle: "同一个作品或同一个人，出现在两家不同的记录里。",
      className: "sheet-source",
      body: h("div", { class: "ev-body" }, h("p", { class: "ev-answer" }, l.kind === "creator" ? "同一个人：" : "同一个作品：", h("b", { text: l.who && l.who !== l.label ? `${l.label} · ${short(l.who)}` : l.label })), h("p", { class: "fine", text: `出现在：${l.platforms.join("、")}` }), ...rows.map((hl) => h("div", { class: "ev-hl" }, h("b", { text: hl.title }), hl.keyInfo ? h("p", { class: "fine", text: hl.keyInfo }) : null))),
      actions: [button("知道了", { variant: "primary", onClick: () => s.close() })],
    });
  };
  requestAnimationFrame(draw);
  window.addEventListener("resize", draw);
  return () => window.removeEventListener("resize", draw);
}
const short = (c) => String(c || "").split(/[·•]/).filter(Boolean).pop() || "";

// 历年档案：每一年存了什么、和上一年比键帽换没换；能导出带版本号的档案文件，也能导回（校验过了、同年覆盖要本人点头）
function archives() {
  const years = loadProfiles().years;
  const list = Object.keys(years).map(Number).sort((a, b) => b - a);
  const rows = h("ul", { class: "dk-years" });
  const status = h("p", { class: "fine", role: "status" });
  const file = h("input", { type: "file", accept: "application/json,.json", hidden: "", onchange: async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    let raw;
    try {
      raw = JSON.parse(await f.text());
    } catch {
      status.textContent = "这个文件读不出来，不是一份档案。";
      return;
    }
    const v = validateArchive(raw);
    if (!v.ok) return (status.textContent = `没有导入：${v.why}。`);
    if (v.overwrite && !(await ask({ title: `${v.profile.year} 年已经有档案`, body: "导入会覆盖这一年的档案（人格、偏好和来年推荐都会换成文件里的）。别的年份不受影响。", ok: "覆盖这一年" }))) return (status.textContent = "没有导入，原来的档案还在。");
    if (!importProfile(v.profile)) return (status.textContent = "浏览器没有让保存，档案没有写进去。");
    status.textContent = `${v.profile.year} 年的档案已经导入。`;
    s.close();
    go("home", { keepScroll: true });
  } });
  let s;
  const draw = () => {
    rows.replaceChildren(
      ...list.map((y, i) => {
        const p = years[y], before = list[i + 1] ? years[list[i + 1]] : null;
        const key = p?.persona?.title ? `${p.persona.title} · ${keyName(p.persona.code)}` : "";
        // 键帽的对照只看两年都有、且口径一致
        const cmp = key && before?.persona?.title ? (before.metrics && before.metrics !== p.metrics ? "" : before.persona.code === p.persona.code ? `和 ${before.year} 年一样` : `${before.year} 年是 ${before.persona.title}`) : "";
        return h(
          "li", null,
          h("b", { text: `${y} 年` }),
          h("span", { text: p?.oneLine || "" }),
          key ? h("span", { class: "dk-key", text: `${key}${p.persona.tentative ? "（暂定）" : ""}${cmp ? `，${cmp}` : ""}` }) : null,
          h("small", { text: `${(p?.prefs || []).length} 条偏好 · ${(p?.dimensions || []).length} 个倾向${(p?.fortune || []).length ? ` · 来年推荐 ${(p?.fortune || []).length} 项` : ""}` }),
          h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: () => downloadArchive(y) }, icon("download", 14), h("span", { text: "导出这一年的档案" })),
        );
      }),
    );
  };
  const downloadArchive = (y) => {
    const text = exportArchive(y);
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = h("a", { href: url, download: `${y}年度档案.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  draw();
  s = sheet({
    title: "历年档案",
    subtitle: "档案只存在这台设备的浏览器里。换设备时用「导出档案」，不要靠分享图。",
    className: "sheet-archive",
    body: h("div", null, list.length ? rows : h("p", { class: "sheet-text", text: "还没有档案。做完一次贺卡，这一年的键帽人格、偏好和来年推荐就会存进来；明年再来，可以和今年对照。" }),
      h("div", { class: "dk-arch-foot" }, h("button", { type: "button", class: "btn btn-ghost", onclick: () => file.click() }, icon("up", 16), h("span", { text: "导入档案文件" })), file, status),
      h("p", { class: "fine", text: "档案文件带版本号，导入前会校验；同一年的档案只在口径一致时互相比较。" })),
    actions: [button("知道了", { onClick: () => s.close() })],
  });
}
const keyName = (code) => String(code || "").split("+").join(" + ");
function ask({ title, body, ok }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => (settled || (settled = true, resolve(v)));
    // 两层面板叠着：这一层关了，底下那层还在
    const m = sheet({ title, body: h("p", { class: "sheet-text", text: body }), actions: [button("先不了", { onClick: () => (done(false), m.close()) }), button(ok, { variant: "primary", onClick: () => (done(true), m.close()) })], onClose: () => done(false) });
  });
}

export function mountDesk() {
  const desk = h("section", { class: `desk${state.analysis ? " mine" : ""}`, "aria-label": "年末书桌" });
  const title = h(
    "div",
    { class: "dk-title" },
    h("p", { class: "dk-kicker" }, "寄给", h("span", { class: "dk-hand", text: `${yearOf() + 1}` }), "的自己"),
    h("h1", { class: "dk-h1" }, "给自己的", h("br"), "年度贺卡"),
    h("p", { class: "dk-lede", text: "每个 App 都只记得你的一部分。把这一年的截图和照片丢进来，拼成一个完整的你，做成一套寄给自己的贺卡。" }),
  );
  const cleanupDesk = state.analysis ? propsMine(desk) : propsDefault(desk, title);

  const mine = Boolean(state.analysis?.demo);
  const mode = state.status?.ai;
  const demo = mode !== "ok" && mode !== "none";
  const note =
    mine
      ? h("p", { class: "fine mode-note is-demo", role: "note" }, icon("image", 15), state.stash ? "桌面上是一套虚构的示例。你自己的进度收着，点「回到我的记录」就能接着做。" : "桌面上是一套示例素材，人物和数字都是虚构的。")
      : state.analysis
        ? h("p", { class: "fine", text: "桌面上是你确认过的素材。点一条红线，能看它是怎么对上的。" })
        : mode === "ok"
          ? h("p", { class: "fine", text: "截图、照片都可以，混着放就行。拖进来，或直接粘贴。" })
          : mode === "none"
            ? h("p", { class: "fine mode-note", role: "note" }, icon("warn", 15), "暂时连不上服务器，稍后刷新再试。")
            : mode === "down"
              ? h("p", { class: "fine mode-note is-demo", role: "note" }, icon("warn", 15), "AI 的额度暂时用完了，稍后会自动恢复。先用内置示例走一遍完整流程。")
              : h("p", { class: "fine mode-note is-demo", role: "note" }, icon("image", 15), "当前是演示模式：先用内置示例走一遍完整流程。接上智谱 GLM 接口后，就能识别你自己的截图和照片。");

  // 回首页时进度留着：有进度就先给「继续」，清空另行确认。看示例前收起的进度也能回到这里
  const stash = Boolean(state.stash);
  const progress = Boolean(state.images.length || state.analysis || state.plan);
  const items = [
    ...(stash ? [["回到我的记录", () => { restoreProgress(); go(resumeView(), { keepScroll: true }); }, true]] : []),
    ...(progress ? [["继续做我的贺卡", () => go(resumeView(), { keepScroll: true }), !stash]] : []),
    ["上传我的记录", () => actions.pick?.(), !(demo || progress)],
    ["看示例", () => actions.sample?.(), demo && !progress && !stash],
    ["历年档案", archives, false],
  ];
  const onClear = async () => {
    if (await ask({ title: "清空这次的进度？", body: "图片、识别结果、贺卡和收起的进度都会清掉，历年档案不受影响。", ok: "清空" })) {
      resetProgress();
      go("home", { keepScroll: true });
    }
  };
  const clear = progress || stash ? h("button", { type: "button", class: "dk-clear", onclick: onClear }, "清空进度") : null;
  // 右侧窄栏：竖排。悬停或聚焦时一条细红线划过，文字点亮
  const menu = h("nav", { class: "desk-menu", "aria-label": "开始" }, ...items.map(([t, fn, primary]) => h("button", { type: "button", class: `dk-link${primary ? " primary" : ""}`, onclick: fn }, h("i", { class: "dk-rule", "aria-hidden": "true" }), h("span", { text: t }))), clear ? h("button", { type: "button", class: "dk-link dk-clear", onclick: onClear }, h("i", { class: "dk-rule", "aria-hidden": "true" }), h("span", { text: "清空进度" })) : null);
  // 手机上竖排菜单藏起来，改成桌面下面的按钮
  const actions2 = h("div", { class: "desk-actions" }, ...items.map(([t, fn, primary]) => h("button", { type: "button", class: `btn ${primary ? "btn-primary" : "btn-ghost"}`, onclick: fn }, h("span", { text: t }))), clear);
  // 手机：桌面在上，操作区在下（窄屏时竖排菜单藏起来，改用下面的按钮）
  const el = h(
    "div",
    { class: "page home desk-page" },
    h("main", { class: "desk-wrap" }, h("div", { class: "desk-stage" }, desk, title), menu, actions2, note),
    h(
      "section",
      { class: "how" },
      ...[
        ["01", "上传这一年的截图和照片", "不用分类，混着放就行"],
        ["02", "先确认，再答几句", "答案不同，来年的推荐就不同"],
        ["03", "一套能翻、能存的贺卡", "每一张都能单独发出去"],
      ].map(([n, t, d]) => h("div", { class: "how-item" }, h("span", { class: "how-n", text: n }), h("b", { text: t }), h("span", { text: d }))),
    ),
    h("section", { class: "promise" }, h("p", { text: "图片只用于这一次识别，服务器不保存。手机号、证件号、订单号会自动打码。你的贺卡默认不公开。" })),
    h("footer", { class: "site-foot" }, h("span", { text: `由${state.status?.credit?.short || "智谱 GLM"}驱动` }), h("span", { class: "sep", text: "·" }), h("span", { text: "用 ZCode 制作" })),
  );
  return { el, cleanup: () => cleanupDesk?.() };
}
