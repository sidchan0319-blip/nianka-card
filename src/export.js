// 高清导出：单张 PNG / JPEG、整套长图、ZIP 打包、系统分享。
// 贺卡本来就用真实的 HTML 排版，导出只是把同一份排版按倍率画成图片——所见即所得。
import { domToBlob, domToCanvas } from "../vendor/modern-screenshot/index.mjs";
import { state, setState, yearOf } from "./store.js";
import { h, ensureFonts } from "./util.js";
import { renderCard, fitCard, CARD_W, CARD_H, EXPORT_PX } from "./cards.js";
import { sheet, button, icon, toast } from "./ui.js";
import { makeZip } from "./zip.js";

const pad2 = (n) => String(n).padStart(2, "0");
const scaleOf = (ratio) => EXPORT_PX[ratio].w / CARD_W;
export const fileStem = (i) => `${yearOf()}年度贺卡-${pad2(i + 1)}`;

function waitImages(el) {
  return Promise.all([...el.querySelectorAll("img")].map((i) => (i.complete && i.naturalWidth ? i.decode().catch(() => {}) : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
}

// 把一个元素按 480 宽真实排版挂在屏幕外，等图和字体到位，交给调用方去画
async function withElement(el, fn) {
  await ensureFonts();
  const holder = h("div", { class: "export-stage", "aria-hidden": "true" });
  holder.append(el);
  document.body.append(holder);
  try {
    await waitImages(el);
    await document.fonts?.ready;
    return await fn(el);
  } finally {
    holder.remove();
  }
}

// 在屏幕外按 480 宽真实排版一张贺卡，交给调用方去画
async function withRendered(spec, ratio, fn, pageCtx = {}) {
  // page / total：页脚上的「第几张 / 共几张」，导出的图要和翻卡时看到的一致
  const el = renderCard(spec, { images: state.images.map((i) => i.dataUrl), masks: state.images.map((i) => i.mask || []), ratio, colophon: state.colophon, animate: false, ...pageCtx });
  return withElement(el, async (node) => {
    fitCard(node);
    fitCard(node); // 字体到位后再量一次，避免沿用回退字体的宽度
    return fn(node);
  });
}

// 画一页现成的元素（画像 PDF 的页面是拼出来的，不走版式）
export function elementCanvas(el, scale = 2, prepare = null) {
  return withElement(el, async (node) => {
    prepare?.(node);
    // backgroundColor 会盖掉根元素自己的底色，所以把它自己的纸色传回去
    return domToCanvas(node, { scale, backgroundColor: getComputedStyle(node).backgroundColor });
  });
}

// 单张贺卡 -> Blob。3:4 输出 1440×1920，9:16 输出 1080×1920。
// scale：另指定倍数（分享图要 1080×1440 时传 2.25）；share：分享图里不带来源和按钮；evidence：人格卡的分享图里带不带两条依据（本人自选，默认不带）
export function cardBlob(spec, { type = "png", ratio = state.ratio, page, total, scale, share = false, evidence = false } = {}) {
  const jpeg = type === "jpeg";
  return withRendered(spec, ratio, (el) =>
    domToBlob(el, {
      type: jpeg ? "image/jpeg" : "image/png",
      quality: 0.94,
      scale: scale || scaleOf(ratio),
      backgroundColor: jpeg ? getComputedStyle(el).backgroundColor : null, // PNG 保留透明圆角，JPEG 需要实色
      maximumCanvasSize: 16384,
    }), { page, total, share, evidence });
}

export function cardCanvas(spec, ratio, scale = 2, pageCtx = {}) {
  // 不传 backgroundColor：这个选项会盖掉卡片自己的纸色。圆角外面保持透明，拼长图时露出深色底
  return withRendered(spec, ratio, (el) => domToCanvas(el, { scale }), pageCtx);
}

// 长图：按顺序把贺卡拼在一张深色长图上；超过画布上限时自动分成几张，手机上才不会画不出来
export async function longImages(cards, ratio = state.ratio, { scale = 2, gap = 34, pad = 34, maxPixels = 12.5e6, onProgress } = {}) {
  const outs = [];
  const w = Math.round(CARD_W * scale), ch = Math.round(CARD_H[ratio] * scale), full = w + 2 * pad;
  let batch = [], height = 2 * pad;
  const flush = async () => {
    if (!batch.length) return;
    const canvas = document.createElement("canvas");
    canvas.width = full;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1c1c1c";
    ctx.fillRect(0, 0, full, height);
    let y = pad;
    for (const c of batch) {
      ctx.drawImage(c, pad, y);
      y += ch + gap;
    }
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.92));
    outs.push({ blob, name: `${yearOf()}年度贺卡-长图-${pad2(outs.length + 1)}.jpg` });
    batch = [];
    height = 2 * pad;
  };
  for (let i = 0; i < cards.length; i++) {
    const c = await cardCanvas(cards[i], ratio, scale, { page: i + 1, total: cards.length });
    batch.push(c);
    height += ch + gap;
    onProgress?.(i + 1, cards.length);
    if (full * (height + ch + gap) > maxPixels && batch.length < cards.length) await flush();
  }
  await flush();
  return outs;
}

export async function zipBlobs(blobs) {
  return makeZip(await Promise.all(blobs.map(async (b) => ({ name: b.name, data: new Uint8Array(await b.blob.arrayBuffer()) }))));
}

// ---------- 保存与分享 ----------
const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia("(pointer:coarse)").matches);
const inWeChat = () => /MicroMessenger/i.test(navigator.userAgent);

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);
}

// 手机浏览器（尤其微信内置）常常拦下载：直接把图摆出来，让用户长按保存
export function saveImage(blob, name, { title = "保存这张贺卡" } = {}) {
  if (isMobile() || inWeChat()) {
    const url = URL.createObjectURL(blob);
    sheet({
      title,
      subtitle: inWeChat() ? "微信里点「查看原图」，再长按图片保存或发给朋友。" : "长按图片，保存到相册。",
      className: "sheet-save",
      body: h("div", { class: "save-fig" }, h("img", { src: url, alt: name })),
      actions: [button("下载文件", { variant: "primary", icon: "download", onClick: () => download(blob, name) })],
      onClose: () => setTimeout(() => URL.revokeObjectURL(url), 2000),
    });
    return;
  }
  download(blob, name);
}

export async function shareBlob(blob, name, { title = `给自己的 ${yearOf()} 年度贺卡`, text = "" } = {}) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text });
      return true;
    } catch (e) {
      if (e.name === "AbortError") return false; // 用户自己取消的
    }
  }
  saveImage(blob, name, { title: "分享这张贺卡" });
  return false;
}

// ---------- 导出面板 ----------
// 年度人格卡的分享图：固定 1080×1440（3:4 画到 2.25 倍），依据只留文字
export async function shareCard(spec, { page, total, filename, title, evidence = false } = {}) {
  const blob = await cardBlob(spec, { ratio: "3:4", scale: 2.25, page, total, share: true, evidence });
  await shareBlob(blob, filename || `${fileStem(0)}-人格.png`, { title: title || `我的 ${yearOf()} 年度人格` });
}

export function openExport({ cards, startIndex = 0, quick = "" } = {}) {
  const list = cards || state.plan?.cards.filter((c) => !c.hidden) || [];
  if (!list.length) return toast("还没有可以导出的贺卡");
  const fmtState = { type: "png" };
  const ratio = state.ratio;
  const typeSeg = h("div", { class: "seg", role: "radiogroup", "aria-label": "图片格式" }, ["png", "jpeg"].map((t) => h("button", { type: "button", class: t === "png" ? "on" : "", "aria-checked": String(t === "png"), role: "radio", onclick: (e) => ((fmtState.type = t), typeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.currentTarget))) }, t.toUpperCase())));

  let busy = false;
  const guard = async (fn, failMsg) => {
    if (busy) return;
    busy = true;
    s?.panel.classList.add("busy");
    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast(failMsg, { type: "error", ms: 6000 });
    } finally {
      busy = false;
      s?.panel.classList.remove("busy");
    }
  };
  const done = (blob, name, { many = false, title } = {}) => {
    setState({ exported: true });
    s?.close();
    if (many) download(blob, name);
    else saveImage(blob, name, { title });
  };

  const saveOne = () => guard(async () => {
    const i = Math.min(startIndex, list.length - 1);
    done(await cardBlob(list[i], { type: fmtState.type, ratio, page: i + 1, total: list.length }), `${fileStem(i)}.${fmtState.type}`, { title: "保存这张贺卡" });
  }, "导出没有成功，再试一次");
  const saveAll = () => guard(async () => {
    const blobs = [];
    for (let i = 0; i < list.length; i++) blobs.push({ name: `${fileStem(i)}.${fmtState.type}`, blob: await cardBlob(list[i], { type: fmtState.type, ratio, page: i + 1, total: list.length }) });
    done(await zipBlobs(blobs), `${yearOf()}年度贺卡-全部${list.length}张.zip`, { many: true });
  }, "打包没有成功，再试一次");
  const saveLong = () => guard(async () => {
    const outs = await longImages(list, ratio);
    if (outs.length === 1) done(outs[0].blob, outs[0].name, { title: `${yearOf()} 年度贺卡 · 长图` });
    else {
      outs.forEach((o) => download(o.blob, o.name));
      setState({ exported: true });
      s?.close();
      toast(`贺卡比较多，长图分成了 ${outs.length} 张`);
    }
  }, "长图没有拼成功，再试一次");

  // 画像 PDF：页面是现拼的，用到时再加载那个模块
  const savePdf = () =>
    guard(async () => {
      toast("正在生成画像 PDF……");
      const { saveProfilePdf } = await import("./pdf.js");
      await saveProfilePdf();
      setState({ exported: true });
      s?.close();
    }, "画像 PDF 没有生成成功，再试一次");

  const rows = [
    ["这一张", `${EXPORT_PX[ratio].w} × ${EXPORT_PX[ratio].h}`, "download", saveOne],
    ["全部分开保存", `${list.length} 张，打包成一个 ZIP`, "download", saveAll],
    ["合成一张长图", "按现在的顺序，从上到下", "image", saveLong],
    ["保存我的年度画像 PDF", "把这一年的倾向存成一册，只存在你自己的设备上", "download", savePdf],
  ];
  const body = h(
    "div",
    { class: "export-body" },
    h("div", { class: "export-row" }, h("span", { class: "field-label", text: "图片格式" }), typeSeg),
    h("ul", { class: "export-list" }, rows.map(([t, d, ic, fn], i) => h("li", null, h("button", { type: "button", class: "export-item", "data-row": i, onclick: fn }, icon(ic, 20), h("span", null, h("b", { text: t }), h("small", { text: d })), icon("chev", 16))))),
    h("p", { class: "field-hint", text: `${ratio === "3:4" ? "3:4 适合发小红书" : "9:16 适合发朋友圈、在手机上全屏看"}。导出的图不带水印。` }),
  );
  let s;
  s = sheet({ title: "导出与分享", subtitle: "图片在你自己的设备上生成，不会上传。", className: "sheet-export", body });
  if (quick === "zip") setTimeout(saveAll, 420);
  if (quick === "long") setTimeout(saveLong, 420);
}
