#!/usr/bin/env node
// 《给自己的年度贺卡》服务端：静态站点 + 三个接口，零依赖，Node 20 以上直接运行。
//
//   node server.js
//
// 环境变量：
//   PORT              端口，默认 3000
//   HOST              监听地址，默认 0.0.0.0
//   ZHIPU_API_KEY     智谱开放平台的 API Key。没有它时站点进入「演示模式」，只能体验内置示例。
//   ZHIPU_MODEL       整理亮点和创意设计用的模型，默认 glm-5.4。逗号隔开可以写几个，前面的不行就换后面的
//   ZHIPU_VISION_MODEL  逐张认图用的模型（要能看图）。不设时和 ZHIPU_MODEL 相同。
//                     例：ZHIPU_VISION_MODEL=glm-4.1v-thinking-flash,glm-4.6v-flash ZHIPU_MODEL=glm-4.1v-thinking-flash,glm-4.7-flash（都是免费模型）
//   ZHIPU_FLASH_THINKING  4.5 以后的非 thinking 模型（如 glm-4.7-flash）哪几步开思考：integrate（默认，只整理亮点时开）、both、none
//   ZHIPU_SPLIT_INTEGRATE  小模型默认按类别分开整理亮点（一次整理全部会漏项）；设为 off 关掉。glm-5.4 不受影响
//   ZHIPU_CONNECTIONS  跨类别的关联（「隐藏发现」那类卡）。小模型默认不找（找出来的多半牵强），设为 on 打开。glm-5.4 默认找
//   ZHIPU_BASE_URL    接口地址，默认 https://open.bigmodel.cn/api/paas/v4
//   ZHIPU_CONCURRENCY 同时识别几张图，默认 3
//   ZHIPU_REASONING_EFFORT  可选，整体覆盖 glm-5.x 的思考档位（low / high / max）。默认按步骤选：识别和整理用 low，设计用 high
//   ZHIPU_JSON_MODE   设为 0 时不传 response_format
//   ZHIPU_TIMEOUT_MS  单次模型请求的最长等待，默认 150000
//   ZHIPU_TOTAL_MS    一次识别（不含整理成亮点）最多花多久，默认 240000；到点就不再发起新的识别，用已经认出来的继续
//   TRUST_PROXY       设为 1 时从转发头取访客 IP（经过网关、反向代理的线上环境必须开，否则所有人共用一个限流名额）
//   TRUSTED_PROXY_HOPS 本服务和公网之间隔了几层自己人的代理，默认 1。X-Forwarded-For 从右往左数到这一层就是访客 IP
//   TRUST_CF_CONNECTING_IP  只有站点架在 Cloudflare 后面（比如走 Cloudflare 通道）时才设为 1，这时优先用 CF-Connecting-IP。别的平台不设，否则访客伪造这个头就能绕过限流
//   MAX_INFLIGHT      同时处理多少个识别请求，默认 3；超出的直接请对方稍后再试，保护小内存主机
//   MAX_ANALYZE_PER_DAY  全站每天最多做多少次 AI 识别，默认 600；设为 0 不限制。防止有人刷额度
//   SHOW_CLIENT_IP    设为 1 时 /api/status 会回显访客自己的 IP，只用于上线时核对限流取到的 IP 对不对，平时不设
//   AI_DOWN_MS        智谱那边报「额度用完」「Key 失效」这类硬错误后，站点退回演示模式多久，默认 600000（10 分钟）。到点自动恢复，再用真实识别试一次
//
// 隐私：图片只在一次请求的内存里经过，不落盘、不写日志；识别完成后只保留打码过的文字。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chat, hasKey, imagePart, textPart, pool, MODELS, MODEL, prettyModel, GlmError, TIMEOUT as GLM_TIMEOUT } from "./api/glm.js";
import { maskObject } from "./api/privacy.js";
import { RECOGNIZE_SYSTEM, INTEGRATE_SYSTEM, CONNECTIONS_SYSTEM, DESIGN_SYSTEM, REDO_SYSTEM, SMALL_MODEL_NOTES, OUTLINE_SYSTEM, CARD_SYSTEM, CARD_SPECS, PALETTES, NOTE_EVENTS_SYSTEM, PHOTO_LINK_SYSTEM, THEME_SYSTEM } from "./api/prompts.js";
import { SAMPLE_IMAGES, SAMPLE_NOTE, DEMO_RECOGNITION, DEMO_ANALYSIS, DEMO_PLAN, DEMO_VARIANTS } from "./shared/demo-data.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const MAX_IMAGES = Number(process.env.MAX_IMAGES || 30);
const MAX_BODY = Number(process.env.MAX_BODY_MB || 72) * 1024 * 1024;
const MAX_DATA_URL = 5 * 1024 * 1024;
const CONCURRENCY = Math.max(1, Number(process.env.ZHIPU_CONCURRENCY || 3));
// 4.5 以后的非 thinking 模型哪几步开思考。认图不开（要快），整理亮点默认开（不开会漏掉一半的数据），设计默认不开
const FLASH_THINKING = String(process.env.ZHIPU_FLASH_THINKING || "integrate").toLowerCase();
const thinkFor = (step) => FLASH_THINKING === "both" || (FLASH_THINKING !== "none" && FLASH_THINKING === step);
// 小模型一次把十几张素材整理成亮点会漏掉很多，默认改成按类别分开整理；glm-5.4 一次整理得很好，不用拆。ZHIPU_SPLIT_INTEGRATE=off 可以关掉
const SMALL = !/^glm-5/.test(MODELS.text[0]);
const SPLIT_INTEGRATE = process.env.ZHIPU_SPLIT_INTEGRATE ? !/^(off|0|no|false)$/i.test(process.env.ZHIPU_SPLIT_INTEGRATE) : SMALL;
// 大纲这一步先问谁（只对小模型生效）：不开思考的文本模型排版式更丰富也更快（顺利时约 10 秒），只是经常限流，
// 所以先问它们、40 秒不回话就换 ZHIPU_MODEL 里那一串。ZHIPU_OUTLINE_MODEL 可以整体指定
const OUTLINE_FAST = Object.freeze(process.env.ZHIPU_OUTLINE_MODEL ? String(process.env.ZHIPU_OUTLINE_MODEL).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean) : MODELS.text.filter((m) => !/thinking/.test(m) && !/^glm-5/.test(m)));
// 跨类别的关联（「隐藏发现」）：小模型找出来的多半牵强，默认不找；ZHIPU_CONNECTIONS=on 打开
const FIND_CONNECTIONS = process.env.ZHIPU_CONNECTIONS ? !/^(off|0|no|false)$/i.test(process.env.ZHIPU_CONNECTIONS) : !SMALL;
const modelNames = (ids) => [...new Set(ids)].map((id) => `GLM-${prettyModel(id)}`); // 页面上显示用的模型名

// 页面上的署名跟着实际用的模型走：全程 glm-5.4 才写 GLM-5.4，否则写具体用了哪几个。没配 Key 时没有任何模型在工作，只写「智谱 GLM」
const credit = () => {
  if (!hasKey()) return { short: "智谱 GLM", reader: "智谱 GLM", work: "由智谱 GLM 归纳，用 ZCode 制作。", names: "GLM" };
  const vision = MODELS.vision[0], text = MODELS.text[0]; // 备用的模型不写：真正用了哪个，以每次的结果为准
  if (vision === "glm-5.4" && text === "glm-5.4") return { short: "智谱 GLM-5.4", reader: "智谱 GLM-5.4", work: "由智谱 GLM-5.4 归纳，用 ZCode 制作。", names: "GLM-5.4" };
  const name = (id) => `GLM-${prettyModel(id)}`; // glm-4.7-flash → GLM-4.7-Flash
  const v = name(vision), t = name(text);
  return {
    short: "智谱 GLM",
    reader: `智谱 ${v}`,
    work: v === t ? `由智谱 ${v} 归纳，用 ZCode 制作。` : `由智谱 ${v} 认图、${t} 整理和设计，用 ZCode 制作。`,
    names: v === t ? v : `${v} + ${t}`,
  };
};
const RATE = {
  analyze: Number(process.env.RATE_ANALYZE_PER_HOUR || 8), // 接入了真实模型时，每个 IP 每小时的分析次数
  analyzeDemo: Number(process.env.RATE_ANALYZE_DEMO_PER_HOUR || 60),
  design: Number(process.env.RATE_DESIGN_PER_HOUR || 60),
};

// ---------- 静态站点 ----------
const PUBLIC = [/^\/$/, /^\/index\.html$/, /^\/src\/[\w.-]+\.(js|css)$/, /^\/assets\/[\w./-]+\.(jpg|png|svg|webp|woff2|json|ico)$/, /^\/vendor\/modern-screenshot\/index\.mjs$/, /^\/shared\/demo-data\.js$/, /^\/shared\/catalog\.js$/];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; connect-src 'self'; frame-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'"; // base-uri 需要放行同源：导出库解析字体路径时会在克隆文档里设 <base>

function serveStatic(req, res, pathname) {
  if (!PUBLIC.some((re) => re.test(pathname))) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("没有这个页面");
  }
  const file = path.join(ROOT, pathname === "/" ? "index.html" : pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("没有这个页面");
  }
  const immutable = pathname.startsWith("/assets/") || pathname.startsWith("/vendor/");
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
    "Cache-Control": immutable ? "public, max-age=604800" : "no-cache",
    "Content-Security-Policy": CSP,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "SAMEORIGIN",
  });
  fs.createReadStream(file).pipe(res);
}

// ---------- 小工具 ----------
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, "too_large", "一次上传的图片太多了，请控制在 30 张以内，或先压缩再传。");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "bad_json", "请求内容无法解析");
  }
}

const PROXY_HOPS = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS || 1));
// CF-Connecting-IP 只有站点确实架在 Cloudflare 后面时才可信（那时客户端伪造不了）。别的托管平台上访客可以随便写这个头，所以默认不采信
const TRUST_CF = process.env.TRUST_CF_CONNECTING_IP === "1";
// 访客 IP：直连时就是连接来源；经过代理时所有连接都来自代理，必须从转发头里取真实 IP（默认不信任，由 TRUST_PROXY 打开）
function clientIp(req) {
  let ip = req.socket.remoteAddress || "unknown";
  if (process.env.TRUST_PROXY === "1") {
    const ok = (v) => typeof v === "string" && /^[\da-fA-F:.]{3,64}$/.test(v);
    const cf = TRUST_CF ? String(req.headers["cf-connecting-ip"] || "").trim() : "";
    // 其余代理（Railway、nginx 等）把真实访客 IP 追加在 X-Forwarded-For 的末尾，从右往左数。
    // 不能取第一段：那一段是访客自己就能乱写的，取它等于让人随便换个 IP 绕过限流
    const list = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim());
    for (const v of [cf, list[list.length - PROXY_HOPS]]) if (ok(v)) { ip = v; break; }
  }
  // IPv6 的后半段访客每次请求都能换，只按前 64 位算，否则同一个设备的每次请求都会被当成新访客
  let s = ip.toLowerCase();
  if (s.startsWith("::ffff:") && !s.slice(7).includes(":")) s = s.slice(7);
  if (s.includes(":")) {
    const groups = s.split("%")[0].split(":").filter(Boolean);
    if (groups.length > 4) s = groups.slice(0, 4).join(":");
  }
  return s;
}

// 全站每天的 AI 识别总次数：公网上难免有人反复刷，这个上限守住当天的额度
const DAILY_LIMIT = Math.max(0, Number(process.env.MAX_ANALYZE_PER_DAY ?? 600));
let dayKey = "", dayCount = 0;
function dailyBudget() {
  const k = new Date().toISOString().slice(0, 10);
  if (k !== dayKey) { dayKey = k; dayCount = 0; }
  if (DAILY_LIMIT > 0 && dayCount >= DAILY_LIMIT) throw new HttpError(429, "day_limit", "今天的体验名额已经用完了，明天再来。");
  dayCount++;
}

const buckets = new Map();
function rateLimit(key, limit) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < 3600e3);
  if (list.length >= limit) throw new HttpError(429, "rate_limited", "今天的体验次数用完了，休息一下，一小时后再来。");
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < 3600e3)) buckets.delete(k);
}
setInterval(() => buckets.clear(), 3600e3).unref?.();

// 事件流：每写一行浏览器就能读到一行。result / error 是最后一帧，写完立即结束响应，否则浏览器会一直等。
function sse(res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "X-Content-Type-Options": "nosniff",
  });
  res.flushHeaders?.();
  let ended = false;
  // 模型可能几十秒才回一次：定时发一行注释当心跳，经过网关或反向代理时不会被当成空闲连接掐掉
  const ping = setInterval(() => {
    if (ended || res.writableEnded || res.destroyed) return clearInterval(ping);
    res.write(": ping\n\n");
  }, 15000);
  res.on("close", () => clearInterval(ping));
  return (obj) => {
    if (ended || res.writableEnded || res.destroyed) return false;
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
    if (obj.e === "result" || obj.e === "error") {
      ended = true;
      clearInterval(ping);
      res.end();
    }
    return true;
  };
}

// 用户中途离开时，把在途的模型请求也取消掉，不白白消耗额度
function watchClose(res, closed) {
  const ctrl = new AbortController();
  res.on("error", () => {}); // 连接已经断了还往里写，会抛错；这时没有人接收，忽略即可
  res.on("close", () => {
    if (!res.writableEnded) {
      closed.value = true;
      ctrl.abort();
    }
  });
  return ctrl;
}

// 整盘性的错误：密钥、余额、模型名不对时，继续识别剩下的图也没有意义
const FATAL_STATUS = new Set([401, 403, 404]);
const FATAL_CODE = new Set(["1002", "1003", "1004", "1113", "1211"]);
const isFatal = (e) => FATAL_STATUS.has(e.status) || FATAL_CODE.has(String(e.code));
// 撞上这类错误（最常见的是额度用完）后，先让站点退回演示模式一阵子，到点再自动恢复试探。
// 否则额度一用完，每个访客上传完都要撞在同一个错误上
const AI_DOWN_MS = Math.max(30e3, Number(process.env.AI_DOWN_MS || 10 * 60e3));
let aiDownUntil = 0;
const markAiDown = (e) => {
  if (isFatal(e)) aiDownUntil = Date.now() + AI_DOWN_MS;
};
// 真实识别可用：配了 Key，而且最近没有撞上「额度用完」这类硬错误
const aiReady = () => hasKey() && Date.now() >= aiDownUntil;
const MAX_INFLIGHT = Math.max(1, Number(process.env.MAX_INFLIGHT || 3));
let inflight = 0;
// 一次识别的总时长：网关通常在 300 秒左右切断连接，所以到点就停，用已经认出来的图继续往下做
const TOTAL_MS = Math.max(20000, Number(process.env.ZHIPU_TOTAL_MS || 240000));
const RECOGNIZE_MS = Math.max(5000, TOTAL_MS - 60000); // 给后面「整理成亮点」留一分钟

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const asInt = (v) => (Number.isInteger(v) ? v : Number(String(v).replace(/[^\d-]/g, "")));
const isDataUrl = (s) => typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(s);

function validImages(body) {
  const images = Array.isArray(body?.images) ? body.images : [];
  if (!images.length) throw new HttpError(400, "no_images", "还没有上传任何图片。");
  if (images.length > MAX_IMAGES) throw new HttpError(400, "too_many", `一次最多 ${MAX_IMAGES} 张图片。`);
  return images.map((im, i) => {
    if (!isDataUrl(im?.dataUrl)) throw new HttpError(400, "bad_image", `第 ${i + 1} 张图片格式不对，请换成 JPG 或 PNG。`);
    if (im.dataUrl.length > MAX_DATA_URL) throw new HttpError(413, "too_large", `第 ${i + 1} 张图片太大了，请压缩到 4MB 以内。`);
    return { index: i, name: String(im.name || `图片 ${i + 1}`).slice(0, 80), dataUrl: im.dataUrl, sample: typeof im.sample === "string" ? im.sample.slice(0, 80) : null };
  });
}

// ---------- 演示模式：只认内置的示例素材，绝不拿演示数据冒充对用户图片的分析 ----------
function demoItems(images) {
  const names = new Set(SAMPLE_IMAGES.map((s) => s.name));
  if (images.some((im) => !im.sample || !names.has(im.sample))) return null;
  if (images.length !== SAMPLE_IMAGES.length) return null;
  const order = Object.fromEntries(SAMPLE_IMAGES.map((s, i) => [s.name, i]));
  return images.map((im) => ({ ...DEMO_RECOGNITION[order[im.sample]], index: im.index }));
}

const DEMO_HINTS = ["正在整理你的旅行足迹……", "正在寻找你的年度主题曲……", "正在回顾你的运动轨迹……", "正在连接这一年的不同记忆……"];

async function analyze(req, res) {
  const send = sse(res);
  // 注意：Node 读完请求体后 req 自己就会触发 close，不代表用户断开。要看的是响应是否在没写完时被关掉。
  const closed = { value: false };
  const ctrl = watchClose(res, closed);
  try {
    const body = await readJsonBody(req);
    const images = validImages(body);
    const note = String(body.note || "").slice(0, 2000);
    send({ e: "stage", stage: "upload", total: images.length });
    await sleep(250);

    if (!aiReady()) {
      const items = demoItems(images);
      if (!items) {
        // 两种原因分开说：没配 Key，或者配了但智谱那边暂时用不了（额度用完、Key 失效等）
        return send(
          hasKey()
            ? { e: "error", code: "demo_unavailable", title: "AI 暂时用不了", message: "AI 的额度暂时用完了，过一会儿再来。现在可以先用内置示例走一遍流程。你自己的图片不会被分析，也不会被保存。" }
            : { e: "error", code: "demo_unavailable", message: "AI 识别还没有开通（当前是演示模式），只能用内置示例走一遍流程。你自己的图片不会被分析，也不会被保存。" },
        );
      }
      for (let i = 0; i < images.length && !closed.value; i++) {
        await sleep(170);
        if (!send({ e: "progress", stage: "recognize", done: i + 1, total: images.length, category: items[i].category || "" })) return;
      }
      if (closed.value) return;
      send({ e: "stage", stage: "integrate", labels: DEMO_HINTS, demo: true });
      await sleep(1500);
      if (closed.value) return;
      send({ e: "result", demo: true, data: maskObject({ ...DEMO_ANALYSIS, items }) });
      return;
    }

    // 第一步：逐张识别
    // 个别图认不出来（太糊、被安全策略拦下、返回不是 JSON）不拖累整体：跳过它继续，最后如实告诉用户
    const items = new Array(images.length);
    const failed = []; // { name, message, late }
    const used = new Set(); // 这一轮实际用到的大模型，结果里如实带上
    const track = (m) => used.add(m);
    const started = Date.now(); // { name, message }
    // 用户补充的文字先拆成一件件事、各自归类，和认图同时进行，不额外花时间
    const routed = SPLIT_INTEGRATE && note.trim() ? routeNote(note, track, ctrl.signal).catch(() => null) : null;
    let done = 0;
    const stop = { fatal: null };
    await pool(images, CONCURRENCY, async (im) => {
      if (closed.value || stop.fatal) return;
      if (Date.now() - started > RECOGNIZE_MS) return failed.push({ name: im.name, message: "没来得及识别", late: true }); // 时间不够了，剩下的不再发起
      try {
        const data = await chat(
          [
            { role: "system", content: RECOGNIZE_SYSTEM },
            { role: "user", content: [imagePart(im.dataUrl), textPart(`图片序号 ${im.index}，文件名「${im.name}」。按约定结构输出这张图的 JSON。`)] },
          ],
          { models: MODELS.vision, temperature: 0.2, maxTokens: 4000, effort: "low", think: false, smallNote: SMALL_MODEL_NOTES.recognize, onModel: track, signal: ctrl.signal, label: "认图" }, // 认图是读数，不需要长思考
        );
        if (closed.value) return;
        items[im.index] = { ...data, index: im.index, name: im.name };
        done++;
        if (!send({ e: "progress", stage: "recognize", done, total: images.length, category: data?.category || "", type: data?.type || "" })) closed.value = true;
      } catch (e) {
        if (closed.value || e.code === "aborted") return;
        if (isFatal(e)) {
          stop.fatal = e;
          ctrl.abort();
        } else failed.push({ name: im.name, message: e.message || "没能识别" });
      }
    });
    if (closed.value) return;
    if (stop.fatal) throw stop.fatal;
    const ok = items.filter(Boolean);
    // 全部失败时把真实原因告诉用户（超时、被安全策略拦下、接口连不上），别笼统地说成图片认不出来
    if (!ok.length) throw new GlmError(failed.some((f) => f.late) ? "这次识别花的时间太久了。少传几张图，或者等一会儿再试。" : failed.length ? `这些图片都没能识别出来：${failed[0].message}` : "一张图都没有识别出来");

    // 第二步：整合成亮点
    const labels = [...new Set(ok.map((it) => it.category).filter(Boolean))];
    send({ e: "stage", stage: "integrate", labels });
    const budget = Math.max(5000, Math.min(GLM_TIMEOUT, TOTAL_MS + 45000 - (Date.now() - started)));
    const integrated = SPLIT_INTEGRATE
      ? await integrateByCategory(ok, note, track, budget, ctrl.signal, await routed)
      : await chat(
          [
            { role: "system", content: INTEGRATE_SYSTEM },
            {
              role: "user",
              content: `以下是 ${ok.length} 张素材的识别结果（JSON）：\n${JSON.stringify(ok)}\n\n用户补充的文字：${note || "（没有补充）"}\n\n请整理成年度亮点。`,
            },
          ],
          // 思考的 token 也算在 max_tokens 里：默认档整理一次要用一万多，所以给足上限，并用 low 档换速度。
          // 4.x 的小模型相反：不开思考会漏掉一大半数据，所以整理这一步给它开
          { models: MODELS.text, temperature: 0.5, maxTokens: 16000, effort: "low", think: thinkFor("integrate"), smallNote: SMALL_MODEL_NOTES.integrate, retries: 3, timeoutMs: budget, onModel: track, signal: ctrl.signal, label: "整理" },
        );
    if (closed.value) return;
    // 图片序号用的是原始序号，所以校验范围按总数算，而不是按识别成功的张数
    const result = sanitizeAnalysis(integrated, images.length);
    if (SMALL) {
      const events = await routed;
      fillFacts(ok, result.highlights); // 小模型整理时会整份漏掉一些数据，按识别结果补上
// 补充文字里的某件事整件漏掉时，照原话补一条
      await linkPhotos(result, ok, note, track, ctrl.signal); // 还没归属的照片，对照补充的文字再连一次
    }
    if (failed.length) {
      const names = failed.slice(0, 3).map((f) => f.name).join("、") + (failed.length > 3 ? " 等" : "");
      result.warnings.unshift(failed.some((f) => f.late) ? `为了保证速度，有 ${failed.length} 张图片没来得及识别，这次没有用上：${names}。` : `有 ${failed.length} 张图片没能识别，这次没有用上：${names}。`);
    }
    send({ e: "result", demo: false, data: maskObject({ ...result, items: ok, modelsUsed: modelNames(used) }) });
  } catch (e) {
    markAiDown(e);
    send({ e: "error", code: e.code || "failed", message: e.message || "识别过程出了点问题" });
  }
}

// 小模型爱写「请留意数据完整性」这类不指向任何一条记录的空话，这样的提醒不给人看
const VAGUE = /请留意|注意核对|需确认|后续确认|完整性|准确性|因素材|暂未完整|需注意|时间范围|部分数据|有些数据|某些数据|脱敏|打码|敏感信息|暂无可整理|需补充|重新整理/;
const vagueWarning = (w) => Boolean(SMALL && (String(w).trim().length < 8 || (VAGUE.test(w) && !/\d/.test(w)) || (/完整|准确|真实|可靠/.test(w) && !/不完整|未完整|不准确|有误/.test(w))));

// 把用户补充的一段话拆成一件件事、各自归类。实测里不拆的话，「自驾跑了青甘环线」会被出行、运动、生活三类各立一条亮点，
// 运动那一类还把它写成了「跑步路线」。拆不成（或者一件都没拆出来）就返回 null，后面退回「每一类都看一遍全文」
async function routeNote(note, onModel, signal) {
  const data = await chat(
    [{ role: "system", content: NOTE_EVENTS_SYSTEM }, { role: "user", content: `用户补充的文字：\n${note}\n\n请拆成一件件事并归类。` }],
    { models: MODELS.text, temperature: 0.2, maxTokens: 3000, effort: "low", think: false, retries: 1, timeoutMs: Math.min(60000, GLM_TIMEOUT), onModel, signal, label: "归类" },
  );
  const events = (Array.isArray(data?.events) ? data.events : []).map((e) => ({ text: String(e?.text || "").trim().slice(0, 120), category: String(e?.category || "其他").slice(0, 12) })).filter((e) => e.text.length >= 2);
  return events.length ? events : null;
}

// 按类别分开整理亮点（并行），再合并编号；跨类别的关联最后单独找一次，找不成也不影响整份结果
async function integrateByCategory(items, note, onModel, budgetMs, signal, routed = null) {
  const deadline = Date.now() + budgetMs;
  const left = () => Math.max(5000, Math.min(GLM_TIMEOUT, deadline - Date.now()));
  const groups = new Map(); // 类别 → 这个类别的素材；类别之间按第一次出现的顺序
  for (const it of items) {
    const cat = String(it.category || "其他").slice(0, 12) || "其他";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(it);
  }
  // 补充文字里有、但一张图都没认出来的类别，也单独整理一次（只有文字，没有图片依据）
  for (const e of routed || []) if (!groups.has(e.category)) groups.set(e.category, []);
  const missed = [];
  const parts = await pool([...groups.values()], Math.min(4, CONCURRENCY + 1), async (list) => {
    const cat = String(list[0]?.category || [...groups.entries()].find(([, l]) => l === list)?.[0] || "其他").slice(0, 12) || "其他";
    // routed 为 null 表示没拆成：退回把全文给每一类；拆成了就只给属于这一类的几件事
    const mine = routed ? routed.filter((e) => e.category === cat) : null;
    const about = !mine
      ? `用户补充的文字：${note || "（没有补充）"}\n其中和这个类别有关的每一件事各算一条亮点。`
      : mine.length
        ? `用户补充的文字里属于这个类别的事情（JSON）：\n${JSON.stringify(mine)}\n这些事情各算一条亮点，不要再从补充文字里另立别的亮点。`
        : "用户补充的文字里没有属于这个类别的事情，不要为它立亮点。";
    try {
      const data = await chat(
        [
          { role: "system", content: INTEGRATE_SYSTEM },
          {
            role: "user",
            content: `这次只整理「${cat}」这一个类别，下面是它的 ${list.length} 张素材的识别结果（JSON）：\n${JSON.stringify(list)}\n\n${about} 每条亮点的 sourceImages 写上面这些素材的 index，拿不准的在 issues 里请这个人确认。timeline、warnings 只写和这个类别有关的内容，photoLinks 给空数组（照片另外连）。`,
          },
        ],
        { models: MODELS.text, temperature: 0.3, maxTokens: 16384, effort: "low", think: thinkFor("integrate"), smallNote: SMALL_MODEL_NOTES.integrate, retries: 3, timeoutMs: left(), onModel, signal, label: "整理" }, // 思考的 token 也算在里面：给到这个模型的上限（实测 12000 偶尔会被截断）
      );
      return { cat, data };
    } catch (e) {
      if (e.code === "aborted") throw e;
      missed.push({ cat, message: e.message || "没能整理" });
      return null;
    }
  });
  if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
  const got = parts.filter(Boolean);
  if (!got.length) throw new GlmError(missed[0]?.message || "没有整理出任何亮点");
  const merged = { highlights: [], connections: [], timeline: [], warnings: [], photoLinks: [] };
  for (const { cat, data } of got) {
    const idMap = new Map(); // 每个类别各自从 h1 编号，合并时改成全局的
    for (const hl of (Array.isArray(data?.highlights) ? data.highlights : []).slice(0, 12)) {
      const id = `h${merged.highlights.length + 1}`;
      idMap.set(String(hl?.id || ""), id);
      merged.highlights.push({ ...hl, id, category: cat });
    }
    for (const t of (Array.isArray(data?.timeline) ? data.timeline : []).slice(0, 12)) merged.timeline.push(t);
    for (const w of (Array.isArray(data?.warnings) ? data.warnings : []).slice(0, 5)) if (!vagueWarning(w)) merged.warnings.push(w);
    // 这一步不再让模型连照片（指令一长它就回一段话而不是 JSON），照片在 linkPhotos 里单独连；它顺手写了也不采用

  }
  for (const m of missed) merged.warnings.push(`「${m.cat}」这一类没能整理出来：${m.message}`);
  if (!FIND_CONNECTIONS || merged.highlights.length < 2) return merged;
  try {
    const brief = merged.highlights.map((h) => ({ id: h.id, category: h.category, title: h.title, keyInfo: h.keyInfo, sourceImages: h.sourceImages }));
    const found = await chat(
      [
        { role: "system", content: CONNECTIONS_SYSTEM },
        { role: "user", content: `年度亮点清单（JSON）：\n${JSON.stringify(brief)}\n\n请找出有数据支撑的跨类别关联。` },
      ],
      { models: MODELS.text, temperature: 0.3, maxTokens: 6000, effort: "low", think: false, smallNote: SMALL_MODEL_NOTES.connections, retries: 2, timeoutMs: left(), onModel, signal, label: "关联" },
    );
    merged.connections = Array.isArray(found?.connections) ? found.connections : [];
  } catch (e) {
    if (e.code === "aborted") throw e;
    console.warn(`找跨类别关联没成功，这次不带「隐藏发现」：${e.message}`);
  }
  return merged;
}

// 兜底：小模型整理亮点时会整份漏掉一些数据（实测漏过「全年跑步 386.2 公里」和三个城市的行程）。
// 认出来的每一项都要在某条亮点里找得到，找不到的就按识别结果原样补一条，标明「还没有经过整理」，交给这个人确认
const nextId = (list) => `h${Math.max(0, ...list.map((h) => Number(String(h.id).slice(1)) || 0)) + 1}`; // 接在现有编号后面
function fillFacts(items, highlights) {
  const plain = (v) => String(v ?? "").replace(/,/g, "");
  const said = () => plain(highlights.map((h) => `${h.title} ${h.keyInfo} ${h.rawData}`).join("\n"));
  for (const it of items) {
    const facts = (Array.isArray(it.facts) ? it.facts : []).filter((f) => f && f.label && plain(f.value).trim());
    const entries = (Array.isArray(it.items) ? it.items : []).filter((f) => f && f.label && plain(f.value).trim());
    const months = (Array.isArray(it.months) ? it.months : []).filter((m) => m && Number(m.m) >= 1 && Number(m.m) <= 12 && plain(m.value).trim());
    const places = (Array.isArray(it.places) ? it.places : []).filter((p) => p && p.name);
    if (!facts.length && !entries.length && !months.length && !places.length) continue;
    const rows = []; // [这一行文字, 属于哪一类]
    let text = said();
    // 「已经写进亮点」= 这项的指标名被提到，或者它的数值单独出现过（17 不能因为 117 里有个 17 就算出现过）
    const covered = (needle, label = "") => Boolean(label && text.includes(plain(label))) || (/^-?\d+(?:\.\d+)?$/.test(plain(needle)) ? near(text, plain(needle)) : text.includes(plain(needle)));
    const put = (needle, row, kind, label = "") => {
      if (covered(needle, label)) return;
      rows.push([String(row).slice(0, 60), kind]);
      text += "\n" + plain(row);
    };
    for (const f of facts) put(f.value, f.raw || `${f.label} ${f.value}${f.unit ? " " + f.unit : ""}`, "fact", f.label);
    for (const f of entries) put(f.value, `${f.label}${f.sub ? "（" + f.sub + "）" : ""} ${f.value}${f.unit ? " " + f.unit : ""}`, "entry", f.label);
    for (const m of months) put(m.value, `${m.m} 月 ${m.value}${m.unit ? " " + m.unit : ""}`, "month");
    for (const p of places) put(p.name, [p.name, p.date, p.note].filter(Boolean).join(" "), "place");
    if (!rows.length) continue;
    const only = (kind) => rows.every(([, k]) => k === kind);
    // 标题按补的是哪一类来起；这三类标题的亮点在大纲里只进数据类版式（见 FILL_TITLES）
    const title = only("place") ? "去过的城市" : only("month") ? "按月的数据" : only("entry") ? "排在最前的几项" : `${String(it.category || "其他").slice(0, 12)}报告里的其他数据`;
    highlights.push({
      id: nextId(highlights),
      category: String(it.category || "其他").slice(0, 12),
      title,
      keyInfo: rows.map(([r]) => r.slice(0, 40)).join(" · ").slice(0, 300),
      rawData: rows.map(([r]) => r).join("；").slice(0, 600),
      sourceImages: [it.index],
      copy: "",
      standalone: rows.length >= 2,
      issues: ["这一条是按识别结果直接列出来的，还没有经过整理，请核对"],
    });
  }
}

const WEAK = new Set([..."的了是在和与里都也就还又第个这那我你他她们月日年次天张份地得把被让给从到去来着过没有很最更太及或等上下中前后内外照片相册图片记录时候"]); // 虚词、数词和「照片」这类哪里都有的字
// 一句话里「有内容的两字词」：去掉虚词、数词之后剩下的
const cjkGrams = (text) => {
  const out = new Set();
  for (const run of String(text).match(/[\u4e00-\u9fa5]{2,}/g) || []) for (let i = 0; i + 2 <= run.length; i++) if (!WEAK.has(run[i]) && !WEAK.has(run[i + 1])) out.add(run.slice(i, i + 2));
  return [...out];
};
// 这句话和这段原文有没有关系：有一个共同的词，或者带着原文里的一个数字
const related = (line, text) => {
  const n = String(line).match(/\d[\d,]*(?:\.\d+)?/);
  return cjkGrams(line).some((g) => text.includes(g)) || (Boolean(n) && near(text, n[0]));
};
function keepNoteEvents(result, items, events) {
  if (!events?.length) return;
  const photos = items.filter((it) => it.type === "photo");
  const linked = new Set(result.photoLinks.map((p) => p.image));
  for (const e of events) {
    const words = cjkGrams(e.text);
    const text = result.highlights.filter((h) => h.category === e.category).map((h) => `${h.title}${h.keyInfo}${h.rawData}`).join("");
    if (!words.length || words.filter((g) => text.includes(g)).length >= words.length / 2) continue; // 一半以上的用词都在，算写进去了
    const id = nextId(result.highlights);
    result.highlights.push({ id, category: e.category, title: e.text.split(/[，。；！？,;!?\n]/)[0].slice(0, 30) || e.text.slice(0, 30), keyInfo: e.text.slice(0, 200), rawData: "来自你的补充", sourceImages: [], copy: "", standalone: true, issues: ["这一条来自你补充的文字，没有对应的图片，请核对"] });
    for (const p of photos) {
      const subject = String(p.subject || p.summary || "");
      if (!linked.has(p.index) && words.some((g) => subject.includes(g))) {
        result.photoLinks.push({ image: p.index, highlight: id, reason: "照片的描述和你的补充对得上" });
        linked.add(p.index);
      }
    }
  }
  settleNotePhotos(result);
}

// 还没归属的照片，对照全部亮点和补充的文字再连一次（「相册里那张湖是 4 月在大理拍的」「照片里的公路和雪山都是」）。
// 实测里按类别整理时，别的类别看不到这些照片，会整批漏连（旅途照片被归在「生活」，连不到出行那几条）。连不上也不影响结果
async function linkPhotos(result, items, note, onModel, signal) {
  const linked = new Set(result.photoLinks.map((p) => p.image));
  const loose = items.filter((it) => it.type === "photo" && !linked.has(it.index));
  const targets = result.highlights;
  if (!targets.length || !loose.length) return;
  let found;
  try {
    found = await chat(
      [
        { role: "system", content: PHOTO_LINK_SYSTEM },
        { role: "user", content: `还没有归属的照片（JSON）：\n${JSON.stringify(loose.map((it) => ({ index: it.index, subject: String(it.subject || it.summary || "").slice(0, 80), month: it.months?.[0]?.m ?? null })))}\n\n这个人的年度亮点（JSON）：\n${JSON.stringify(targets.map((h) => ({ id: h.id, text: h.title + "：" + h.keyInfo })))}\n\n补充的全文（可能没有）：${note || "（没有补充）"}\n\n请把对得上的照片连过去。` },
      ],
      { models: MODELS.text, temperature: 0.2, maxTokens: 2500, effort: "low", think: false, retries: 1, timeoutMs: Math.min(45000, GLM_TIMEOUT), onModel, signal, label: "连照片" },
    );
  } catch (e) {
    if (e.code === "aborted") throw e;
    console.warn(`照片没连上，这次不连了：${e.message}`);
    return;
  }
  const looseIds = new Set(loose.map((it) => it.index));
  const targetIds = new Set(targets.map((h) => h.id));
  const count = new Map();
  for (const p of (Array.isArray(found?.photoLinks) ? found.photoLinks : []).slice(0, 12)) {
    const image = asInt(p?.image), id = String(p?.highlight || "");
    if (!looseIds.has(image) || !targetIds.has(id) || (count.get(image) || 0) >= 2) continue;
    count.set(image, (count.get(image) || 0) + 1);
    result.photoLinks.push({ image, highlight: id, reason: "照片和你的补充对得上" });
  }
  settleNotePhotos(result);
}

// 来自补充文字的亮点连上了照片之后，把这些照片也算作它的来源，并把提醒换成一句准确的话
function settleNotePhotos(result) {
  for (const h of result.highlights) {
    if (h.sourceImages.length || !h.issues.some((i) => i.includes("来自你补充的文字"))) continue;
    const pics = [...new Set(result.photoLinks.filter((p) => p.highlight === h.id).map((p) => p.image))];
    if (!pics.length) continue;
    h.sourceImages = pics;
    h.issues = ["这一条来自你补充的文字，照片是按你的描述对应过去的，请确认"];
  }
}

function sanitizeAnalysis(data, imageCount) {
  const srcOk = (arr) => (Array.isArray(arr) ? arr.map(asInt).filter((n) => Number.isInteger(n) && n >= 0 && n < imageCount) : []);
  const highlights = (Array.isArray(data?.highlights) ? data.highlights : []).slice(0, 40).map((x, i) => ({
    id: typeof x?.id === "string" && /^h\d+$/.test(x.id) ? x.id : `h${i + 1}`,
    category: String(x?.category || "其他").slice(0, 12),
    title: String(x?.title || "").slice(0, 60),
    keyInfo: String(x?.keyInfo || "").slice(0, 300),
    rawData: String(x?.rawData || "").slice(0, 600),
    sourceImages: srcOk(x?.sourceImages),
    copy: String(x?.copy || "").slice(0, 200),
    standalone: Boolean(x?.standalone),
    issues: (Array.isArray(x?.issues) ? x.issues : []).map(String).slice(0, 6),
  }));
  if (!highlights.length) throw new GlmError("没有整理出任何亮点");
  for (const hl of highlights) if (!hl.sourceImages.length) hl.issues.push("模型没有标明这条内容来自哪张图，请核对");
  const ids = new Set(highlights.map((h) => h.id));
  const connections = (Array.isArray(data?.connections) ? data.connections : []).slice(0, 8).map((c, i) => ({
    id: /^c\d+$/.test(c?.id || "") ? c.id : `c${i + 1}`,
    title: String(c?.title || "").slice(0, 80),
    evidence: (Array.isArray(c?.evidence) ? c.evidence : []).map(String).filter((x) => ids.has(x)).slice(0, 6),
    detail: String(c?.detail || "").slice(0, 300),
    caution: String(c?.caution || "只是时间上的重合，不一定是因果。").slice(0, 120),
  }));
  const timeline = (Array.isArray(data?.timeline) ? data.timeline : []).slice(0, 24).map((t) => ({ month: asInt(t?.month), text: String(t?.text || "").slice(0, 80), sourceImages: srcOk(t?.sourceImages) })).filter((t) => t.month >= 1 && t.month <= 12);
  const warnings = (Array.isArray(data?.warnings) ? data.warnings : []).map(String).slice(0, 10);
  const photoLinks = (Array.isArray(data?.photoLinks) ? data.photoLinks : []).map((p) => ({ image: asInt(p?.image), highlight: String(p?.highlight || ""), reason: String(p?.reason || "").slice(0, 160) })).filter((p) => p.image >= 0 && p.image < imageCount && ids.has(p.highlight));
  return { highlights, connections, timeline, warnings, photoLinks };
}

// ---------- 创意设计 ----------
const LAYOUTS = ["cover", "stat", "ranking", "timeline", "route", "photo", "collage", "editorial", "quote", "split", "tiles", "identity"];
const PHOTO_LAYOUTS = ["photo", "collage", "editorial"];
// 没有确认过的跨平台关联，就不该有「隐藏发现」卡。小模型还会写出没有亮点依据的照片卡，那种文案是它自己编的，不要
const baseless = (c, hasLinks) => c.layout === "split" && !hasLinks || Boolean(SMALL && PHOTO_LAYOUTS.includes(c.layout) && !c.source.length);

// photoSet 是可以放进图片位的素材序号（认出来的生活照片）。给了它，截图和认不出的图就进不了贺卡
function sanitizeCard(c, i, photoCount, validIds, photoSet = null) {
  if (!c || typeof c !== "object") return null;
  const layout = LAYOUTS.includes(c.layout) ? c.layout : "quote";
  const usable = (n) => Number.isInteger(n) && n >= 0 && n < photoCount && (!photoSet || photoSet.has(n));
  // photoIdx 约定是数组，但模型偶尔只写一个数字
  const idx = (arr) => (Array.isArray(arr) ? arr : arr != null && arr !== "" && Number.isFinite(Number(arr)) ? [arr] : []).map(asInt).filter(usable);
  const out = { ...c, id: typeof c.id === "string" && /^c\d+$/.test(c.id) ? c.id : `c${i + 1}`, layout, chapter: String(c.chapter || "").slice(0, 12) };
  out.photoIdx = idx(c.photoIdx);
  if (Array.isArray(c.tiles)) out.tiles = c.tiles.map((t) => (t && photoSet && !usable(asInt(t.photoIdx)) ? Object.fromEntries(Object.entries(t).filter(([k]) => k !== "photoIdx")) : t));
  out.source = (Array.isArray(c.source) ? c.source : []).map(String).filter((x) => validIds.has(x)).slice(0, 8);
  if (["photo", "editorial", "collage"].includes(layout) && out.photoIdx.length < (layout === "collage" ? 2 : 1)) return null;
  if (layout === "timeline" && (!Array.isArray(c.months) || c.months.length < 3)) return null;
  if (layout === "route" && (!Array.isArray(c.places) || !c.places.length)) return null;
  if (layout === "ranking" && (!Array.isArray(c.items) || !c.items.length)) return null;
  return out;
}

// 卡片上出现的数字，必须能在确认过的亮点或原始识别结果里找到出处
const normNum = (s) => s.replace(/,/g, "").replace(/^0+(?=\d)/, ""); // 去掉千分位和前导零：9,842 与 9842、04 与 4 是同一个数
const allowedNumbers = (corpus) => new Set((JSON.stringify(corpus).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(normNum));
function unverifiedNumbers(cards, corpus) {
  const allowed = allowedNumbers(corpus);
  const extra = new Set(["2026", "2027", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "0"]);
  const issues = [];
  for (const c of cards) {
    // 卡上凡是会显示出来的内容都查：榜单数值、月度曲线、城市、身份卡的统计也在内
    const copy = JSON.parse(JSON.stringify(c));
    delete copy.palette; delete copy.photoIdx; delete copy.source; delete copy.id;
    for (const pl of [copy.home, ...(copy.places || [])]) if (pl && typeof pl === "object") {   // 经纬度是坐标，不是要核对的数据
      delete pl.lat; delete pl.lng;
    }
    // 已经打码的号码（138****5678）不算数据
    const nums = JSON.stringify(copy).replace(/\d+\*{3,}\d+/g, "").match(/\d[\d,]*(?:\.\d+)?/g) || [];
    const bad = [...new Set(nums.map(normNum).filter((n) => !allowed.has(n) && !extra.has(n)))];
    if (bad.length) issues.push({ id: c.id, numbers: bad.slice(0, 8) });
  }
  return issues;
}

// 小模型会在月度曲线、榜单里编数字。先把出处里找不到的数据点删掉，点数不够画图的那张卡就不要；
// 文案里还留着找不到出处的数字的，整张不要：宁可少一张，也不把编出来的数当成事实给人看
function pruneNumbers(cards, corpus) {
  const allowed = allowedNumbers(corpus);
  const ok = (v) => v == null || v === "" || allowed.has(normNum(String(v)));
  const kept = [];
  cards.forEach((raw, i) => {
    let c = raw;
    if (Array.isArray(c.months)) c = { ...c, months: c.months.filter((m) => m && ok(m.value)) };
    if (Array.isArray(c.items)) c = { ...c, items: c.items.filter((it) => it && ok(it.value)) };
    if ((c.layout === "timeline" && (c.months || []).length < 3) || (c.layout === "ranking" && (c.items || []).length < 3)) return;
    kept.push({ ...c, id: `t${i}` });
  });
  const flagged = new Set(unverifiedNumbers(kept, corpus).map((x) => x.id));
  return kept.filter((c) => !flagged.has(c.id)).map(({ id, ...c }) => c);
}

// 换一张：glm-5.4 让它对着整套提示词改这一张；小模型这样改常常只动几个字，改成换一种版式重写
async function redoCard(previous, user, opts) {
  if (SMALL) return redoSmall(previous, opts);
  const msg = () => [
    { role: "system", content: REDO_SYSTEM },
    { role: "user", content: `${user}\n\n这是需要重做的那张卡，它用到的数字和事实必须原样保留：\n${JSON.stringify(previous)}` },
  ];
  const card = await chat(msg(), { ...opts, temperature: 1, label: "换一张" }).then((d) => sanitizeCard(d.card || d, 0, opts.photoCount, opts.validIds, opts.photoSet));
  if (!card) throw new GlmError("新方案没有做完整，再点一次「换一张」试试");
  return card;
}

// ---------- 小模型的设计：先列大纲，再一张一张写 ----------
// 4.x 的 Flash 一次写不完一整套：输出越长 JSON 越容易坏，一张坏了整套要重来，一等就是一分钟。
// 拆开之后每一步只写一小段；哪一张写坏了只重试那一张，实在不行跳过，不连累整套。版式、来源、照片、配色都由大纲定，服务端填。
const MOTIFS = ["none", "rules", "dots", "grid", "repeat", "stamp"];
const SERVER_FIELDS = ["id", "chapter", "palette", "tone", "source", "sourceLabel", "layout", "photoIdx"]; // 这些由服务端按大纲填，不听模型的
const isDark = (p) => {
  const n = parseInt(p.paper.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 128;
};
const toNum = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  const m = String(v ?? "").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/); // "9,842" → 9842
  return m ? Number(m[0]) : NaN;
};
const escapeRe = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const squash = (x) => String(x ?? "").replace(/[《》\s]/g, "").replace(/,/g, ""); // 比对用：去掉书名号、空白和千分位逗号
// 「这个数出现在这段文字里」：前后都不能紧挨着数字或小数点，免得 183 匹配到 1830、21 匹配到 21.1
const near = (text, value, before = "") => new RegExp(`(^|[^\\d.])${before}${escapeRe(String(value))}([^\\d.]|$)`).test(squash(text));
// 限长时不能把数字截成半个：「…达9842分钟」截成「…达984」会被当成一个没有出处的数
const clean = (x, max) => {
  const s = String(x ?? "").replace(/\nn+(?=[\u4e00-\u9fa5])/g, "\n").trim(); // 模型偶尔把换行写成「换行 + 多出来的 n」
  if (!/[\u4e00-\u9fa5A-Za-z0-9]/.test(s)) return ""; // 只有标点：多半是照抄了示例里的「……」
  return s.length <= max ? s : s.slice(0, max).replace(/[\d.,:：]+$/, "").replace(/[\s,，、·:：-]+$/, "").trimEnd();
};
// 小模型爱写的套话。出现一次就让它重写一遍，还写不出具体的就留着（总比没有这张卡强，人还可以在整理台里改）
const CLICHE = /时光|岁月|见证|点亮|开启|珍藏|精彩瞬间|每一帧|相映|热爱|成长|难忘|美好回忆|绽放|收获|砥砺|新征程|不负|底色|风景|遇见了|治愈|温柔|奔赴|前行|多元|丰富多彩|篇章|书写|注脚|缩影|画卷|陪伴|交织|定格|见证/;

// 大纲里每一张的安排，按手里的素材校一遍：没有确认过的关联就不做 split，照片只能是连到这条亮点的，没有亮点依据的不做。
// 一张卡只讲一条亮点（图鉴、年度身份、两次重合除外）：给它两条不相干的亮点，它会编出两者之间的联系
function outlineCards(outline, { validIds, photoSet, photoOf, links, highlights = [] }) {
  const ids = (arr) => (Array.isArray(arr) ? arr : []).map(String).filter((x) => validIds.has(x)).slice(0, 8);
  const byTitle = new Map(highlights.map((h) => [h.id, h.title])), byText = new Map(highlights.map((h) => [h.id, `${h.keyInfo} ${h.rawData}`]));
  const wanted = (arr) => (Array.isArray(arr) ? arr : []).map(asInt).filter(Number.isInteger);
  const palette = (name) => {
    const p = PALETTES.find((x) => x.name === name) || PALETTES[0];
    return { paper: p.paper, ink: p.ink, accent: p.accent };
  };
  const kept = [];
  for (const c of (Array.isArray(outline?.cards) ? outline.cards : []).slice(0, 24)) {
    if (!c || !LAYOUTS.includes(c.layout)) continue;
    let layout = c.layout;
    let source = ids(c.source);
    // 按识别结果直接列出来的那种亮点（「排在最前的几项」「去过的城市」）只进数据类版式：它们是一串数据，撑不起一句话的卡
    if (!["cover", "identity"].includes(layout) && FILL_TITLES.has(byTitle.get(ids(c.source)[0])) && !["stat", "ranking", "timeline", "tiles", "route", "split"].includes(layout)) layout = /\d/.test(byText.get(ids(c.source)[0]) || "") ? "stat" : "quote";
    // split 必须挂在一条确认过的关联上：优先按大纲给的 connection，没给就找证据正好对得上的那条
    const link = layout === "split" ? links.find((x) => x.id && x.id === c.connection) || links.find((x) => x.evidence.length && x.evidence.every((id) => source.includes(id))) : null;
    if (layout === "split" && !link) continue;
    if (link) source = ids(link.evidence);
    else if (!["tiles", "identity"].includes(layout)) source = source.slice(0, 1); // 只讲一条：优先留照片连到的那条
    if (layout !== "cover" && !source.length) continue;
    // 照片只能是「连到了这张卡的亮点」的那几张，别的照片不认
    const photoIdx = wanted(c.photoIdx).filter((n) => photoSet?.has(n) && (photoOf.get(n) || new Set()).size && source.some((id) => photoOf.get(n).has(id))).slice(0, 4);
    // 想用照片版式但手里的照片不够：有一张就降成杂志页，一张都没有就改成纯文字
    if (PHOTO_LAYOUTS.includes(layout) && photoIdx.length < (layout === "collage" ? 2 : 1)) layout = photoIdx.length ? "editorial" : "quote";
    kept.push({ layout, source, connection: link?.id, photoIdx: PHOTO_LAYOUTS.includes(layout) && photoIdx.length ? photoIdx : undefined, palette: palette(c.palette), idea: clean(c.idea, 200) });
  }
  // 封面固定第一张，年度身份固定最后一张；照片版式限量，整套中间最多 16 张。章节按版式定，不听模型的（它把照片卡也排进了「隐藏发现」）
  const used = { photo: 0, magazine: 0 };
  const body = [];
  let identity = null;
  for (const c of kept) {
    if (c.layout === "cover") continue;
    if (c.layout === "identity") identity ||= c;
    else {
      if (c.layout === "photo" && used.photo >= 3) continue;
      if (c.layout === "collage" || c.layout === "editorial") {
        if (used.magazine >= 2) continue;
        used.magazine++;
      } else if (c.layout === "photo") used.photo++;
      body.push(c);
    }
  }
  body.splice(16);
  const sources = [...new Set(body.flatMap((c) => c.source))];
  const cover = kept.find((c) => c.layout === "cover");
  return [
    { layout: "cover", chapter: "开场", source: [], photoIdx: undefined, palette: cover?.palette || palette(""), idea: cover?.idea || "" },
    ...body.map((c) => ({ ...c, chapter: c.layout === "split" ? "隐藏发现" : "生活切片" })),
    { ...(identity || {}), layout: "identity", chapter: "收尾", photoIdx: undefined, palette: identity?.palette || palette(""), source: identity?.source?.length ? identity.source : sources.slice(0, 8), idea: identity?.idea || "整套的年度身份", brief: identityBrief(highlights) },
  ];
}

// 单张卡的内容整形：文字去掉多余的字符并限长，数字字段转成数字，拿掉不该由模型决定的字段，再按大纲填上版式、来源、照片和配色
function shapeCard(card, spec) {
  const c = Object.fromEntries(Object.entries(card && typeof card === "object" ? card : {}).filter(([k]) => !SERVER_FIELDS.includes(k)));
  c.motif = MOTIFS.includes(c.motif) || (c.motif === "track" && spec.layout === "stat") ? String(c.motif) : undefined; // track（运动轨迹线）只适合超大数字卡
  if (c.align !== "center") c.align = undefined;
  for (const k of ["title", "body", "eyebrow", "aside", "note", "chip"]) if (c[k] != null) c[k] = clean(String(c[k]).replace(/[\u4e00-\u9fa5]{2,12}报告里的其他数据/g, ""), k === "title" ? 60 : 160); // 兜底条目的名字（「音乐报告里的其他数据」）不往卡上写
  for (const k of ["lines", "captions", "keywords"]) if (Array.isArray(c[k])) c[k] = c[k].map((x) => clean(x, k === "lines" ? 20 : 24)).filter(Boolean).slice(0, k === "lines" ? 4 : 6);
  if (Array.isArray(c.tiles)) c.tiles = c.tiles.filter((t) => t).slice(0, 4).map((t) => ({ k: clean(t.k ?? t.label ?? t.key, 8), v: clean(t.v ?? t.value ?? t.text, 40), ...(Number.isInteger(asInt(t.photoIdx)) ? { photoIdx: asInt(t.photoIdx) } : {}) })); // 字段名偶尔被写成 label / value
  if (Array.isArray(c.blocks)) c.blocks = c.blocks.filter((t) => t && t.title != null).slice(0, 2).map((t) => ({ k: clean(t.k, 8), title: clean(t.title, 40), body: clean(t.body, 120) }));
  if (spec.layout === "stat") c.number = toNum(c.number);
  if (Array.isArray(c.items)) c.items = c.items.filter((it) => it && it.label != null && Number.isFinite(toNum(it.value))).map((it) => ({ label: clean(it.label, 24), ...(it.sub ? { sub: clean(it.sub, 24) } : {}), value: toNum(it.value) }));
  if (Array.isArray(c.months)) c.months = c.months.filter((m) => m && Number(m.m) >= 1 && Number(m.m) <= 12 && Number.isFinite(toNum(m.value))).map((m) => ({ ...m, m: Number(m.m), value: toNum(m.value) }));
  const located = (p) => p && typeof p === "object" && clean(p.name, 20) && Number.isFinite(toNum(p.lat)) && Number.isFinite(toNum(p.lng));
  if (Array.isArray(c.places)) c.places = c.places.filter(located).map((p) => ({ ...p, name: clean(p.name, 20), lat: toNum(p.lat), lng: toNum(p.lng) }));
  if (located(c.home)) c.home = { ...c.home, name: clean(c.home.name, 20), lat: toNum(c.home.lat), lng: toNum(c.home.lng) };
  else delete c.home; // 不知道常驻城市就不画起点
  if (spec.layout === "stat" && (!(c.number > 0) || (Math.abs(c.number) < 3 && !hasText(c.unit)))) return null; // 没有数字（或者照抄了示例）的不做；「1」「2」这样又没有单位的也不配当超大数字
  const { paper, ink, accent } = spec.palette;
  return { ...c, layout: spec.layout, chapter: spec.chapter, source: spec.source, photoIdx: spec.photoIdx || [], palette: { paper, ink, accent }, tone: isDark(spec.palette) ? "ink" : "paper" };
}

const hasText = (x) => String(x ?? "").trim().length > 0;
// 年度身份的那句话里不该有数字：模型改不掉时，把带数字的分句去掉，剩下的重新接成一句；去完什么都不剩就返回空
const noDigits = (text) => {
  const t = String(text ?? "").trim();
  if (!t) return "";
  const parts = t.replace(/[。.!！]+$/, "").split(/[，,；;、]/).map((x) => x.trim()).filter(Boolean);
  const keep = parts.filter((x) => !/\d/.test(x));
  if (keep.length === parts.length) return t;
  const inner = keep.map((x) => x.replace(/^一个/, "").replace(/的人$/, "")).filter(Boolean);
  if (!inner.length) return "";
  return /^一个人/.test(inner[0]) ? `${inner.join("、")}的人` : `一个${inner.join("、")}的人`;
};
// 亮点原文里最大的那个「数字 + 单位」：现拼数字卡和年度身份时用（第一个出现的常常是「6 天」，而这条讲的是 2412 公里）
const biggestFigure = (h) => {
  let best = null;
  for (const m of `${h.keyInfo} ${h.rawData}`.matchAll(/([\d,]+(?:\.\d+)?)\s*(公里|分钟|小时|本|首|次|天|座|个|场|页|字|遍)?/g)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (n > 0 && !(n >= 1900 && n <= 2100) && (!best || n > best.n)) best = { n, text: m[1].replace(/,/g, ""), unit: m[2] || "" }; // 年份不算数据
  }
  return best;
};
const META = /该句|此句|这张卡|本卡|这张贺卡|这张卡片|以这句|用这句|作为(总结|收尾|点题)|总结了?(这一|这)|突出(了)?(主题|重点)|起到(点题|升华)/; // 模型在说「这张卡怎么写」，而不是写内容
const FILL_TITLES = new Set(["去过的城市", "按月的数据", "排在最前的几项"]); // fillFacts 起的标题
// 大纲的平衡：超大数字最多四张（再多就换成一句话的卡）；有照片连着的亮点至少做成三张照片卡；
// 认出来却一张卡都没有的亮点里，带数字的各补一张，整套中间补到 9 张为止
// 年度身份那句话的现拼版：从亮点原文里认出年度歌手、年度之书、一个人做的事，照同一个口径拼一句；认不出就留空
function identityFallback(hls) {
  const all = hls.map((h) => [h.title, h.keyInfo, h.rawData].filter(Boolean).join(" ")).join("\n");
  const metric = /时长|次数|播放|总|分钟|小时|首|最多|数量|达|报告|数据|记录|年度|歌手|之书/;
  // 只认写得最明确的几种写法（「年度歌手 万能青年旅店」「年度歌手（万能青年旅店）」「《秦皇岛》（万能青年旅店）183 次」「年度之书《……》」）；认得模糊的宁可不写
  let artist = "";
  for (const m of all.matchAll(/年度歌手(?=\s*[·:：]?\s*[（(]?\s*([^\s，,；;。·\d《》()（）]{2,16}))/g)) {
    if (!artist && !metric.test(m[1])) artist = m[1];
  }
  if (!artist) {
    // 榜单里每首都带着「（歌手）」和次数的：放得最多的那首的歌手；只有一首对得上就不算数（那多半只是排第五的）
    const rows = [...new Map([...all.matchAll(/《([^》\n]{1,30})》\s*[（(]\s*([^）)\s\d，,]{2,16})\s*[）)]\s*[·]?\s*(\d[\d,]*)\s*次/g)].map((m) => [m[1] + m[2], m])).values()];
    const top = rows.sort((x, y) => Number(String(y[3]).replace(/,/g, "")) - Number(String(x[3]).replace(/,/g, "")))[0];
    if (rows.length >= 2 && top && !metric.test(top[2])) artist = top[2];
  }
  const book = (all.match(/年度之书\s*(?:为|是|：|:)?\s*(《[^》]{1,20}》)/) || [])[1] || "";
  const acts = [...new Set([...all.matchAll(/一个人(自驾|出国|徒步|骑行|旅行|跑步)/g)].map((m) => m[1]))];
  const frags = [artist ? `耳机里放着${artist}` : "", book ? `把${book}翻来覆去地读` : "", acts.length ? "一个人也照样上路" : ""].filter(Boolean);
  return {
    body: frags.length ? `${/^一个人/.test(frags[0]) ? "" : "一个"}${frags.join("、")}的人` : "", // 第一句就是「一个人也照样上路」的，前面不再加「一个」
    keywords: [artist ? "同一把声音" : "", book ? "一本读几遍" : "", acts.length ? "一个人上路" : ""].filter(Boolean),
    names: [artist, book].filter(Boolean),
    rich: frags.length >= 2,
  };
}

// 年度身份卡的收尾（整套生成和「换一张」共用）：这句里不带数字，写不出来就按同一口径现拼；小标题固定；关键词只留特征词
function finishIdentity(c, hls) {
  if (c.body != null) {
    c.body = noDigits(c.body);
    if (!c.body) delete c.body; // 整句都是数字的就不要这句
  }
  const spare = identityFallback(hls); // 按同一个口径现拼的一句
  const junk = (b) => /[A-Za-z]{2,}/.test(b.replace(/《[^》]*》/g, "")); // 句子里夹着英文单词（「……的歌 song的人」）：多半是写坏了
  // 模型那句没写出来、写坏了，或者现拼的能认出两样以上具体内容而它一样都没提到：用现拼的
  if (spare.body && (!c.body || junk(c.body) || (spare.rich && !spare.names.some((n) => c.body.includes(n))))) c.body = spare.body;
  if (!(c.keywords || []).length && spare.keywords.length) c.keywords = spare.keywords;
  c.eyebrow = "年度身份"; // 小标题只做标题用：模型写的常是「今年的亮点回顾」「自然风光记录」
  c.keywords = (c.keywords || []).filter((k) => hasText(k) && !/^(听|读|看|玩|去|做|自驾|单人?)?(音乐|歌|书|阅读|电影|剧|游戏|旅行|出行|运动|跑步|健身|消费|购物|工作|学习|生活|健康|记录|日常|数据|其他)(旅行|旅游|歌|书)?$/.test(String(k))); // 类目名（前面带个动词的也算）不当特征词
  return c;
}

// 年度身份这一张的额外说明：把亮点里和偏好有关的几条按线索归类指给模型（它手里有全部亮点的原文），让它从这里归纳偏好，而不是把类别再念一遍
function identityBrief(hls) {
  const text = (h) => [h.title, h.keyInfo, h.rawData, h.copy].filter(Boolean).join(" ");
  const SIGNALS = [
    ["今年之最", /年度|之最|最爱|常听|循环最多|听得最多|读得最多|最常去/],
    ["一个人做的事", /一个人|独自/],
    ["今年第一次", /第一次|首次|首个|第一个/],
    ["读了又读、听了又听", /重读|读了.{0,3}遍|翻了.{0,3}遍|单曲循环/],
  ];
  const lines = SIGNALS.map(([name, re]) => {
    const ids = hls.filter((h) => re.test(text(h))).map((h) => h.id).slice(0, 4);
    return ids.length ? `${name}：${ids.join("、")}` : "";
  }).filter(Boolean);
  if (!lines.length) return "";
  return `归纳偏好时侧重这几条亮点（按 id 在上面找原文）——${lines.join("；")}。body 写一句「这是个什么样的人」的判断：从里面看出今年偏爱什么、反反复复的是什么、是不是一个人做事，用上其中的作品名、人或做法；不要把类别（音乐、旅行、运动这类词）再念一遍，不要写数字。keywords 也写这样的偏好特征词。`;
}

function fillOutline(plan, highlights, photoOf) {
  const body = plan.slice(1, -1);
  let stats = body.filter((c) => c.layout === "stat").length;
  for (const c of body) if (c.layout === "stat" && stats > 4) { c.layout = "quote"; stats--; }
  let shots = body.filter((c) => PHOTO_LAYOUTS.includes(c.layout)).length;
  for (const c of body) {
    if (shots >= 3) break;
    const hit = [...(photoOf || new Map())].find(([n, ids]) => ids.size && c.source.some((id) => ids.has(id)));
    if (hit && !PHOTO_LAYOUTS.includes(c.layout) && c.layout !== "split") { c.layout = "photo"; c.photoIdx = [hit[0]]; shots++; }
  }
  // 连着照片的亮点还没有照片卡的，补成照片卡（最多凑够三张）
  for (const [n, ids] of photoOf || []) {
    if (shots >= 3) break;
    const id = [...ids].find((x) => !body.some((c) => c.source.includes(x) && PHOTO_LAYOUTS.includes(c.layout)));
    if (!id) continue;
    body.push({ layout: "photo", chapter: "生活切片", source: [id], photoIdx: [n], palette: PALETTES[0], idea: "" });
    shots++;
  }
  const used = new Set(plan.flatMap((c) => c.source));
  const top = (h) => Math.max(0, ...[...`${h.keyInfo} ${h.rawData}`.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))));
  const thin = (h) => /报告里的其他数据$/.test(h.title) && !/；/.test(h.rawData || ""); // 只有一行、还不知道是什么的数据，不值得单独一张
  for (const h of highlights.filter((x) => !used.has(x.id) && top(x) > 0 && !thin(x)).sort((a, b) => top(b) - top(a))) {
    if (body.length >= 9) break;
    body.push({ layout: stats < 4 ? "stat" : "quote", chapter: "生活切片", source: [h.id], photoIdx: undefined, palette: PALETTES[0], idea: `${h.title}：${h.keyInfo}` });
    if (stats < 4) stats++;
  }
  return [plan[0], ...body, plan[plan.length - 1]];
}
// 一张卡至少得有东西给人看：小模型偶尔交回来一张空白的图鉴，或者没有坐标的路线图
function presentable(c) {
  const lines = (Array.isArray(c.lines) ? c.lines : []).filter(hasText).length;
  const body = hasText(c.title) || hasText(c.body) || lines >= 1;
  const need = {
    quote: () => lines >= 1,
    tiles: () => (c.tiles || []).filter((t) => hasText(t.v)).length >= 2,
    split: () => (c.blocks || []).filter((b) => hasText(b.body)).length >= 2,
    route: () => (c.places || []).filter((p) => hasText(p.name) && Number.isFinite(p.lat) && Number.isFinite(p.lng)).length >= 2,
    identity: () => (c.stats || []).length >= 2 && body,
  };
  return (need[c.layout] || (() => body))(); // 榜单和曲线的条数已经逐项核对过；封面、数字卡、照片卡要有标题或正文
}
// 单张卡的数据核对（小模型）：曲线、榜单、超大数字、身份卡上的数据必须逐项在它那条亮点的原文里找得到。
// 实测见过它把「17 本、326 小时、4.5 小时」循环填成十二个月的曲线，所以对不上的那几项直接去掉，剩不够画图就整张不要
function groundCard(c, spec, byId) {
  const text = spec.source.map((id) => byId.get(id)).filter(Boolean).map((h) => `${h.title} ${h.keyInfo} ${h.rawData}`).join("\n");
  if (!text.trim()) return null;
  if (Array.isArray(c.months)) {
    c.months = c.months.filter((m) => near(text, m.value, `${m.m}月[^\d]{0,10}`));
    if (c.months.length < 3) return null;
  }
  if (Array.isArray(c.items)) {
    c.items = c.items.filter((it) => squash(it.label) && near(text, it.value, `${escapeRe(squash(it.label))}[^\d]{0,24}`));
    if (c.items.length < 3) return null;
  }
  if (c.number != null && (!near(text, c.number) || (/^\d{1,2}$/.test(String(c.number)) && !near(text.replace(/\d{1,2}\s*月/g, ""), c.number)))) return null; // 只作为月份出现过的数（比如 8 月的 8）不能当超大数字
  if (Array.isArray(c.stats)) {
    c.stats = c.stats.filter((t) => t && /\d/.test(String(t.v ?? "")) && !/^\s*\d{1,2}\s*月/.test(String(t.v)) && near(text, String(t.v).match(/\d[\d,]*(?:\.\d+)?/)[0]));
    if (c.stats.length < 2) {
      // 它没写好就用亮点原文里最靠前的数字现拼：「386.2 公里」「17 本」这样
      const rows = [];
      for (const id of spec.source) {
        const h = byId.get(id);
        const m = h && String(h.keyInfo).match(/([\d,]+(?:\.\d+)?)\s*(公里|分钟|小时|本|首|次|天|座|个|场|页|字|遍)/);
        if (m) rows.push({ v: m[1], u: m[2], k: clean(h.title, 10) });
      }
      c.stats = rows.slice(0, 4);
    }
    if (c.stats.length < 2) return null;
  }
  return c;
}

// 模型没写出来的数字卡、纯文字卡：直接用亮点原文拼一张，整套不至于缺页
function plainCard(spec, byId) {
  const h = byId.get(spec.source[0]);
  if (!h || !["stat", "quote"].includes(spec.layout)) return null;
  const body = clean(h.copy || h.keyInfo, 120);
  if (spec.layout === "quote") return shapeCard({ eyebrow: clean(h.category, 8), lines: [clean(h.title, 20)], ...(body ? { body } : {}) }, spec);
  const fig = biggestFigure(h);
  if (!fig) return null;
  return shapeCard({ number: fig.n, decimals: (fig.text.split(".")[1] || "").length, unit: fig.unit, title: clean(h.title, 20), ...(body ? { body } : {}) }, spec);
}

// 年度身份上的几个数：每个类别挑最大的那一个，最多四项（模型挑的常常全是同一类，或者把月份当数字）
function diverseStats(list) {
  const pick = (h) => {
    const fig = biggestFigure(h);
    return fig?.unit ? { v: fig.text, u: fig.unit, k: clean(h.title.replace(/[\u4e00-\u9fa5]{2,12}报告里的其他数据/, ""), 10) || h.category, n: fig.n } : null;
  };
  const best = new Map();
  for (const h of list) {
    const s = pick(h);
    if (s && s.n > 0 && (!best.has(h.category) || best.get(h.category).n < s.n)) best.set(h.category, s);
  }
  const rows = [...best.values()].sort((a, b) => b.n - a.n).slice(0, 4).map(({ n, ...s }) => s);
  return rows.length >= 2 ? rows : null;
}

// 照片卡不让模型写：它爱替这张照片编故事（实测写出「你在音乐节现场欣赏了万能青年旅店的演出」，而那个人只是听过这个乐队）。
// 标题和正文直接用连到的这条亮点，照片本身负责好看
function photoCard(spec, ctx, byId) {
  const h = byId.get(spec.source[0]);
  const pics = ctx.photos.filter((p) => spec.photoIdx.includes(p.index));
  if (!h || !pics.length) return null;
  const month = pics.map((p) => p.month).find(Boolean) || (String(h.keyInfo).match(/(\d{1,2})\s*月/) || [])[1];
  const base = { eyebrow: clean(h.category, 8), title: clean(h.title, 20), body: clean(h.copy || h.keyInfo, 120) };
  const card = spec.layout === "collage" ? { ...base, captions: pics.map((p) => (p.month ? `${p.month} 月` : clean(h.category, 6))) } : spec.layout === "editorial" ? { ...base, aside: clean(h.keyInfo, 30) } : { ...base, chip: [month ? `${Number(month)} 月` : "", clean(h.category, 6)].filter(Boolean).join(" · ") };
  return shapeCard(card, spec);
}

// 按大纲一张一张写（并行）。写坏的那一张跳过，并在日志里留一行
async function writeCards(plan, ctx, o) {
  const byId = new Map(o.highlights.map((h) => [h.id, h]));
  const briefOf = (h) => ({ id: h.id, category: h.category, title: h.title, keyInfo: h.keyInfo, rawData: h.rawData });
  const unwrap = (d) => (d && !d.layout && d.card && typeof d.card === "object" ? d.card : d); // 有的会再包一层 {"card": …}
  return pool(plan, Math.min(4, CONCURRENCY + 1), async (spec, i) => {
    if (PHOTO_LAYOUTS.includes(spec.layout)) return { spec, card: photoCard(spec, ctx, byId) };
    const whole = spec.layout === "cover" || spec.layout === "identity"; // 封面和年度身份要看整套
    const near_ = plan.slice(Math.max(0, i - 1), i + 2).filter((x) => x !== spec && x.idea).map((x) => x.idea);
    const message = [
      `整套的主题：${ctx.theme.title}${ctx.theme.lines.length ? `（封面短句：${ctx.theme.lines.join(" / ")}）` : ""}`,
      `这一张是第 ${i + 1} 张，共 ${plan.length} 张。要讲的内容：${spec.brief || spec.idea || "亮点里最重要的一件事"}${near_.length ? `。前后几张讲的是：${near_.join("；")}` : ""}`,
      whole ? `整套用到的亮点（JSON）：\n${JSON.stringify(ctx.brief)}` : `这一张能用的亮点（JSON，只能用这些）：\n${JSON.stringify(spec.source.map((id) => byId.get(id)).filter(Boolean).map(briefOf))}`,
      spec.photoIdx?.length ? `这一张要用的照片（JSON）：\n${JSON.stringify(ctx.photos.filter((p) => spec.photoIdx.includes(p.index)))}` : "",
      spec.connection ? `这一张讲的跨平台关联（JSON）：\n${JSON.stringify(o.links.find((x) => x.id === spec.connection) || {})}` : "",
    ].filter(Boolean).join("\n\n");
    const opts = { models: o.models, temperature: 0.9, maxTokens: spec.layout === "identity" ? 8000 : 3000, effort: o.effort, think: o.think, retries: o.retries ?? 1, timeoutMs: Math.min(spec.layout === "identity" ? 90000 : 60000, GLM_TIMEOUT), onModel: o.onModel, signal: o.signal, label: o.label || "单张" }; // 单张卡不该等太久：它只有一两百个字；年度身份要从整套里归纳偏好，思考长得多，多给一些输出上限和时间
    const system = `${CARD_SYSTEM}\n\n${CARD_SPECS[spec.layout]}`;
    try {
      let card = unwrap(await chat([{ role: "system", content: system }, { role: "user", content: message }], opts));
      if (card && typeof card === "object" && CLICHE.test(JSON.stringify(card))) {
        try {
          const again = unwrap(await chat([{ role: "system", content: system }, { role: "user", content: `${message}\n\n上一稿里有套话（时光、点亮、珍藏、精彩瞬间这类词）。重写这一张：只写具体的事，换一种说法。` }], opts));
          if (again) card = again;
        } catch (e) {
          if (e.code === "aborted") throw e;
        }
      }
      // 年度身份那句话没写出来（只剩省略号），或者去掉带数字的分句后什么都不剩：带着要求再要一次；再不行就走后面的现拼
      if (spec.layout === "identity" && (!card || typeof card !== "object" || !noDigits(clean(card.body, 160)))) {
        try {
          const more = unwrap(await chat([{ role: "system", content: system }, { role: "user", content: `${message}\n\n上一稿的 body 没写好。这一次 body 只写一句「这是个什么样的人」的判断：用上作品名、人和做法，里面不要有数字，也不要写省略号；keywords 写这样的偏好特征词，不写类目名。` }], opts));
          if (more && typeof more === "object") card = more;
        } catch (e) {
          if (e.code === "aborted") throw e;
        }
      }
      return { spec, card: (card && typeof card === "object" ? shapeCard(card, spec) : null) || plainCard(spec, byId) };
    } catch (e) {
      if (e.code === "aborted") throw e;
      console.warn(`第 ${i + 1} 张（${spec.layout}）模型没写出来，用亮点原文拼一张：${e.message}`);
      return { spec, card: plainCard(spec, byId) };
    }
  });
}

// 小模型的整套设计：大纲 → 逐张写 → 合起来。写出来但数据对不上原文的卡由 groundCard、pruneNumbers 去掉
async function designByCard({ highlights, links, note, photos, photoSet, photoOf, photoCount, validIds, corpus, o }) {
  const brief = highlights.map((h) => ({ id: h.id, category: h.category, title: h.title, keyInfo: h.keyInfo, rawData: h.rawData }));
  const pics = (photos || []).map((p) => ({ index: asInt(p.index), usage: p.usage === "full" ? "full" : "thumb", subject: String(p.subject || "").slice(0, 120), month: asInt(p.month) || null, highlights: Array.isArray(p.highlights) ? p.highlights.map(String).slice(0, 6) : [] }));
  const common = { models: o.models, effort: o.effort, think: o.think, onModel: o.onModel, signal: o.signal, retries: 2, links };
  // 大纲分两级要：先问排版式更丰富、通常十秒左右的那几个，40 秒不回话就换整理用的模型，最多再等 90 秒。
  // 都没拿到也不让整套失败：后面按亮点现排一套（fillOutline）
  const outlineAsk = (models, timeoutMs, retries, maxTokens = 6000) =>
    chat(
      [
        { role: "system", content: OUTLINE_SYSTEM },
        { role: "user", content: `年度亮点（JSON）：\n${JSON.stringify(brief)}\n\n跨平台关联（JSON，只能用这里给出的）：\n${JSON.stringify(links)}\n\n可用照片（JSON，没有就是空数组）：\n${JSON.stringify(pics)}\n\n用户补充的文字：${note || "（没有补充）"}\n\n请列出整套贺卡的大纲。` },
      ],
      { ...common, models, temperature: 0.8, maxTokens, retries, timeoutMs: Math.min(timeoutMs, GLM_TIMEOUT), label: "大纲" },
    );
  let outline = null;
  const sameSet = OUTLINE_FAST.length === MODELS.text.length && OUTLINE_FAST.every((m, i) => m === MODELS.text[i]);
  for (const [models, wait, maxTokens] of [[OUTLINE_FAST, 40000, 6000], [MODELS.text, 90000, 12000]]) {
    if (!models.length || (models === MODELS.text && sameSet)) continue; // 两级是同一批模型时只问一次
    try {
      outline = await outlineAsk(models, wait, 1, maxTokens);
      break;
    } catch (e) {
      if (e.code === "aborted") throw e;
      console.warn(`大纲没拿到（${models.join(" / ")}），换下一组再问：${e.message}`);
    }
  }
  if (!outline?.cards?.length) outline = null;
  let title = clean(outline?.theme?.title, 40);
  if (!title || CLICHE.test(title)) {
    // 大纲起的主题落在套话上（「乐途时光」）：单独再要一个，要不到就将就
    try {
      const again = await chat(
        [{ role: "system", content: THEME_SYSTEM }, { role: "user", content: `年度亮点（JSON）：\n${JSON.stringify(brief)}\n\n用户补充的文字：${note || "（没有补充）"}\n\n封面短句：${(outline?.theme?.lines || []).join(" / ")}\n\n请给这套贺卡起年度主题。` }],
        { ...common, temperature: 1, maxTokens: 1500, retries: 0, timeoutMs: Math.min(30000, GLM_TIMEOUT), label: "主题" },
      );
      const alt = clean(again?.title, 40);
      if (alt && !CLICHE.test(alt)) title = alt;
    } catch (e) {
      if (e.code === "aborted") throw e;
    }
  }
  const biggest = (h) => Math.max(0, ...[...`${h.keyInfo} ${h.rawData}`.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))));
  const theme = {
    title,
    // 大纲没拿到时，封面短句用最大的三个「数字 + 单位」（「9842 分钟」「2412 公里」），不截半句话
    lines: (Array.isArray(outline?.theme?.lines) ? outline.theme.lines : highlights.map((h) => biggestFigure(h)).filter(Boolean).sort((x, y) => y.n - x.n).map((f) => `${f.text}${f.unit}`)).map((x) => clean(x, 20)).filter((x, i, a) => x.length >= 2 && a.indexOf(x) === i).slice(0, 3),
  };
  const plan = fillOutline(outlineCards(outline, { validIds, photoSet, photoOf, links, highlights }), highlights, photoOf);
  if (plan.length < 4) throw new GlmError("贺卡的大纲没有列出来，再试一次");
  const byId = new Map(highlights.map((h) => [h.id, h]));
  const written = await writeCards(plan, { theme, brief, photos: pics }, { ...common, highlights });
  const made = [];
  const bodies = new Set(); // 几张卡是分开写的，偶尔会用同一句话
  for (const { spec, card } of written) {
    const c = card && (spec.layout === "cover" ? card : groundCard(card, spec, byId));
    // 封面的短句以大纲为准（它看的是整套），单张那一步只负责收寄件人和开场的话
    if (c && spec.layout === "cover" && theme.lines.length >= 2) c.lines = theme.lines;
    if (c && Array.isArray(c.items) && c.items.filter((it) => (c.body || "").includes(it.label)).length >= 2) delete c.body; // 正文把榜单又逐条念了一遍
    if (c) {
      // 「以该句总结音乐存在感」这种是在说这张卡怎么写，不是写给人看的话
      if (META.test(c.body || "")) delete c.body;
      if (Array.isArray(c.lines)) c.lines = c.lines.filter((l) => !META.test(l));
    }
    if (c && c.layout === "quote") {
      // 纯文字卡：和这条亮点没有一个共同的词、也没带着它的数字的句子，是模型顺着封面的意思往下编的（「完成首次出国」）
      const text = spec.source.map((id) => byId.get(id)).filter(Boolean).map((h) => `${h.title} ${h.keyInfo} ${h.rawData}`).join(" ");
      c.lines = (c.lines || []).filter((l) => related(l, text));
      if (hasText(c.body) && !related(c.body, text)) delete c.body;
    }
    if (c && c.layout === "identity") {
      c.lines = theme.title ? [theme.title] : c.lines; // 主题就是年度身份的那句话，不再另写一句空话
      c.stats = diverseStats(spec.source.map((id) => byId.get(id)).filter(Boolean)) || c.stats;
      finishIdentity(c, highlights);
    }
    if (c && hasText(c.body)) {
      const key = c.body.replace(/[\s，。、；！？,.!?;:：·「」“”"']/g, "");
      if (bodies.has(key) && (hasText(c.title) || (c.lines || []).some(hasText))) delete c.body;
      else bodies.add(key);
    }
    const ok = c && presentable(c) && sanitizeCard(c, made.length, photoCount, validIds, photoSet);
    if (ok && !baseless(ok, links.length > 0)) made.push(ok);
  }
  const cards = pruneNumbers(made, corpus);
  // 年度身份是整套的收尾，没做出来（写坏了、数字对不上）就用亮点里每类最大的数现拼一张
  if (!cards.some((c) => c.layout === "identity")) {
    const stats = diverseStats(highlights);
    const { paper, ink, accent } = (plan[plan.length - 1] || {}).palette || PALETTES[0];
    if (stats) cards.push({ id: "c0", layout: "identity", chapter: "收尾", eyebrow: "年度身份", lines: theme.title ? [theme.title] : [], stats, ...identityFallback(highlights), source: [], palette: { paper, ink, accent }, tone: isDark({ paper }) ? "ink" : "paper" });
  }
  console.log(`[设计] 大纲 ${plan.length} 张，写成 ${made.length} 张，数字核对后剩 ${cards.length} 张`); // 只有数量，没有内容
  return { theme, cards };
}

// 小模型的「换一张」：换一种手里数据撑得起来的版式，把这张卡重写一遍（十秒左右）。封面和年度身份不换版式，只换写法
async function redoSmall(previous, o) {
  const whole = previous.layout === "cover" || previous.layout === "identity";
  const source = (Array.isArray(previous.source) ? previous.source : []).map(String).filter((id) => o.validIds.has(id));
  if (!source.length && !whole) throw new GlmError("这张卡找不到对应的亮点，没法换。可以在整理台里改文字，或者把这张去掉。");
  const text = JSON.stringify(o.highlights.filter((h) => source.includes(h.id)));
  const months = new Set(text.match(/\d{1,2}\s*月/g) || []).size;
  const pics = (Array.isArray(previous.photoIdx) ? previous.photoIdx : []).map(asInt).filter((n) => o.photoSet?.has(n));
  const feasible = { stat: /\d/.test(text), quote: true, tiles: true, photo: pics.length > 0, timeline: months >= 3 };
  const layouts = whole ? [previous.layout] : ["stat", "quote", "tiles", "photo", "timeline"].filter((l) => feasible[l] && l !== previous.layout).slice(0, 2);
  if (!layouts.length) throw new GlmError("这张卡没有可以换的版式。可以在整理台里改文字或配色。");
  const content = [previous.title, (Array.isArray(previous.lines) ? previous.lines : []).join("，"), previous.body].filter(Boolean).join("；");
  // 封面和年度身份另换一套配色（菜单里同深浅的下一套），看起来才像另一版
  const cur = PALETTES.find((p) => p.paper === previous.palette?.paper) || PALETTES[0];
  const same = PALETTES.filter((p) => isDark(p) === isDark(cur));
  const palette = whole ? same[(same.indexOf(cur) + 1) % same.length] : cur;
  const byId = new Map(o.highlights.map((h) => [h.id, h]));
  const brief = whole ? o.highlights.map((h) => ({ id: h.id, category: h.category, title: h.title, keyInfo: h.keyInfo, rawData: h.rawData })) : [];
  for (const layout of layouts) {
    const spec = { layout, chapter: String(previous.chapter || "生活切片").slice(0, 12), source: whole ? o.highlights.map((h) => h.id).slice(0, 8) : source, photoIdx: layout === "photo" ? pics.slice(0, 1) : undefined, palette, brief: layout === "identity" ? identityBrief(o.highlights) : undefined, idea: `${whole ? "换一种写法重做这一张" : "还是这些内容，换一种做法"}：${String(content).slice(0, 200)}` };
    const [{ card }] = await writeCards([spec], { theme: { title: "", lines: [] }, brief, photos: o.photos || [] }, { ...o, retries: 1, links: o.links, highlights: o.highlights, label: "换一张" });
    const grounded = card && (spec.layout === "cover" ? card : groundCard(card, spec, byId));
    if (grounded && layout === "identity") finishIdentity(grounded, o.highlights);
    const ok = grounded && presentable(grounded) && pruneNumbers([grounded], o.corpus)[0]; // 先去掉对不上原文的数据项，再看这张卡有没有内容，最后整张核对一遍数字
    if (ok) return sanitizeCard(ok, 0, o.photoCount, o.validIds, o.photoSet);
  }
  throw new GlmError("新方案没有做完整，再点一次「换一张」试试");
}

async function design(req, res) {
  const send = sse(res);
  // 注意：Node 读完请求体后 req 自己就会触发 close，不代表用户断开。要看的是响应是否在没写完时被关掉。
  const closed = { value: false };
  const ctrl = watchClose(res, closed);
  try {
    const body = await readJsonBody(req);
    const scope = body.scope === "card" ? "card" : "all";
    rateLimit(`design:${clientIp(req)}`, RATE.design);
    const highlights = Array.isArray(body.highlights) ? body.highlights : [];
    const photoCount = Number.isInteger(body.photoCount) ? body.photoCount : 0;
    const used = new Set(); // 这一轮实际用到的大模型，结果里如实带上
    const track = (m) => used.add(m);
    send({ e: "stage", stage: "design", label: scope === "card" ? "正在换一种设计……" : "正在为每一页做设计……" });

    if (!aiReady()) {
      await sleep(scope === "card" ? 700 : 2200);
      if (closed.value) return;
      const included = new Set(highlights.map((h) => h.id));
      if (scope === "card") {
        const prev = body.previous || {};
        const alt = DEMO_VARIANTS(prev, Number(body.variant || 0));
        return send({ e: "result", demo: true, data: { card: alt } });
      }
      const cards = DEMO_PLAN.cards.filter((c) => (c.source || []).every((id) => included.has(id)));
      return send({ e: "result", demo: true, data: { ...DEMO_PLAN, cards } });
    }

    // photos 由前端从识别结果里带过来：只有认出来的生活照片才能放进图片位
    const photos = Array.isArray(body.photos) ? body.photos : null;
    const photoSet = photos ? new Set(photos.map((p) => asInt(p?.index)).filter((n) => Number.isInteger(n) && n >= 0 && n < photoCount)) : null;
    const photoNote =
      photos == null
        ? `\n素材里有 ${photoCount} 张图片，photoIdx 从 0 开始，必须在 0 到 ${Math.max(0, photoCount - 1)} 之间。`
        : photoSet.size
          ? `\n素材里有 ${photoCount} 张图片。能放进图片位（photoIdx）的只有下面这些照片，序号从 0 开始；其余的都是截图，不要放进图片位：\n${JSON.stringify(photos)}`
          : "\n这次的素材里没有生活照片，全是截图。不要使用 photo、collage、editorial 版式，tiles 里也不要带 photoIdx。";
    // 本人选了别的年份时说清楚：卡片上的年份和落款跟着它，提示词示例里的「2026」按它理解
    const year = Number(body.year);
    const yearNote = Number.isInteger(year) && year >= 2000 && year <= 2100 && year !== 2026 ? `\n这份总结是 ${year} 年的：卡片上要写年份时一律写 ${year}，「明年的我」指 ${year + 1} 年。下面要求里示例中的「2026」请按 ${year} 理解。` : "";
    const user = `用户确认过的年度亮点（JSON）：\n${JSON.stringify(highlights)}\n\n跨平台关联（JSON，只能使用这里给出的）：\n${JSON.stringify(body.connections || [])}\n\n用户补充的文字：${body.note || "（没有补充）"}\n${photoNote}${yearNote}`;
    const validIds = new Set(highlights.map((h) => h.id));
    const hasLinks = Array.isArray(body.connections) && body.connections.some((c) => c && c.include !== false);
    const links = Array.isArray(body.connections) ? body.connections.filter((c) => c && c.include !== false).map((c) => ({ ...c, evidence: (Array.isArray(c.evidence) ? c.evidence : []).map(String).filter((id) => validIds.has(id)) })) : []; // 确认过的跨平台关联
    // factNumbers 是前端从识别结果里摘出的全部数字：亮点里没写、但截图上确实有的数（比如月度曲线），也算有出处
    const photoOf = new Map((photos || []).map((p) => [asInt(p.index), new Set((Array.isArray(p.highlights) ? p.highlights : []).map(String).filter((id) => validIds.has(id)))])); // 哪张照片连到了哪些亮点
    const corpus = { highlights, connections: body.connections || [], note: body.note, numbers: (Array.isArray(body.factNumbers) ? body.factNumbers : []).map(String).filter((s) => /^\d{1,12}(?:\.\d{1,4})?$/.test(s)) };
    // 设计是整套贺卡质量所在：glm-5.4 用 high 档（16 张素材约 45 秒；默认档要两分钟以上）
    const opts = { models: MODELS.text, maxTokens: 24000, effort: "high", think: thinkFor("both"), retries: 4, timeoutMs: Math.min(GLM_TIMEOUT + 90000, TOTAL_MS), onModel: track, signal: ctrl.signal, photoCount, validIds, photoSet, highlights, links, photos: photos || [], corpus };
    if (scope === "card") {
      const card = await redoCard(body.previous || {}, user, opts);
      if (closed.value) return;
      return send({ e: "result", demo: false, data: { card, modelsUsed: modelNames(used) } });
    }
    if (SMALL) {
      const { theme, cards } = await designByCard({ highlights, links, note: body.note, photos, photoSet, photoOf, photoCount, validIds, corpus, o: opts });
      if (closed.value) return;
      return send({ e: "result", demo: false, data: finishDesign(theme, cards, corpus, used) });
    }
    const data = await chat(
      [
        { role: "system", content: DESIGN_SYSTEM },
        { role: "user", content: user },
      ],
      { ...opts, temperature: 0.9, label: "设计" },
    );
    if (closed.value) return;
    const made = (Array.isArray(data?.cards) ? data.cards : []).map((c, i) => sanitizeCard(c, i, photoCount, validIds, photoSet));
    const cards = made.filter((c) => c && !baseless(c, hasLinks)).slice(0, 18);
    if (!cards.length) throw new GlmError(made.some(Boolean) ? "生成的贺卡都找不到亮点依据，再点一次「重试」" : "没有生成任何贺卡");
    send({ e: "result", demo: false, data: finishDesign(data?.theme || {}, cards, corpus, used) });
  } catch (e) {
    markAiDown(e);
    send({ e: "error", code: e.code || "failed", message: e.message || "设计过程出了点问题" });
  }
}

// 整理一套卡的顺序和编号：第一张一定是封面（模型没给就按主题补一张），打码后带上数字核对的结果
function finishDesign(theme, cards, corpus, used) {
  if (!cards.length) throw new GlmError("生成的贺卡都找不到亮点依据，再点一次「重试」");
  if (cards[0].layout !== "cover") cards.unshift({ id: "c0", chapter: "开场", layout: "cover", lines: SMALL && Array.isArray(theme?.lines) && theme.lines.length ? theme.lines : String(theme?.title || "2026").split(/[。！？\n]/).filter(Boolean).slice(0, 3), to: "明年的我", from: "这一年的我", source: [], palette: { paper: "#F3EEE4", ink: "#1B1A18", accent: "#D8402C" } });
  cards.forEach((c, i) => (c.id = `c${i + 1}`));
  const masked = maskObject({ theme, cards });
  return { ...masked, modelsUsed: modelNames(used), issues: unverifiedNumbers(masked.cards, corpus) };
}

// ---------- 入口 ----------
const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("请求无法解析");
  }
  if (req.method === "GET" && pathname === "/api/status") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    const debugIp = process.env.SHOW_CLIENT_IP === "1" ? { clientIp: clientIp(req) } : {}; // 排查限流时临时打开，只回显访客自己的 IP
    return res.end(JSON.stringify({ ok: true, ai: aiReady() ? "ok" : hasKey() ? "down" : "demo", model: MODEL, visionModel: MODELS.vision[0], models: MODELS, credit: credit(), limits: { maxImages: MAX_IMAGES, analyzePerHour: aiReady() ? RATE.analyze : RATE.analyzeDemo }, sampleCount: SAMPLE_IMAGES.length, sampleNote: SAMPLE_NOTE, ...debugIp }));
  }
  if (req.method === "POST" && pathname === "/api/analyze") {
    try {
      // 三道闸都在 try 里：任何一道拦下，都要给对方一个明确的答复，不能让请求挂着
      if (inflight >= MAX_INFLIGHT) throw new HttpError(429, "busy", "现在体验的人有点多，稍等几秒再试一次。");
      rateLimit(`analyze:${clientIp(req)}`, aiReady() ? RATE.analyze : RATE.analyzeDemo);
      if (aiReady()) dailyBudget();
    } catch (e) {
      res.writeHead(e.status, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ message: e.message, code: e.code }));
    }
    inflight++;
    return analyze(req, res).finally(() => inflight--);
  }
  if (req.method === "POST" && pathname === "/api/design") return design(req, res);
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res, pathname);
  res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("不支持的请求");
});

// 兜底：单个请求出问题不能把整个站点带崩。只记错误信息，不记请求内容
process.on("unhandledRejection", (e) => console.error("未处理的异步错误：", e?.message || e));
process.on("uncaughtException", (e) => console.error("未捕获的错误：", e?.message || e));

// 端口被占用之类的问题要让启动直接失败，而不是留下一个没在监听的进程
server.on("error", (e) => {
  console.error(`启动失败：${e.message}`);
  process.exit(1);
});
server.requestTimeout = 180000; // 给足慢网络上传的时间，但不让半截连接一直占着
server.headersTimeout = 60e3;
const MODEL_BASE = process.env.ZHIPU_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
server.listen(PORT, HOST, () => {
  console.log(`年度贺卡已启动：http://localhost:${PORT}  （${hasKey() ? `AI 在线 · ${credit().names}` : "演示模式 · 未配置 ZHIPU_API_KEY"}）`);
  if (hasKey() && !/^https:\/\//.test(MODEL_BASE)) console.warn("注意：ZHIPU_BASE_URL 不是 https，只适合本地联调，不要这样对外提供服务。");
  if (HOST !== "127.0.0.1" && HOST !== "localhost" && process.env.TRUST_PROXY !== "1") console.warn("提示：如果站点经过网关或反向代理，请设置 TRUST_PROXY=1，否则所有访客会共用一份限流名额。");
});
