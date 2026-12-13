// 隐私保护：模型返回的所有文字都会再过一遍这里的打码规则，不依赖模型自觉。
// 规则只动「像敏感信息」的字符串：手机号、身份证号、银行卡号、长订单号。

const RULES = [
  // 手机号：保留前 3 后 4
  { re: /(?<!\d)1[3-9]\d{9}(?!\d)/g, fn: (m) => `${m.slice(0, 3)}****${m.slice(-4)}` },
  // 身份证号（18 位，末位可能是 X）
  { re: /(?<![0-9A-Za-z])\d{17}[\dXx](?![0-9A-Za-z])/g, fn: () => "[身份证号已隐藏]" },
  // 银行卡号（16 到 19 位连续数字）
  { re: /(?<!\d)\d{16,19}(?!\d)/g, fn: () => "[银行卡号已隐藏]" },
  // 其它 12 位以上的连续数字，多半是订单号 / 流水号
  { re: /(?<![\d.,])\d{12,}(?![\d.])/g, fn: (m) => `${m.slice(0, 2)}****${m.slice(-2)}` },
  // 邮箱
  { re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, fn: (m) => `${m.slice(0, 2)}***@${m.split("@")[1]}` },
];

export function maskText(value) {
  if (typeof value !== "string") return value;
  let out = value;
  for (const { re, fn } of RULES) out = out.replace(re, fn);
  return out;
}

// 递归处理模型返回的整个对象；只改字符串，不动结构
export function maskObject(value, seen = new WeakSet()) {
  if (typeof value === "string") return maskText(value);
  if (Array.isArray(value)) return value.map((v) => maskObject(v, seen));
  if (value && typeof value === "object") {
    if (seen.has(value)) return value;
    seen.add(value);
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = maskObject(v, seen);
    return out;
  }
  return value;
}
