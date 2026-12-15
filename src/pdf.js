// 年度画像 PDF：不引任何库。每一页先用贺卡的排版画成 JPEG，再手写一个最小的 PDF 1.4 把图嵌进去。
// 中文都在图里，PDF 自己的文本层只有 ASCII。
import { state } from "./store.js";
import { h } from "./util.js";
import { applyPalette, fitCard, postmarkSvg, CARD_W, CARD_H } from "./cards.js";
import { elementCanvas, download } from "./export.js";
import { toast } from "./ui.js";
import { credit } from "./api.js";
import { seeded } from "./motion.js";
import { YEAR, buildProfile, writeProfile, loadProfiles, previousProfile, selectedCount } from "./profile.js";
const year = () => Number(state.year) || YEAR; // 示例是 2026；真实总结的年份由本人选

const SCALE = 3; // 3 倍：3:4 的页面是 1440×1920
const PALETTE = { paper: "#F3EEE4", ink: "#1B1A18", accent: "#D8402C" };
const KIND = { app_report: "年度报告", bill: "账单", order: "订单", chat: "聊天记录", photo: "照片", note: "文字", other: "其他" };

const r916 = () => (state.ratio === "9:16" ? " r916" : "");
const foot = (text, n, total) => h("footer", { class: "cf" }, h("span", { class: "src micro", text }), h("span", { class: "pg micro", text: `${n} / ${total}` }));
// 每一页都是一张 480 宽的贺卡：沿用信封、邮票、邮戳和底纹，挂在屏幕外画成图
const page = (cls, label, ...kids) => {
  const el = h("section", { class: `card is-static pf ${cls}${r916()}`, "aria-label": label });
  applyPalette(el, PALETTE);
  el.append(h("div", { class: "cin" }, ...kids));
  return el;
};

// ---------- 各页 ----------
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function cover(pf, total, prev) {
  const pm = postmarkSvg();
  pm.setAttribute("class", "postmark");
  return page("l-cover pf-cover", "年度画像",
    h("div", { class: "airmail" }),
    h("div", { class: "cov-in" },
      h("header", { class: "cov-top" },
        h("div", { class: "addr" }, h("span", { class: "micro", text: "TO" }), h("b", { text: `${year() + 1} 的我` })),
        h("div", { class: "addr" }, h("span", { class: "micro", text: "FROM" }), h("b", { text: "这一年的记录" })),
        h("div", { class: "stamp" }, h("span", { class: "y", text: String(year()) }), h("span", { class: "s", text: "年度画像" })),
        pm),
      h("div", { class: "cov-mid" },
        h("p", { class: "eyebrow", text: "跨 App 年度画像" }),
        // 大字是记录最多的几个类目（从画像的类目维度里来），一句话说明放在下面
        h("h1", { class: "theme", "data-maxl": "2" }, (pf.dimensions || []).filter((d) => d.key.startsWith("c:")).map((d) => d.label).slice(0, 3).join("、") || String(year())),
        h("p", { class: "pf-one" }, pf.oneLine),
        h("p", { class: "micro pf-first", text: prev ? `和 ${prev.year} 年的那一份放在一起看。` : "这是你的第一份画像。" })),
      h("footer", { class: "cov-foot" },
        h("div", { class: "pf-kw" }, (pf.keywords || []).map((k) => h("span", { text: k }))),
        h("span", { class: "micro pg", text: `1 / ${total}` }))));
}

// 雷达图：维度是几条轴就从中心引几条，没有固定的形状
function radar(list) {
  const W = 400, H = 262, cx = W / 2, cy = H / 2, R = 94, n = Math.max(1, list.length);
  const at = (i, k) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k];
  };
  const pts = (k) => list.map((_, i) => at(i, k).map((v) => v.toFixed(1)).join(",")).join(" ");
  return h(
    "svg:svg",
    { viewBox: `0 0 ${W} ${H}`, fill: "none", "aria-hidden": "true" },
    [0.25, 0.5, 0.75, 1].map((k) => h("svg:polygon", { points: pts(k), stroke: "var(--ink-14)", "stroke-width": 1 })),
    h("svg:polygon", { points: list.map((d, i) => at(i, d.value / 100).map((v) => v.toFixed(1)).join(",")).join(" "), fill: "var(--accent)", "fill-opacity": 0.2, stroke: "var(--accent)", "stroke-width": 2.4, "stroke-linejoin": "round" }),
    list.flatMap((d, i) => {
      const [x, y] = at(i, 1), [lx, ly] = at(i, 1.34), [px, py] = at(i, d.value / 100);
      return [
        h("svg:line", { x1: cx, y1: cy, x2: x, y2: y, stroke: "var(--ink-14)" }),
        h("svg:circle", { cx: px, cy: py, r: 3.6, fill: "var(--accent)" }),
        h("svg:text", { x: lx, y: ly + 1, "text-anchor": "middle" }, d.label),
        h("svg:text", { class: "v", x: lx, y: ly + 14, "text-anchor": "middle" }, String(d.value)),
      ];
    }),
  );
}

const bars = (list) =>
  h("div", { class: "pf-bars" }, list.map((d) =>
    h("div", { class: "pf-bar" }, h("b", { text: d.label }), h("div", { class: "tr" }, h("i", { class: "fl", style: { "--w": `${d.value}%` } })), h("span", { class: "n", text: String(d.value) }), h("span", { class: "pf-note", text: d.note }))));

function dims(pf, n, total, seed) {
  const list = pf.dimensions || [];
  const asRadar = Math.floor(seeded(seed ^ 0x1f83)() * 2) === 0;
  return page("pf-dims", "画像倾向",
    h("div", { class: "motif motif-dots" }),
    h("p", { class: "eyebrow", text: "画像倾向 · 0 到 100" }),
    h("h2", { class: "h-display", "data-maxl": "2" }, "这一年的倾向。"),
    h("div", { class: "pf-plot" }, asRadar ? radar(list) : bars(list)),
    asRadar ? h("ul", { class: "pf-legend" }, list.map((d) => h("li", { class: "pf-lg" }, h("b", { text: d.label }), h("i", { text: d.note })))) : null,
    foot(`基于你选中的 ${selectedCount()} 条年度亮点归纳，非平台原始数据`, n, total));
}

// 这一年反复喜欢什么：内容层读出来的判断，一条一行，后面写它是从哪几条亮点读出来的
function likes(pf, n, total) {
  const title = (id) => (state.analysis?.highlights || []).find((x) => x?.id === id)?.title || "";
  return page("pf-likes", "这一年你反复喜欢什么",
    h("div", { class: "motif motif-grid" }),
    h("p", { class: "eyebrow", text: "从今年的内容里读出来的" }),
    h("h2", { class: "h-display", "data-maxl": "2" }, "这一年你反复喜欢什么"),
    h("ol", { class: "pf-traits" }, (pf.traits || []).slice(0, 5).map((t) =>
      h("li", { class: "pf-trait" },
        h("b", { text: t.label }),
        h("p", { text: t.statement }),
        h("span", { text: `来自：${[...new Set(t.evidence.map(title).filter(Boolean))].slice(0, 2).join("、") || "你选中的亮点"}` })))),
    foot(`每一条都能在选中的 ${selectedCount()} 条亮点里找到出处`, n, total));
}

function growth(pf, prev, n, total) {
  const rows = pf.growth || [];
  const up = rows.filter((g) => g.delta > 0).length, down = rows.filter((g) => g.delta < 0).length;
  return page("pf-growth", "和去年比",
    h("div", { class: "motif motif-rules" }),
    h("p", { class: "eyebrow", text: `和 ${prev.year} 年比` }),
    h("h2", { class: "h-display", "data-maxl": "2" }, "哪里多了，哪里少了。"),
    h("p", { class: "pf-sum" }, rows.length ? `${up} 项上升，${down} 项下降。` : "两年的维度对不上。"),
    h("ul", { class: "pf-rows" }, rows.map((g) => {
      const d = pf.dimensions.find((x) => x.key === g.key), o = (prev.dimensions || []).find((x) => x.key === g.key);
      const tag = g.delta == null ? ["new", "新"] : g.delta > 0 ? ["", `+${g.delta}`] : g.delta < 0 ? ["down", String(g.delta)] : ["flat", "持平"];
      return h("li", { class: "pf-row" }, h("b", { text: d?.label || g.key }), h("span", { class: "was" }, o ? String(o.value) : "—"), h("span", { class: "ar", text: "→" }), h("span", { class: "now", text: d ? String(d.value) : "" }), h("span", { class: `dt ${tag[0]}` }, tag[1]));
    })),
    foot("两年的画像各自按当年的数据归纳，只看方向", n, total));
}

// 数据来源：这次用到的素材按出处归一下
function sources() {
  const map = new Map();
  for (const it of (state.analysis?.items || []).filter(Boolean)) {
    const name = it.type === "photo" ? "相册里的照片" : String(it.platform || "").trim() || String(it.category || "").trim() || "没写来源的截图";
    const hit = map.get(name) || { name, kind: KIND[it.type] || "其他", n: 0 };
    hit.n++;
    map.set(name, hit);
  }
  const list = [...map.values()].sort((a, b) => b.n - a.n);
  const rest = list.slice(4);
  return rest.length ? [...list.slice(0, 4), { name: "其他来源", kind: rest.map((s) => s.name).join("、"), n: rest.reduce((s, x) => s + x.n, 0) }] : list;
}

function end(pf, prev, n, total) {
  const notes = [
    `画像倾向度基于你选中的 ${selectedCount()} 条年度亮点归纳，非平台原始数据。`,
    "只用你勾选的亮点，没勾选的内容不进画像。",
    "图片只用于当次识别，服务器不保存。画像只存在这台设备的浏览器里，换设备或清空缓存就没了。",
    state.plan?.demo ? "演示模式：这份画像来自内置示例。" : credit().work || "由智谱 GLM 归纳，用 ZCode 制作。",
  ];
  return page("pf-end", "数据来源与说明",
    h("div", { class: "motif motif-grid" }),
    h("p", { class: "eyebrow", text: "数据来源与说明" }),
    h("h2", { class: "h-display", "data-maxl": "2" }, "这份画像从哪来。"),
    h("ul", { class: "pf-src" }, sources().map((s) => h("li", null, h("b", { text: s.name }), h("span", { text: `${s.n} 张 · ${s.kind}` })))),
    h("ul", { class: "pf-notes" }, notes.map((t) => h("li", { text: t }))),
    foot(`生成于 ${localDay()}`, n, total));
}

// ---------- 生成 ----------
export async function profilePdf() {
  let pf = null;
  try {
    pf = state.analysis ? (state.plan?.demo || state.analysis.demo ? buildProfile() : writeProfile()) : loadProfiles().years[year()];
  } catch {}
  if (!pf?.dimensions?.length && state.analysis) pf = buildProfile();
  if (!pf?.dimensions?.length) throw new Error("画像还没有生成，先做一次贺卡");
  const prev = previousProfile(year());
  // 有内容层的判断时，在维度页后面多一页；旧版画像没有这一页
  const pages = [cover(pf, 0, prev), dims(pf, 1, 0, pf.seed || state.seed), ...(pf.traits?.length ? [likes(pf, 2, 0)] : []), ...(prev ? [growth(pf, prev, 3, 0)] : []), end(pf, prev, 0, 0)];
  pages.forEach((p, i) => p.querySelectorAll(".pg").forEach((pg) => (pg.textContent = `${i + 1} / ${pages.length}`)));
  const ratio = state.ratio === "9:16" ? "9:16" : "3:4";
  const imgs = [];
  for (const p of pages) {
    const canvas = await elementCanvas(p, SCALE, (el) => fitCard(el));
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    if (!blob) throw new Error("画像页面没有画出来");
    imgs.push({ data: new Uint8Array(await blob.arrayBuffer()), w: canvas.width, h: canvas.height });
  }
  return new Blob([buildPdf(imgs, CARD_W, CARD_H[ratio])], { type: "application/pdf" });
}

// 存成文件：收尾页和导出面板都调这一个
export async function saveProfilePdf() {
  toast("正在生成画像 PDF……");
  const blob = await profilePdf();
  download(blob, `我的年度画像-${year()}.pdf`);
}

// 最小的 PDF 1.4：目录、页面树、每页一条内容流（把图铺满整页）和一张 DCTDecode 的 JPEG。
// 偏移量按字节累加，xref 表必须和前面每个对象的起始位置对上。
function buildPdf(imgs, w, h) {
  const enc = (s) => new TextEncoder().encode(s);
  const chunks = [];
  let pos = 0;
  const push = (u8) => (chunks.push(u8), (pos += u8.length));
  const offs = [];
  const object = (id, text, bin) => {
    offs[id] = pos;
    push(enc(`${id} 0 obj\n${text}`));
    if (bin) push(bin);
    push(enc(bin ? "\nendstream\nendobj\n" : "endobj\n"));
  };
  const count = imgs.length;
  push(enc("%PDF-1.4\n"));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>\n");
  object(2, `<< /Type /Pages /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] /Count ${count} >>\n`);
  imgs.forEach((im, i) => {
    const pid = 3 + i * 3, cid = pid + 1, iid = pid + 2;
    object(pid, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h.toFixed(2)}] /Resources << /XObject << /Im0 ${iid} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${cid} 0 R >>\n`);
    const stream = `q ${w} 0 0 ${h.toFixed(2)} 0 0 cm /Im0 Do Q`;
    object(cid, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\n`);
    object(iid, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`, im.data);
  });
  const info = 3 + count * 3;
  object(info, `<< /Title (Nianka Profile ${year()}) /Producer (nianka-card) /CreationDate (D:${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}Z) >>\n`);
  const xref = pos;
  let table = `xref\n0 ${info + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= info; i++) table += `${String(offs[i]).padStart(10, "0")} 00000 n \n`;
  push(enc(`${table}trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  const out = new Uint8Array(pos);
  chunks.reduce((o, c) => (out.set(c, o), o + c.length), 0);
  return out;
}
