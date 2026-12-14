// 智谱 GLM 的最小客户端：只用 Node 自带的 fetch，不引入任何依赖。
// API Key 只从环境变量读取，只存在于服务端。

const BASE = process.env.ZHIPU_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";

// 每一步能用的模型。环境变量里用逗号隔开可以写几个：前面的忙、超时或者返回了坏 JSON，就等一下再试，
// 试够了换下一个。没有单独设认图模型时，认图和整理、设计用同一串（glm-5.4 自己就能看图）。
const list = (value, fallback) => {
  const out = String(value ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return out.length ? out : fallback;
};
const TEXT = list(process.env.ZHIPU_MODEL, ["glm-5.4"]);
const VISION = list(process.env.ZHIPU_VISION_MODEL, TEXT);
export const MODELS = Object.freeze({ text: Object.freeze(TEXT), vision: Object.freeze(VISION) });
export const MODEL = TEXT[0]; // 整理和设计用的第一个模型

// glm-4.1v-thinking-flash → GLM-4.1V-Thinking-Flash
const TOKENS = { v: "V", thinking: "Thinking", flash: "Flash", plus: "Plus", air: "Air", max: "Max", mini: "Mini", long: "Long" };
export const prettyModel = (id) =>
  String(id || "")
    .replace(/^glm-/i, "")
    .split("-")
    .map((t) => TOKENS[t.toLowerCase()] || t.replace(/v$/i, "V"))
    .map((t) => (/^[A-Z0-9]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1)))
    .join("-");
// 5.x 是这套提示词原本针对的模型；其余的算小模型，要多叮嘱几句
const isSmall = (model) => !/^glm-5/.test(model);

export class GlmError extends Error {
  constructor(message, { status = 0, code = "", retryable = false } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export const hasKey = () => Boolean(process.env.ZHIPU_API_KEY);

// 字符串外第一个配平的对象；配不平或者没有就返回空
function balancedObject(s, from) {
  let depth = 0,
    instr = false,
    esc = false;
  for (let i = from; i < s.length; i++) {
    const ch = s[i];
    if (instr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') instr = false;
      continue;
    }
    if (ch === '"') instr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") {
      if (--depth === 0) return s.slice(from, i + 1);
    }
  }
  return "";
}

// 小模型的 JSON 常见的几种坏法，修补时不看内容，只看结构：
// ① 字符串没写完就接了下一个字段（"body": "……   "motif": "stamp"）：补上结尾和逗号
// ② 两个字符串之间漏了逗号（["h7"," "h20"]）：补上逗号
// ③ 字符串里带了真的换行、制表符：换成转义写法
// ④ JSON 里夹了 // 或者 /* */ 注释：去掉
function repairJson(s) {
  let out = "", instr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (instr) {
      if (esc) { esc = false; out += ch; continue; }
      if (ch === "\\") { esc = true; out += ch; continue; }
      if (ch === "\n") { out += "\\n"; continue; }
      if (ch === "\r") { out += "\\r"; continue; }
      if (ch === "\t") { out += "\\t"; continue; }
      if (ch === '"') {
        const next = s.slice(i + 1, i + 60);
        if (/^[ \t]*[A-Za-z_][\w-]*"\s*:/.test(next)) { out += '","'; continue; } // 这个引号是下一个字段名的开头，所以还在字符串里
        if (/^[ \t]*[A-Za-z_][\w-]*"/.test(next)) { out += '","'; continue; }
        instr = false;
      }
      out += ch;
      continue;
    }
    if (ch === '"') instr = true;
    else if (ch === "/" && s[i + 1] === "/") { while (i < s.length && s[i] !== "\n") i++; out += "\n"; continue; }
    else if (ch === "/" && s[i + 1] === "*") { i += 2; while (i < s.length && !(s[i] === "*" && s[i + 1] === "/")) i++; i++; continue; }
    out += ch;
  }
  return out;
}

// 从模型输出里稳妥地取出 JSON：容忍 ```json 围栏、</think> 标签、前后多余的文字、结尾多余的逗号，以及小模型的几种坏法（见 repairJson）
export function extractJson(text) {
  if (text == null) throw new GlmError("模型没有返回内容");
  if (typeof text === "object") return text;
  const bad = () => new GlmError("模型没有按要求返回结果，请再试一次", { code: "bad_json", retryable: true });
  let s = String(text).replace(/<\/?think>/gi, "").trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf("{");
  if (start < 0) throw bad();
  const end = s.lastIndexOf("}");
  // 小模型有时在 JSON 后面再写一段话，话里可能也有花括号：先取配平的那一段，不行再退回「首个 { 到最后一个 }」
  const first = balancedObject(s, start);
  for (const cand of [first, repairJson(first), s.slice(start, end + 1), repairJson(s.slice(start, end + 1))]) {
    if (!cand) continue;
    try {
      return JSON.parse(cand);
    } catch {
      // 常见的小毛病：结尾多余的逗号
      try {
        return JSON.parse(cand.replace(/,\s*([}\]])/g, "$1"));
      } catch {}
    }
  }
  throw bad();
}

export const TIMEOUT = Math.max(1000, Number(process.env.ZHIPU_TIMEOUT_MS || 150000));

const FRIENDLY = [
  [/401|令牌|api ?key|认证|unauthor/i, "智谱 API Key 无效或已过期，请检查服务端的 ZHIPU_API_KEY。"],
  [/429|1302|1303|1305|限流|并发|频率|访问量/i, "智谱那边现在有点忙，稍等几秒再试。"],
  [/1211|模型不存在|model.*not/i, "模型不可用，请检查服务端的 ZHIPU_MODEL、ZHIPU_VISION_MODEL 配置。"],
  [/content.?filter|敏感|1301/i, "内容没有通过模型的安全检查，换一些素材再试。"],
];
// 额度不足：给访客看的话不提后台怎么充值，具体怎么办记在服务端日志里
export const ARREARS_MESSAGE = "AI 的额度暂时用完了，过一会儿再来试试。";
export const ARREARS_DETAIL = "智谱账户额度不足或没有可用的资源包（错误码 1113）。请到智谱开放平台充值或领取资源包。";

function friendly(err, bodyText) {
  const text = `${err.code ?? ""} ${err.message} ${bodyText || ""}`;
  // 先认错误码再看文字：额度不足（1113）返回的状态码也是 429，不能报成「请求过于频繁」
  if (String(err.code) === "1113" || /1113|余额|欠费|arrear/i.test(text)) return new GlmError(ARREARS_MESSAGE, { status: err.status, code: "1113", retryable: false });
  // 其余限流（429）仍然可以等一下重试，所以 retryable 照原样带过去
  for (const [re, msg] of FRIENDLY) if (re.test(`${err.message} ${bodyText || ""}`)) return new GlmError(msg, { status: err.status, code: err.code, retryable: err.retryable });
  return err;
}

// 开关思考的参数各系列不一样：5.x 关不掉，只能用 reasoning_effort 调档；4.5 以后的用 thinking；
// 名字里带 thinking 的关不掉；更早的没有这个参数
function tune(model, { effort, think }) {
  if (/^glm-5/.test(model)) {
    const level = effort || process.env.ZHIPU_REASONING_EFFORT;
    return ["low", "medium", "high", "max"].includes(level) ? { reasoning_effort: level } : {};
  }
  if (typeof think === "boolean" && /^glm-4\.[5-9]/.test(model) && !/thinking/.test(model)) return { thinking: { type: think ? "enabled" : "disabled" } };
  return {};
}

async function once(model, messages, opts) {
  const { json, temperature, maxTokens, timeoutMs, fetchImpl, signal, effort, think, smallNote, noThinking, capped, label } = opts;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const fired = signal ? AbortSignal.any([ctrl.signal, signal]) : ctrl.signal;
  // 小模型多叮嘱几句（比如别照抄示例里的数字）；5.x 不加
  const chat = isSmall(model) && smallNote ? messages.map((m, i) => (i === 0 && m.role === "system" ? { ...m, content: `${m.content}\n\n${smallNote}` } : m)) : messages;
  const body = { model, messages: chat, temperature, max_tokens: maxTokens, ...(noThinking ? {} : tune(model, { effort, think })) };
  if (json && process.env.ZHIPU_JSON_MODE !== "0") body.response_format = { type: "json_object" };
  const t0 = Date.now();
  let res;
  try {
    res = await (fetchImpl || fetch)(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.ZHIPU_API_KEY}` },
      body: JSON.stringify(body),
      signal: fired,
    });
  } catch (e) {
    clearTimeout(timer);
    if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
    throw new GlmError(e.name === "AbortError" ? "智谱接口响应超时" : `连接智谱接口失败：${e.message}`, { retryable: e.name !== "AbortError" });
  }
  clearTimeout(timer);
  const text = await res.text().catch((e) => {
    if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
    throw new GlmError(`读取智谱接口的返回失败：${e.message}`, { retryable: true });
  });
  if (!res.ok) {
    let code = "", message = text.slice(0, 300);
    try {
      const j = JSON.parse(text);
      code = String(j?.error?.code ?? "");
      message = j?.error?.message || message;
    } catch {
      /* 非 JSON 错误体，保留原文 */
    }
    // 个别模型不认 thinking 参数：去掉它立刻重试一次，不算这次失败
    if (res.status === 400 && body.thinking && !noThinking) return once(model, messages, { ...opts, noThinking: true });
    // 这个模型的输出上限比我们要的小（接口会在说明里写明上限）：按它的上限立刻重试一次
    const cap = res.status === 400 && String(code) === "1210" ? Number((message.match(/\[1\s*,\s*(\d+)\]/) || [])[1]) : 0;
    if (cap >= 1024 && cap < maxTokens && !capped) return once(model, messages, { ...opts, maxTokens: cap, capped: true });
    // 只记状态码、错误码和接口自己的说明，不记请求内容
    console.warn(`智谱接口返回 ${res.status}${code ? `（错误码 ${code}）` : ""}：${String(message).slice(0, 200)}`);
    if (code === "1113") console.warn(ARREARS_DETAIL);
    throw friendly(new GlmError(`智谱接口返回 ${res.status}：${message}`, { status: res.status, code, retryable: res.status === 429 || res.status >= 500 }), text);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new GlmError("智谱接口返回了无法解析的内容", { retryable: true });
  }
  const content = data?.choices?.[0]?.message?.content;
  const finish = data?.choices?.[0]?.finish_reason;
  const u = data?.usage;
  console.log(`[模型] ${label ? `${label} ` : ""}${model} ${Date.now() - t0}ms${u ? ` · 输入 ${u.prompt_tokens} · 输出 ${u.completion_tokens}` : ""}`); // 只有步骤、模型和用量，没有内容
  if (finish === "length") throw new GlmError("模型的输出被上限截断了，少传几张图再试一次；站点管理员可以调大服务端的输出上限。", { code: "too_long", retryable: true }); // 换下一个模型也许就够了
  if (!content) throw new GlmError(`模型没有返回正文${finish ? `（finish_reason: ${finish}）` : ""}`);
  return content;
}

// 调用一次对话（内部会换模型、重试）。json=true 时要求模型只输出 JSON，并在这里解析好。
// models 可以是一个模型名，也可以是几个（前面的不行换后面的）；think 只对 4.5 以后的非 thinking 模型起作用
export async function chat(messages, { models = MODELS.text, json = true, temperature = 0.7, maxTokens = 8192, timeoutMs = TIMEOUT, retries = 2, fetchImpl, signal, effort, think, smallNote = "", onModel, label = "" } = {}) {
  if (!hasKey()) throw new GlmError("服务端没有配置 ZHIPU_API_KEY", { code: "no_key" });
  const candidates = (Array.isArray(models) ? models : [models]).map((m) => String(m || "").trim().toLowerCase()).filter(Boolean);
  if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
  let last;
  for (const model of candidates) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const content = await once(model, messages, { json, temperature, maxTokens, timeoutMs, fetchImpl, signal, effort, think, smallNote, label });
        const out = json ? extractJson(content) : content;
        onModel?.(model); // 确实是这个模型做出来的才上报，结果里如实带上
        return out;
      } catch (e) {
        last = e;
        if (e.code === "aborted") throw e;
        // 密钥、余额、内容被拦：换哪个模型都一样，直接报。模型名不对、输出上限不够、或者等了很久没回音，就换下一个
        const swap = String(e.code) === "1211" || e.code === "too_long" || e.message.includes("超时");
        if (!e.retryable && !swap) throw e;
        if (attempt === retries || swap) break; // 这个模型试够了，换下一个
        console.warn(`[重试] ${label ? `${label} ` : ""}${model}：${e.code || e.status || ""} ${String(e.message).slice(0, 60)}`); // 只记原因，不记内容
        // 被限流时多等一会儿，再带一点随机，免得大家同时重试
        const base = e.status === 429 ? 2600 : 900;
        await new Promise((r) => setTimeout(r, base * (attempt + 1) + Math.random() * 700));
        if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
      }
    }
  }
  throw last;
}

// 把浏览器上传的 data URL 变成模型能读的多模态消息
export function imagePart(dataUrl) {
  return { type: "image_url", image_url: { url: dataUrl } };
}
export const textPart = (text) => ({ type: "text", text });

// 简单并发池：按顺序开工，完成一个补一个
export async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
