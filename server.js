#!/usr/bin/env node
// 《给自己的年度贺卡》服务端：静态站点 + 三个接口，零依赖，Node 20 以上直接运行。
//
//   node server.js
//
// 环境变量：
//   PORT              端口，默认 3000
//   HOST              监听地址，默认 0.0.0.0
//   ZHIPU_API_KEY     智谱开放平台的 API Key。没有它时站点进入「演示模式」，只能体验内置示例。
//   ZHIPU_MODEL       模型名，默认 glm-5.4
//   ZHIPU_BASE_URL    接口地址，默认 https://open.bigmodel.cn/api/paas/v4
//   ZHIPU_CONCURRENCY 同时识别几张图，默认 3
//   ZHIPU_REASONING_EFFORT  可选，整体覆盖思考档位（low / high / max）。默认按步骤选：识别和整理用 low，设计用 high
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
import { chat, hasKey, imagePart, textPart, pool, MODEL, GlmError, TIMEOUT as GLM_TIMEOUT } from "./api/glm.js";
import { maskObject } from "./api/privacy.js";
import { RECOGNIZE_SYSTEM, INTEGRATE_SYSTEM, DESIGN_SYSTEM, REDO_SYSTEM } from "./api/prompts.js";
import { SAMPLE_IMAGES, SAMPLE_NOTE, DEMO_RECOGNITION, DEMO_ANALYSIS, DEMO_PLAN, DEMO_VARIANTS } from "./shared/demo-data.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const MAX_IMAGES = Number(process.env.MAX_IMAGES || 30);
const MAX_BODY = Number(process.env.MAX_BODY_MB || 72) * 1024 * 1024;
const MAX_DATA_URL = 5 * 1024 * 1024;
const CONCURRENCY = Math.max(1, Number(process.env.ZHIPU_CONCURRENCY || 3));
const RATE = {
  analyze: Number(process.env.RATE_ANALYZE_PER_HOUR || 8), // 接入了真实模型时，每个 IP 每小时的分析次数
  analyzeDemo: Number(process.env.RATE_ANALYZE_DEMO_PER_HOUR || 60),
  design: Number(process.env.RATE_DESIGN_PER_HOUR || 60),
};

// ---------- 静态站点 ----------
const PUBLIC = [/^\/$/, /^\/index\.html$/, /^\/src\/[\w.-]+\.(js|css)$/, /^\/assets\/[\w./-]+\.(jpg|png|svg|webp|woff2|json|ico)$/, /^\/vendor\/modern-screenshot\/index\.mjs$/, /^\/shared\/demo-data\.js$/];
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
    const started = Date.now(); // { name, message }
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
          { temperature: 0.2, maxTokens: 4000, effort: "low", signal: ctrl.signal }, // 认图是读数，不需要长思考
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
    const integrated = await chat(
      [
        { role: "system", content: INTEGRATE_SYSTEM },
        {
          role: "user",
          content: `以下是 ${ok.length} 张素材的识别结果（JSON）：\n${JSON.stringify(ok)}\n\n用户补充的文字：${note || "（没有补充）"}\n\n请整理成年度亮点。`,
        },
      ],
      // 思考的 token 也算在 max_tokens 里：默认档整理一次要用一万多，所以给足上限，并用 low 档换速度
      { temperature: 0.5, maxTokens: 16000, effort: "low", timeoutMs: Math.max(5000, Math.min(GLM_TIMEOUT, TOTAL_MS + 45000 - (Date.now() - started))), signal: ctrl.signal },
    );
    if (closed.value) return;
    // 图片序号用的是原始序号，所以校验范围按总数算，而不是按识别成功的张数
    const result = sanitizeAnalysis(integrated, images.length);
    if (failed.length) {
      const names = failed.slice(0, 3).map((f) => f.name).join("、") + (failed.length > 3 ? " 等" : "");
      result.warnings.unshift(failed.some((f) => f.late) ? `为了保证速度，有 ${failed.length} 张图片没来得及识别，这次没有用上：${names}。` : `有 ${failed.length} 张图片没能识别，这次没有用上：${names}。`);
    }
    send({ e: "result", demo: false, data: maskObject({ ...result, items: ok }) });
  } catch (e) {
    markAiDown(e);
    send({ e: "error", code: e.code || "failed", message: e.message || "识别过程出了点问题" });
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
function unverifiedNumbers(cards, corpus) {
  const allowed = new Set((JSON.stringify(corpus).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(normNum));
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
    const user = `用户确认过的年度亮点（JSON）：\n${JSON.stringify(highlights)}\n\n跨平台关联（JSON，只能使用这里给出的）：\n${JSON.stringify(body.connections || [])}\n\n用户补充的文字：${body.note || "（没有补充）"}\n${photoNote}`;
    const data = await chat(
      [
        { role: "system", content: scope === "card" ? REDO_SYSTEM : DESIGN_SYSTEM },
        { role: "user", content: scope === "card" ? `${user}\n\n这是需要重做的那张卡，它用到的数字和事实必须原样保留：\n${JSON.stringify(body.previous || {})}` : user },
      ],
      // 设计是整套贺卡质量所在，用 high 档（16 张素材约 45 秒；默认档要两分钟以上）
      { temperature: scope === "card" ? 1 : 0.9, maxTokens: 24000, effort: "high", timeoutMs: Math.min(GLM_TIMEOUT + 90000, TOTAL_MS), signal: ctrl.signal },
    );
    if (closed.value) return;
    const validIds = new Set(highlights.map((h) => h.id));
    if (scope === "card") {
      const card = sanitizeCard(data.card || data, 0, photoCount, validIds, photoSet);
      if (!card) throw new GlmError("新方案没有做完整，再点一次「换一张」试试");
      return send({ e: "result", demo: false, data: { card } });
    }
    const cards = (Array.isArray(data?.cards) ? data.cards : []).map((c, i) => sanitizeCard(c, i, photoCount, validIds, photoSet)).filter(Boolean).slice(0, 18);
    if (!cards.length) throw new GlmError("没有生成任何贺卡");
    if (cards[0].layout !== "cover") cards.unshift({ id: "c0", chapter: "开场", layout: "cover", lines: String(data?.theme?.title || "2026").split(/[。！？\n]/).filter(Boolean).slice(0, 3), to: "明年的我", from: "这一年的我", source: [], palette: { paper: "#F3EEE4", ink: "#1B1A18", accent: "#D8402C" } });
    cards.forEach((c, i) => (c.id = `c${i + 1}`));
    // factNumbers 是前端从识别结果里摘出的全部数字：亮点里没写、但截图上确实有的数（比如月度曲线），也算有出处
    const factNumbers = (Array.isArray(body.factNumbers) ? body.factNumbers : []).map(String).filter((s) => /^\d{1,12}(?:\.\d{1,4})?$/.test(s));
    const masked = maskObject({ theme: data.theme || {}, cards });
    send({ e: "result", demo: false, data: { ...masked, issues: unverifiedNumbers(masked.cards, { highlights, connections: body.connections || [], note: body.note, numbers: factNumbers }) } });
  } catch (e) {
    markAiDown(e);
    send({ e: "error", code: e.code || "failed", message: e.message || "设计过程出了点问题" });
  }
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
    return res.end(JSON.stringify({ ok: true, ai: aiReady() ? "ok" : hasKey() ? "down" : "demo", model: MODEL, limits: { maxImages: MAX_IMAGES, analyzePerHour: aiReady() ? RATE.analyze : RATE.analyzeDemo }, sampleCount: SAMPLE_IMAGES.length, sampleNote: SAMPLE_NOTE, ...debugIp }));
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
  console.log(`年度贺卡已启动：http://localhost:${PORT}  （${hasKey() ? `AI 在线 · ${MODEL}` : "演示模式 · 未配置 ZHIPU_API_KEY"}）`);
  if (hasKey() && !/^https:\/\//.test(MODEL_BASE)) console.warn("注意：ZHIPU_BASE_URL 不是 https，只适合本地联调，不要这样对外提供服务。");
  if (HOST !== "127.0.0.1" && HOST !== "localhost" && process.env.TRUST_PROXY !== "1") console.warn("提示：如果站点经过网关或反向代理，请设置 TRUST_PROXY=1，否则所有访客会共用一份限流名额。");
});
