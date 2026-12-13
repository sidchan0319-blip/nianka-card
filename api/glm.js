// 智谱 GLM 的最小客户端：只用 Node 自带的 fetch，不引入任何依赖。
// API Key 只从环境变量读取，只存在于服务端。

const BASE = process.env.ZHIPU_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
export const MODEL = process.env.ZHIPU_MODEL || "glm-5.4";

export class GlmError extends Error {
  constructor(message, { status = 0, code = "", retryable = false } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export const hasKey = () => Boolean(process.env.ZHIPU_API_KEY);

// 从模型输出里稳妥地取出 JSON：容忍 ```json 围栏和前后多余的文字
export function extractJson(text) {
  if (text == null) throw new GlmError("模型没有返回内容");
  if (typeof text === "object") return text;
  let s = String(text).trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new GlmError("模型没有按要求返回结果，请再试一次");
  s = s.slice(a, b + 1);
  try {
    return JSON.parse(s);
  } catch {
    // 常见的小毛病：结尾多余的逗号
    try {
      return JSON.parse(s.replace(/,\s*([}\]])/g, "$1"));
    } catch {
      throw new GlmError("模型没有按要求返回结果，请再试一次");
    }
  }
}

export const TIMEOUT = Math.max(1000, Number(process.env.ZHIPU_TIMEOUT_MS || 150000));

const FRIENDLY = [
  [/401|令牌|api ?key|认证|unauthor/i, "智谱 API Key 无效或已过期，请检查服务端的 ZHIPU_API_KEY。"],
  [/429|1302|1305|限流|并发|频率/i, "智谱接口请求过于频繁，稍等几秒再试。"],
  [/1211|模型不存在|model.*not/i, `模型 ${MODEL} 不可用，请检查 ZHIPU_MODEL 配置。`],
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

async function once(messages, opts) {
  const { json, temperature, maxTokens, timeoutMs, fetchImpl, signal, effort } = opts;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const fired = signal ? AbortSignal.any([ctrl.signal, signal]) : ctrl.signal;
  const body = { model: MODEL, messages, temperature, max_tokens: maxTokens };
  if (json && process.env.ZHIPU_JSON_MODE !== "0") body.response_format = { type: "json_object" };
  // glm-5.4 始终思考、不能关闭，只能调档：reasoning_effort 取 low / high / max。环境变量可以整体覆盖
  const level = effort || process.env.ZHIPU_REASONING_EFFORT;
  if (level && ["low", "high", "max", "medium"].includes(level)) body.reasoning_effort = level;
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
  if (finish === "length") throw new GlmError("模型想到一半就被输出上限截断了。少传几张图再试一次；站点管理员可以调大服务端的输出上限。");
  if (!content) throw new GlmError(`模型没有返回正文${finish ? `（finish_reason: ${finish}）` : ""}`);
  return content;
}

// 调用一次对话。json=true 时要求模型只输出 JSON，并在这里解析好。
export async function chat(messages, { json = true, temperature = 0.7, maxTokens = 8192, timeoutMs = TIMEOUT, retries = 2, fetchImpl, signal, effort } = {}) {
  if (!hasKey()) throw new GlmError("服务端没有配置 ZHIPU_API_KEY", { code: "no_key" });
  let last;
  if (signal?.aborted) throw new GlmError("请求已取消", { code: "aborted" });
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const content = await once(messages, { json, temperature, maxTokens, timeoutMs, fetchImpl, effort, signal });
      return json ? extractJson(content) : content;
    } catch (e) {
      last = e;
      const transient = e.retryable || e.name === "AbortError";
      if (!transient || attempt === retries) break;
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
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
