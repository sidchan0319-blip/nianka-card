// 与后端通信。两个长任务都用「流式事件」回传真实进度：服务端每做完一步就推一条，界面只照实显示。
import { state, yearOf, noteText } from "./store.js";

export class ApiError extends Error {
  constructor(message, code = "", extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

async function readJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(text.slice(0, 200) || `服务返回了 ${res.status}`);
  }
}

export async function getStatus() {
  try {
    const res = await fetch("api/status", { cache: "no-store" });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data.message || "status");
    return data;
  } catch (e) {
    return { ok: false, ai: "none", model: "", message: e.message };
  }
}

// 这一轮实际用了哪几个大模型，如实写在收尾页和画像说明上。结果里没带（旧结果、演示）时，退回接口状态里报的配置
export function credit() {
  const cfg = state.status?.credit || {};
  const a = state.analysis?.modelsUsed, d = state.plan?.modelsUsed;
  if (!Array.isArray(a) && !Array.isArray(d)) return cfg;
  const seen = Array.isArray(a) ? a : [], made = Array.isArray(d) ? d : [];
  const names = [...new Set([...seen, ...made])];
  if (!names.length) return cfg;
  const is54 = names.length === 1 && names[0] === "GLM-5.4";
  const work = is54 ? "由智谱 GLM-5.4 归纳，用 ZCode 制作。" : !made.length || seen.join() === made.join() ? `由智谱 ${names.join(" + ")} 认图、整理和设计，用 ZCode 制作。` : `由智谱 ${seen.join(" + ")} 认图和整理、${made.join(" + ")} 设计，用 ZCode 制作。`;
  return { ...cfg, short: is54 ? "智谱 GLM-5.4" : "智谱 GLM", reader: `智谱 ${names.join(" + ")}`, work, names: names.join(" + ") };
}

// POST 一个 JSON，然后按 SSE 的格式读取后续事件；onEvent 收到每一条 {e: ...}
// 心跳行（以冒号开头的注释）直接跳过
async function stream(url, body, onEvent, signal) {
  try {
    return await pump(url, body, onEvent, signal);
  } catch (e) {
    // 浏览器给的断网提示是英文的，换成用户看得懂的话
    if (e instanceof ApiError || e?.name === "AbortError") throw e;
    console.error(e);
    throw new ApiError("网络连接中断了。检查一下网络，再试一次。", "network");
  }
}

async function pump(url, body, onEvent, signal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const data = await readJson(res).catch(() => ({}));
    throw new ApiError(data.message || `请求失败（${res.status}）`, data.code || "", { status: res.status });
  }
  if (!res.body?.getReader) {
    const data = await readJson(res);
    if (data.error) throw new ApiError(data.error.message, data.error.code);
    (data.events || []).forEach(onEvent);
    return data.result;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", result = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      for (const line of chunk.split("\n")) {
        if (!line.startsWith("data:")) continue;
        let ev;
        try {
          ev = JSON.parse(line.slice(5).trim());
        } catch {
          continue; // 半截的行，忽略
        }
        if (ev.e === "error") throw new ApiError(ev.message, ev.code, ev.title ? { title: String(ev.title).slice(0, 40) } : {});
        if (ev.e === "result") {
          // demo 标记挂在事件上；结果如果是对象就并进去，界面靠它决定怎么说
          result = ev.data && typeof ev.data === "object" && !Array.isArray(ev.data) ? { ...ev.data, demo: Boolean(ev.demo) } : ev.data;
        } else onEvent?.(ev);
      }
    }
  }
  if (!result) throw new ApiError("连接中途断了，没有拿到结果。请再试一次。", "no_result");
  return result;
}

export function analyze({ onEvent, signal } = {}) {
  return stream(
    "api/analyze",
    {
      note: noteText(),
      // 重复的截图不再上传识别（序号还是它在素材里的位置，认出来的结果才对得上）
      images: state.images.map((im, index) => (im.dupOf != null ? null : { index, id: im.id, name: im.name, sample: im.sample ? im.name : undefined, dataUrl: im.dataUrl })).filter(Boolean),
    },
    onEvent,
    signal,
  );
}

// 认出来的生活照片：设计时只有它们能放进图片位。highlights 是每张照片对应的亮点 id
function photoList(a) {
  const links = Array.isArray(a.photoLinks) ? a.photoLinks : [];
  return (Array.isArray(a.items) ? a.items : [])
    .filter((it) => it?.type === "photo")
    .map((it) => ({
      index: it.index,
      usage: it.usage === "full" || it.usage === "thumb" ? it.usage : "thumb",
      subject: String(it.subject || it.summary || "").slice(0, 120),
      month: it.months?.[0]?.m ?? null,
      highlights: links.filter((p) => p.image === it.index).map((p) => p.highlight),
    }));
}

// 识别结果里出现过的全部数字：亮点里没写、但截图上确实有的数（比如月度曲线），设计时也算有出处
function factNumbers(items) {
  const found = JSON.stringify(items).match(/\d[\d,]*(?:\.\d+)?/g) || [];
  return [...new Set(found.map((s) => s.replace(/,/g, "")))];
}

export function design({ onEvent, signal, scope, card, variant } = {}) {
  const a = state.analysis;
  return stream(
    "api/design",
    {
      note: noteText(),
      scope: scope || "all",
      cardId: card?.id,
      variant,
      // 换一张时要把整张旧卡发给模型：数字和事实得原样保留，只换设计
      previous: card ? { ...card } : undefined,
      photos: Array.isArray(a?.items) ? photoList(a) : undefined,
      factNumbers: Array.isArray(a?.items) ? factNumbers(a.items) : undefined,
      highlights: (a?.highlights || []).filter((h) => h.include !== false),
      connections: (a?.connections || []).filter((c) => c.include !== false),
      photoCount: state.images.length,
      ratio: state.ratio,
      year: yearOf(),
    },
    onEvent,
    signal,
  );
}
