// 图片接入：批量选择、拖拽、粘贴都走同一条路径——先在浏览器里解码并压缩，再进入素材列表。
// 原图不会被上传：发给模型的是压缩后的副本，贺卡里用的也是这一份，全部只存在于当前页面的内存里。
import { state, setState } from "./store.js";
import { uid } from "./util.js";

const MAX_SIDE = 1440; // 贺卡导出 1440 宽足够
const PREVIEW = 420;
const MAX_IMAGES = 30;

export class ImageError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function decode(file) {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (e) {
      /* 继续尝试 <img>，Safari 能在这里解 HEIC */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new ImageError("decode", "浏览器读不出这张图"));
      img.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

function shrink(source, maxSide, quality) {
  const w = source.width || source.naturalWidth, h = source.height || source.naturalHeight;
  const k = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), w: canvas.width, h: canvas.height };
}

// 把一张文件变成素材条目；失败时抛出带 code 的错误，由界面给出人话提示
export async function processFile(file) {
  const name = file.name || "粘贴的图片.png";
  const isHeic = /\.hei[cf]$/i.test(name) || /image\/hei[cf]/.test(file.type || "");
  let source;
  try {
    source = await decode(file);
  } catch (e) {
    if (isHeic) throw new ImageError("heic", "这张 HEIC 照片当前浏览器打不开。iPhone 自带的 Safari 可以直接读，或者先在相册里「导出为兼容性最好的格式」。");
    throw new ImageError("decode", "这张图片读不出来，换一张试试，或者截图后再传。");
  }
  if (!(source.width || source.naturalWidth)) throw new ImageError("empty", "这张图片没有内容");
  const full = shrink(source, MAX_SIDE, 0.87);
  const prev = shrink(source, PREVIEW, 0.72);
  if (source.close) source.close();
  return { id: uid("im"), name, w: full.w, h: full.h, dataUrl: full.dataUrl, preview: prev.dataUrl, size: file.size || 0, kind: "image", sample: !!file.__sample, dupOf: null, mask: null };
}

export async function addFiles(list, { silent = false } = {}) {
  const files = [...list].filter((f) => f && (f.type.startsWith("image/") || /\.(hei[cf]|jpe?g|png|webp|gif|bmp)$/i.test(f.name || "")));
  if (!files.length) throw new ImageError("type", "这里只收图片。截图、照片都可以，拖进来或者直接粘贴。");
  const room = MAX_IMAGES - state.images.length;
  if (room <= 0) throw new ImageError("limit", `一次最多 ${MAX_IMAGES} 张，已经够了。真的太多的话，挑最有代表性的先来。`);
  const take = files.slice(0, room);
  const items = [], errors = [];
  for (const f of take) {
    try {
      items.push(await processFile(f));
    } catch (e) {
      errors.push({ name: f.name, message: e.message || "读不出来", code: e.code });
    }
  }
  setState({ images: [...state.images, ...items] });
  if (items.length === 1 && files.length === 1 && items[0]) {
    // 单张时顺手做一次重复检测：和已有素材逐像素一致的，直接标出来
    const it = items[0];
    const dup = state.images.find((o, i) => o !== it && o.w === it.w && o.h === it.h && o.dataUrl.length === it.dataUrl.length && o.dataUrl === it.dataUrl);
    if (dup) setState((s) => ({ images: s.images.map((x) => (x === it ? { ...x, dupOf: s.images.indexOf(dup) } : x)) }));
  }
  if (files.length > take.length) errors.push({ name: "", message: `超出 ${MAX_IMAGES} 张上限，多余的没有加进来。`, code: "limit" });
  return { added: items.length, errors, silent };
}

// 示例素材：和真实上传走完全相同的处理路径，只是来源换成本地文件
export async function loadSample(list) {
  const files = [];
  for (const s of list) {
    const blob = await fetch(`assets/sample/${s.file}`).then((r) => {
      if (!r.ok) throw new Error("示例素材加载失败");
      return r.blob();
    });
    const f = new File([blob], s.name, { type: blob.type });
    f.__sample = true;
    f.__sampleFile = s.file;
    files.push(f);
  }
  return addFiles(files);
}

export function removeImage(id) {
  setState((s) => ({ images: s.images.filter((i) => i.id !== id), analysis: null, plan: null }));
}
