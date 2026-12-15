// 假的智谱接口：返回格式与 open.bigmodel.cn 的 chat/completions 一致，用来在没有 Key 的情况下把「真实模式」跑通。
//   node mock-glm.mjs  (默认监听 127.0.0.1:7070)
//   POST /_mode  {"mode":"ok"}     切换行为
//   GET  /_log                     收到的请求摘要
//   POST /_log  {"reset":true}     清空
// 模式：
//   ok       正常返回（结果里故意夹带手机号、邮箱、越界序号、没出处的数字，用来验证服务端的打码和校验）
//   auth     401 令牌无效
//   arrears  200 以外的 400 + 1113 余额不足
//   busy     前两次 429，之后正常（验证重试）
//   garbage  识别结果不是 JSON
//   hang     不回应（验证超时）
//   slow     每次识别 2.5 秒（验证进度、心跳、中途离开）
//   flaky    认到第 3 张时断开连接（验证重试）
//   v4       给 V4 验收用：第 2 张当成网易云、第 3 张当成微信读书，整理结果里多两条对不上的总数、一对同月的转折、一首两家都记了的歌
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT || 7070);
let mode = "ok";
let busyLeft = 2;
let flakyLeft = 1;
const log = [];

const send = (res, status, obj) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
};
const reply = (res, content) => send(res, 200, { id: "mock", created: Math.floor(Date.now() / 1000), model: "glm-5.4", choices: [{ index: 0, type: "message", finish_reason: "stop", message: { role: "assistant", content, reasoning_content: null } }], usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } });

const fact = (label, value, unit = null, raw = "") => ({ label, value, unit, raw: raw || `${label} ${value}${unit || ""}` });

// v4 模式下换掉第 2、3 张的平台，并给悦跑圈补一个 6 月
function recognition(idx, name) {
  if (mode === "v4") {
    if (idx === 1)
      return { index: idx, type: "app_report", platform: "网易云音乐", category: "音乐", period: "2026 年度听歌报告", partial: false,
        facts: [fact("全年听歌分钟", 8930, "分钟"), fact("听过歌曲", 990, "首")], months: [], items: [{ label: "《New Boy》", sub: "网易云", value: 96, unit: "次" }], places: [], subject: null, usage: null, summary: "网易云音乐年度听歌报告", sensitiveRegions: [] };
    if (idx === 2)
      return { index: idx, type: "app_report", platform: "微信读书", category: "阅读", period: "2026 年度阅读报告", partial: false,
        facts: [fact("全年阅读", 312, "小时")], months: [{ m: 6, value: 46, unit: "小时" }], items: [], places: [], subject: null, usage: null, summary: "微信读书年度阅读报告", sensitiveRegions: [] };
  }
  const r = recognitionBase(idx, name);
  if (mode === "v4" && idx === 3) r.months = [{ m: 6, value: 12, unit: "公里" }];
  return r;
}

function recognitionBase(idx, name) {
  const photos = {
    2: { subject: "洱海边的木栈道，清晨，水面有雾", usage: "full", months: [{ m: 4, value: 1, unit: "次" }], summary: "4 月在大理洱海拍的照片" },
    4: { subject: "夜跑的人影，逆光", usage: "thumb", months: [{ m: 10, value: 1, unit: "次" }], summary: "跑步的剪影" },
  };
  if (photos[idx])
    return { index: idx, type: "photo", platform: null, category: "旅行", period: "未注明", partial: false, facts: [], months: photos[idx].months, items: [], places: [], subject: photos[idx].subject, usage: photos[idx].usage, summary: photos[idx].summary, sensitiveRegions: [] };
  if (idx === 0)
    return {
      index: idx, type: "app_report", platform: "声浪音乐", category: "音乐", period: "2026 年度听歌报告", partial: false,
      facts: [fact("全年听歌分钟", 9842, "分钟"), fact("听过歌曲", 1026, "首"), fact("听了 312 天", 312, "天")],
      months: Array.from({ length: 12 }, (_, i) => ({ m: i + 1, value: [520, 610, 700, 760, 820, 790, 900, 1010, 980, 1120, 790, 842][i], unit: "分钟" })),
      items: [{ label: "《春日影》", sub: "循环最多", value: 183, unit: "次" }, { label: "《New Boy》", sub: null, value: 141, unit: "次" }, { label: "《山海》", sub: null, value: 122, unit: "次" }],
      places: [], subject: null, usage: null, summary: "年度听歌报告首页",
      sensitiveRegions: [{ x: 0.08, y: 0.02, w: 0.5, h: 0.025, type: "手机号" }],
    };
  if (idx === 3)
    return {
      index: idx, type: "app_report", platform: "悦跑圈", category: "运动", period: "2026 年度跑步报告", partial: true,
      facts: [fact("全年跑步", 386.2, "公里"), fact("跑步次数", 92, "次"), { label: "客服电话", value: "13812345678", unit: null, raw: "客服 13812345678" }],
      months: [], items: [], places: [], subject: null, usage: null, summary: "年度跑步报告（统计到 12 月 10 日）",
      sensitiveRegions: [{ x: 0.1, y: 0.93, w: 0.7, h: 0.03, type: "手机号" }],
    };
  return { index: idx, type: "other", platform: null, category: "其他", period: "未注明", partial: false, facts: [], months: [], items: [], places: [], subject: null, usage: null, summary: `第 ${idx} 张图`, sensitiveRegions: [] };
}

const INTEGRATED = {
  highlights: [
    { id: "h1", category: "音乐", title: "全年听了 9,842 分钟", keyInfo: "9,842 分钟 · 1,026 首 · 312 天", rawData: "全年听歌分钟 9842；听过歌曲 1026", sourceImages: [0], copy: "这一年，你戴着耳机走了很远。", standalone: true, issues: [] },
    { id: "h2", category: "运动", title: "跑了 386.2 公里", keyInfo: "386.2 公里 · 92 次", rawData: "全年跑步 386.2 公里；跑步次数 92", sourceImages: [3], copy: "双脚替你记下了这笔账。", standalone: true, issues: ["报告只统计到 12 月 10 日，不是全年"] },
    { id: "h3", category: "旅行", title: "4 月去了一趟大理", keyInfo: "洱海 · 住了 4 天", rawData: "照片：洱海边的木栈道", sourceImages: [2], copy: "那天的洱海有雾。", standalone: true, issues: [] },
    { id: "h4", category: "运动", title: "10 月在青岛跑了半马", keyInfo: "21.1 公里 · 用时 2:18:40", rawData: "用户补充", sourceImages: [4], copy: "人生第一个半马，在青岛的海边跑完。", standalone: true, issues: ["来自你的补充，已对应到一张照片，请确认是不是这一张"] },
    { id: "h5", category: "其他", title: "没有出处的一条", keyInfo: "联系邮箱 someone@example.com", rawData: "无", sourceImages: [], copy: "不该出现在贺卡里。", standalone: false, issues: [] },
    { id: "h6", category: "音乐", title: "越界序号应被丢弃", keyInfo: "无", rawData: "无", sourceImages: [0, 99], copy: "来源只保留第 1 张。", standalone: false, issues: [] },
  ],
  connections: [{ id: "c1", title: "听歌最多的月份，也是跑量最大的月份", evidence: ["h1", "h2", "h99"], detail: "10 月的听歌时长和跑步公里数都是全年最高。", caution: "只是时间上的重合，不一定是谁导致了谁。" }],
  timeline: [{ month: 4, text: "大理，住了 4 天", sourceImages: [2] }, { month: 13, text: "月份越界", sourceImages: [2] }],
  warnings: ["有两份报告的统计周期不完整，贺卡上会注明。"],
  photoLinks: [{ image: 2, highlight: "h3", reason: "用户说那张湖是 4 月在大理拍的" }],
};

// v4 验收用的整理结果：原来的都留着，再加对不上的听歌总数（两家平台）、同月的一对转折、两家都记了的《New Boy》
const V4_EXTRA = [
  { id: "h9", category: "音乐", title: "全年听了 8,930 分钟", keyInfo: "8,930 分钟 · 990 首", rawData: "全年听歌分钟 8930；听过歌曲 990", sourceImages: [1], copy: "", standalone: true, issues: [] },
  { id: "h7", category: "运动", title: "6 月跑得最少", keyInfo: "12 公里 · 全年最低", rawData: "6 月 12 公里，全年最低", sourceImages: [3], copy: "", standalone: true, issues: [] },
  { id: "h8", category: "阅读", title: "6 月读得最多", keyInfo: "46 小时 · 全年最高", rawData: "6 月 46 小时，全年最高", sourceImages: [2], copy: "", standalone: true, issues: [] },
  { id: "h10", category: "音乐", title: "《New Boy》听了 141 次", keyInfo: "声浪音乐 · 循环第二多", rawData: "《New Boy》 141 次", sourceImages: [0], copy: "", standalone: true, issues: [] },
  { id: "h11", category: "音乐", title: "《New Boy》也在年度歌单里", keyInfo: "网易云音乐 · 96 次", rawData: "《New Boy》 96 次", sourceImages: [1], copy: "", standalone: true, issues: [] },
];
const INTEGRATED_V4 = { ...INTEGRATED, highlights: [...INTEGRATED.highlights, ...V4_EXTRA] };

const P = { paper: "#F3EEE4", ink: "#1B1A18", accent: "#D8402C" };
const R = { paper: "#161311", ink: "#F6F1E8", accent: "#E0342A" };
const DESIGN = {
  theme: { title: "把日子过成了路线图", lines: ["把日子", "过成了路线图"] },
  cards: [
    { id: "c1", chapter: "生活切片", layout: "stat", number: "9842", unit: "分钟", title: "全年听了\n9,842 分钟", body: "1,026 首歌，312 天。", motif: "rules", tone: "paper", align: "left", palette: P, source: ["h1"], sourceLabel: "你的 2026 年度听歌报告", footnote: "数据来自 1 月至 12 月" },
    { id: "c2", chapter: "生活切片", layout: "ranking", title: "你最常回到这几首", items: [{ label: "《春日影》", sub: "循环最多", value: 183 }, { label: "《New Boy》", sub: null, value: 141 }, { label: "《山海》", sub: null, value: 122 }], unit: "次", body: "前三名加起来听了 446 次。", motif: "none", tone: "paper", align: "left", palette: P, source: ["h1"], sourceLabel: "你的 2026 年度听歌报告" },
    { id: "c3", chapter: "生活切片", layout: "timeline", title: "每个月都有背景音", months: Array.from({ length: 12 }, (_, i) => ({ m: i + 1, value: [520, 610, 700, 760, 820, 790, 900, 1010, 980, 1120, 790, 842][i] })), unit: "分钟", hot: 10, note: "10 月听得最多", body: "12 个月，月月都有歌。", motif: "none", tone: "paper", align: "left", palette: P, source: ["h1"], sourceLabel: "你的 2026 年度听歌报告" },
    { id: "c4", chapter: "生活切片", layout: "route", title: "这一年的路线", home: { name: "北京", lat: "39.9", lng: "116.4" }, places: [{ name: "大理", lat: "25.6", lng: "100.27", tag: "04 月", note: "住了 4 天" }, { name: "青岛", lat: "36.07", lng: "120.38", tag: "10 月", note: "跑了半马" }], body: "两座城市，两种理由。", motif: "grid", tone: "ink", align: "left", palette: R, source: ["h3", "h4"], sourceLabel: "你的照片与补充" },
    { id: "c5", chapter: "生活切片", layout: "photo", photoIdx: [3], chip: "10 月 · 青岛", title: "海边的半马", body: "21.1 公里，2:18:40。", motif: "none", tone: "ink", align: "left", palette: R, source: ["h4"], sourceLabel: "你的补充" },
    { id: "c6", chapter: "生活切片", layout: "photo", photoIdx: [2], chip: "04 月 · 大理", title: "洱海有雾", body: "住了 4 天。", motif: "none", tone: "paper", align: "left", palette: { paper: "#0E1B2B", ink: "#F4EEE3", accent: "#F0A24B" }, source: ["h3"], sourceLabel: "你的照片" },
    { id: "c7", chapter: "生活切片", layout: "collage", photoIdx: [2, 4], eyebrow: "两个瞬间", title: "湖和夜跑", body: "相隔半年。", captions: ["04 月 · 大理", "10 月 · 青岛"], motif: "none", tone: "paper", align: "left", palette: P, source: ["h3", "h4"], sourceLabel: "你的照片" },
    { id: "c8", chapter: "生活切片", layout: "editorial", photoIdx: [0], eyebrow: "不该出现", title: "截图被当成照片", body: "这张应被丢弃。", aside: "无", motif: "none", tone: "paper", align: "left", palette: P, source: ["h1"], sourceLabel: "无" },
    { id: "c9", chapter: "高光", layout: "quote", eyebrow: "高光", lines: ["人生第一个半马，", "在青岛的海边跑完。"], body: "21.1 公里 · 2:18:40。客服电话 13812345678。", motif: "stamp", tone: "paper", align: "center", palette: P, source: ["h4"], sourceLabel: "你的补充" },
    { id: "c10", chapter: "隐藏发现", layout: "split", eyebrow: "两次重合", blocks: [{ k: "听歌", title: "10 月听得最多", body: "1,120 分钟" }, { k: "跑步", title: "10 月跑得最多", body: "公里数全年最高" }], body: "只是时间上的重合，不一定是谁导致了谁。", motif: "dots", tone: "ink", align: "left", palette: R, source: ["h1", "h2"], sourceLabel: "跨平台关联" },
    { id: "c11", chapter: "收尾", layout: "tiles", eyebrow: "年度图鉴", title: "四个数字", tiles: [{ k: "听歌分钟", v: "9,842", photoIdx: 0 }, { k: "跑步公里", v: "386.2", photoIdx: 2 }, { k: "城市", v: "2" }, { k: "出发", v: "88888" }], body: "联系 test@example.com。", motif: "none", tone: "paper", align: "left", palette: P, source: ["h1", "h2"], sourceLabel: "你的年度报告" },
    { id: "c12", chapter: "收尾", layout: "identity", eyebrow: "你的 2026 年度身份", lines: ["把日子", "过成路线图的人"], stats: [{ v: "9,842", u: "分钟", k: "听歌" }, { v: "386.2", u: "公里", k: "跑步" }, { v: "2", u: "座", k: "城市" }, { v: "777", u: "次", k: "没有出处" }], keywords: ["在路上", "有背景音"], body: "明年继续。", motif: "none", tone: "paper", align: "center", palette: P, source: ["h1", "h2"], sourceLabel: "你的年度报告" },
  ],
};

const REDO = { id: "c9", chapter: "高光", layout: "editorial", photoIdx: [4], eyebrow: "重做之后", title: "海边的半马", body: "21.1 公里，2:18:40。", aside: "人生第一个", motif: "none", tone: "ink", align: "center", palette: R, source: ["h4"], sourceLabel: "你的补充" };

function pick(body) {
  const sys = body.messages?.[0]?.content || "";
  const user = body.messages?.[1]?.content;
  if (typeof sys !== "string") return { kind: "?" };
  if (sys.includes("素材识别引擎")) return { kind: "recognize", user };
  if (sys.includes("整理编辑")) return { kind: "integrate", user };
  if (sys.includes("只重做这一张")) return { kind: "redo", user };
  if (sys.includes("请先为整套贺卡列大纲")) return { kind: "outline", user }; // 小模型的设计拆成了两步
  if (sys.includes("现在只做其中一张卡")) return { kind: "card", user };
  return { kind: "design", user };
}

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    const raw = Buffer.concat(chunks).toString("utf8");
    if (url.pathname === "/_mode") {
      mode = JSON.parse(raw || "{}").mode || "ok";
      busyLeft = 2;
      flakyLeft = 1;
      return send(res, 200, { mode });
    }
    if (url.pathname === "/_log") {
      if (req.method === "POST") log.length = 0;
      return send(res, 200, { mode, n: log.length, log });
    }
    if (!url.pathname.endsWith("/chat/completions")) return send(res, 404, { error: { code: "404", message: "not found " + url.pathname } });
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return send(res, 400, { error: { code: "400", message: "bad json" } });
    }
    const { kind, user } = pick(body);
    const parts = Array.isArray(user) ? user : [];
    const img = parts.filter((p) => p?.type === "image_url").map((p) => p.image_url?.url || "");
    const text = parts.find((p) => p?.type === "text")?.text || (typeof user === "string" ? user : "");
    const m = /图片序号 (\d+)/.exec(text);
    const entry = { kind, model: body.model, auth: req.headers.authorization, json: body.response_format, thinking: body.thinking, effort: body.reasoning_effort, maxTokens: body.max_tokens, temperature: body.temperature, images: img.map((u) => u.length), idx: m ? Number(m[1]) : null, smallImage: img.some((u) => u.length < 400), hasPrev: typeof text === "string" ? text.includes("必须原样保留") : false, prevHasNumber: typeof text === "string" && text.includes('"21.1 公里，2:18:40。"'), photosLine: typeof text === "string" ? (text.match(/只有下面这些照片[^\n]*\n([^\n]*)/) || [])[1] || "" : "", noPhotoNote: typeof text === "string" && text.includes("没有生活照片"), userLen: text.length, t: Date.now() };
    log.push(entry);

    if (mode === "hang") return; // 永不回应
    const wait = (ms) => setTimeout(() => go(), ms);
    const go = () => {
      if (res.destroyed) return;
      if (mode === "auth") return send(res, 401, { error: { code: "1002", message: "令牌无效" } });
      if (mode === "arrears") return send(res, 400, { error: { code: "1113", message: "您的账户已欠费，请充值后使用" } });
      if (mode === "busy") {
        if (busyLeft-- > 0) return send(res, 429, { error: { code: "1302", message: "并发数过高，请降低并发" } });
      }
      if (mode === "flaky" && flakyLeft-- > 0) return res.destroy();
      if (mode === "garbage" && kind === "recognize") return reply(res, "这张图我看不太清楚，无法识别。");
      if (kind === "recognize") {
        if (entry.smallImage) return send(res, 400, { error: { code: "1210", message: "图片解析失败" } });
        return reply(res, JSON.stringify(recognition(entry.idx, "")));
      }
      if (kind === "integrate") return reply(res, "```json\n" + JSON.stringify(mode === "v4" ? INTEGRATED_V4 : INTEGRATED) + "\n```");
      if (kind === "design") return reply(res, JSON.stringify(DESIGN));
      if (kind === "outline") {
        // 大纲：沿用整套方案里的卡，idea 用它的标题，单张那一步按标题找回同一张
        const skip = new Set(["c1", "c8"]);
        const cards = [{ layout: "cover", chapter: "开场", source: [], palette: "暖纸", idea: "把日子过成了路线图" }, ...DESIGN.cards.filter((c) => !skip.has(c.id)).map((c) => ({ layout: c.layout, chapter: c.chapter, source: c.source, photoIdx: c.photoIdx, connection: c.layout === "split" ? "c1" : undefined, palette: "暖纸", idea: c.title }))];
        return reply(res, JSON.stringify({ theme: DESIGN.theme, cards }));
      }
      if (kind === "card") {
        const layout = (/版式 (\w+)/.exec(body.messages[0].content) || [])[1];
        const idea = (/要讲的内容：([^。\n]+)/.exec(text) || [])[1] || "";
        if (layout === "cover") return reply(res, JSON.stringify({ lines: DESIGN.theme.lines, to: "明年的我", from: "这一年的我", body: "2026 年的一些数字和地名。" }));
        const one = DESIGN.cards.find((c) => c.layout === layout && idea.includes(c.title)) || DESIGN.cards.find((c) => c.layout === layout);
        if (!one) return reply(res, JSON.stringify({ eyebrow: "没有对应的示例", lines: ["这张是假接口凑的"], body: "……", motif: "none" }));
        return reply(res, JSON.stringify(Object.fromEntries(Object.entries(one).filter(([k]) => !["id", "chapter", "palette", "tone", "source", "sourceLabel", "photoIdx", "layout", "footnote"].includes(k)))));
      }
      if (kind === "redo") {
        // 照片位用提示词里给出的第一张可用照片；没有照片就换成纯文字版式
        const first = (text.match(/只有下面这些照片[^\n]*\n\[\{"index":(\d+)/) || [])[1];
        return reply(res, JSON.stringify(first != null ? { ...REDO, photoIdx: [Number(first)] } : { ...REDO, layout: "quote", eyebrow: "重做之后", lines: ["人生第一个半马，", "在青岛的海边跑完。"], photoIdx: undefined, aside: undefined }));
      }
      return reply(res, "{}");
    };
    mode === "slow" ? wait(2500) : setTimeout(go, 60);
  });
});
server.listen(PORT, "127.0.0.1", () => console.log(`mock glm on http://127.0.0.1:${PORT}`));
