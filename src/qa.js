// 问答与推荐：核对完亮点、动手设计之前，在本机从记录里出题；来年的三项推荐也从这里排。
// 出题先给一两条具体记录，再问只有本人才知道的行为或动机。每道题先试算：答案不同、人格判断或推荐都不变，就不问。
// 推荐只用真实作品（shared/catalog.js），今年记录里出现过的、本人换掉过的都不进候选。全部在本机算，不发请求。
import { CATALOG, TAGS, pickable, keysOf, SIM, tagsOf, kbCreator, knownAll, keyOf, norm } from "../shared/catalog.js";
import { buildPersona } from "./keycap.js";
import { tastes } from "./profile.js";

const KINDS = ["film", "music", "game"]; // 有名录、能推荐的三类
export const activeHl = (x) => x && x.include !== false && x.mood !== "work" && x.mood !== "passive";
const flat = (s) => String(s ?? "").replace(/[\s《》“”"'‘’·，。、；！？,.!?;:：「」（）()]/g, "").toLowerCase();
const strip = (s) => String(s ?? "").replace(/^《|》$/g, "").trim();
const looksTitle = (t) => t.length >= 2 && t.length <= 30 && !/^\d/.test(t) && !/时长|播放|次数|分钟|小时|公里|总数|累计|合计|报告|歌手|作者|最多|最高|年度|数量|排名|小时|分钟|其他|未知/.test(t);
const looksName = (s) => {
  const t = strip(s);
  return t.length >= 2 && t.length <= 20 && !/\d/.test(t) && !/歌手|艺人|作者|导演|名称|类型|单位|未知|其他|乐队|无|小时|分钟|次|首|部|款|遍/.test(t);
};
const PLATFORM_RE = {
  music: /音乐|听歌|歌单|播放|播客|网易云|qq音乐|spotify|声浪/i,
  film: /影|剧|电影|视频|豆瓣|b站|bili|Netflix/i,
  game: /游戏|steam|psn|xbox|switch|epic|游侠|WeGame/i,
};

// 今年记录里、对得上标签的作品。同一个作品在两份报告里各出现一次时并成一条，平台都记下。本人「调整依据」时撤掉的作品不再算
export function seenWorks(a = {}, kind) {
  if (!KINDS.includes(kind)) return [];
  const items = (Array.isArray(a.items) ? a.items : []).filter(Boolean);
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const gone = new Set((a.excluded || []).map(norm));
  const text = (x) => [x?.title, x?.keyInfo, x?.rawData, x?.copy].filter(Boolean).join(" ");
  const quoted = (s) => [...String(s ?? "").matchAll(/《([^》]{1,30})》/g)].map((m) => m[1].trim());
  const found = new Map();
  const add = (title, creator, it) => {
    const t = strip(title);
    if (!looksTitle(t)) return;
    const tags = tagsOf(kind, t);
    if (!tags) return;
    const k = norm(t).split(/[：:]/)[0];
    if (gone.has(k)) return;
    const o = found.get(k) || { title: t, creator: "", tags, ids: [], platforms: [], idx: it.index };
    if (creator && looksName(creator) && !o.creator) o.creator = strip(creator);
    o.platforms.push(String(it.platform || "").trim());
    found.set(k, o);
  };
  for (const it of items) {
    const kindOfIt = keyOf(String(it.category || ""));
    const scope = `${it.platform || ""} ${it.category || ""} ${it.summary || ""}`;
    const mine = kindOfIt === kind || PLATFORM_RE[kind].test(scope);
    const rows = Array.isArray(it.items) ? it.items : [];
    const facts = Array.isArray(it.facts) ? it.facts : [];
    if (mine) for (const s of it.topSongs || []) add(s?.title, s?.artist, it);
    // 别的类别的记录里原样出现了这部作品的名字（带书名号，或者就是榜单行），也算今年见过它：同一首歌又出现在观影报告的主题曲里
    for (const r of rows) add(r?.label, r?.sub, it); // 音乐是「歌名 · 歌手」，影视是「片名 · 导演」，游戏的 sub 多半是时长（会被过滤）
    for (const q of quoted([it.summary, it.subject, ...facts.map((f) => [f?.label, f?.value, f?.raw].filter(Boolean).join(" "))].filter(Boolean).join(" "))) add(q, "", it);
    if (mine)
      for (const f of facts) {
        const v = String(f?.value ?? "").trim();
        if (kind === "game" && /游戏|最常玩|玩得最多|游玩/.test(String(f?.label ?? "")) && !/^[\d.,]+\s*(小时|分钟)/.test(v)) add(v, "", it);
      }
    for (const key of ["films", "movies", "games", "books", "shows"]) for (const x of it[key] || []) if (x && typeof x === "object") add(x.title || x.name, x.creator || x.director || x.artist, it);
  }
  const out = [];
  for (const w of found.values()) {
    const n = flat(w.title);
    let ids = hls.filter((x) => flat(text(x)).includes(n)).map((x) => x.id);
    if (!ids.length) ids = hls.filter((x) => (x.sourceImages || []).map(Number).includes(Number(w.idx))).map((x) => x.id);
    if (!ids.length) continue; // 找不到是哪条亮点说的，就不拿来当证据
    const kb = kbCreator(kind, w.title);
    if (kb) w.creator = w.creator || kb;
    w.ids = [...new Set(ids)];
    w.platforms = [...new Set(w.platforms.filter(Boolean))];
    out.push(w);
  }
  return out;
}

// 轻量的确定性打散：同一次生成里同名作品拿到的随机数一样
const seededLt = (seed, s) => {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return (h % 1000) / 1000;
};

export const labelOf = (kind, tag) => TAGS[kind]?.[tag]?.[0] || tag;

// ---------- 出题 ----------
// 每一道题的选项都是同一个维度：做这件事图什么。选项的值就是一颗基础键（和键帽人格同一套）
const QNAME = { music: "听歌", film: "看片", game: "玩游戏", read: "读书", travel: "出行", sport: "运动", create: "动手做东西", sleep: "作息", food: "吃饭" };
const CREATE_RE = /手工|DIY|做了一个|做了个|做了|作品|发布了|写完了|画了|拍了视频|木工|陶艺|烘焙|下厨|织了|缝了|修好了|改装|自制/;
const BANK = [
  { kind: "music", stem: "为什么总听这首歌？", on: (h, k) => k === "music", opts: [
    ["←", "就爱听其中那几秒", "听歌时，你会把最爱的那几秒倒回去再听"],
    ["CAPS LOCK", "一干活就习惯放这首歌", "一开始干活，你就顺手放这首歌"],
    ["PRTSC", "听了会想起以前的事", "这首歌一响，你就想起了那段日子"],
    ["SPACE", "喜欢和朋友一起听", "这首歌，你最想跟朋友一起听"]], deny: "多是干活、赶路时当背景，没特别上心" },
  { kind: "film", stem: "为什么想看这部片？", on: (h, k) => k === "film", opts: [
    ["←", "喜欢这段，想再看一遍", "碰上好的一段，你会倒回去再看"],
    ["CAPS LOCK", "吃饭时习惯放一部", "一端上饭，你就顺手点开熟悉的那部"],
    ["ESC", "想一个人安静看", "你想一个人安安静静把它看完"],
    ["SPACE", "想找人一起看、一起聊", "看完你最想找人聊"]], deny: "多是下饭时随便放的，没特别上心" },
  { kind: "game", stem: "打开游戏，最想做什么？", on: (h, k) => k === "game", opts: [
    ["SPACE", "跟朋友一起玩", "打开游戏，你最盼着朋友也在线"],
    ["ESC", "放松一下，暂时不想别的", "玩游戏时，你能把烦心事放一边"],
    ["TAB", "到处逛逛，找找隐藏任务", "玩游戏，你爱找别人没发现的地方"],
    ["←", "喜欢这关，想再玩一次", "碰上好玩的关卡，你会再玩一遍"]], deny: "多是挂机、陪玩，没特别上心" },
  { kind: "read", stem: "你为什么想读下一本书？", on: (h, k) => k === "read", opts: [
    ["TAB", "看完一本，还有问题想弄懂", "读完一本，你总有新问题想明白"],
    ["SHIFT", "想看看别人怎么过日子", "你想从书里找个新办法，试着改变生活"],
    ["ESC", "想安静一会儿", "想一个人静一静时，你会翻开书"],
    ["PRTSC", "想记下喜欢的句子", "读到喜欢的句子，你会记下来"]], deny: "多是工作要读的，不算爱好" },
  { kind: "travel", stem: "你为什么想出去旅行？", on: (h, k) => k === "travel", opts: [
    ["ESC", "换个地方，歇几天", "你想换个地方休息几天"],
    ["ENTER", "突然想去，先买票再说", "有了想去的地方，你就先买票"],
    ["TAB", "逛小店、看展、到处走走", "出门玩，你爱多逛几条小街"],
    ["PRTSC", "去见一个想见的人", "为了见一个人，你愿意跑一趟"]], deny: "多是出差，不算旅行" },
  { kind: "sport", stem: "你为什么会去运动？", on: (h, k) => k === "sport", opts: [
    ["SHIFT", "每天都差不多，想换个过法", "日子过腻了，你就试着做点运动"],
    ["CAPS LOCK", "到了时间就习惯去", "一到时间，你就出门运动"],
    ["SPACE", "跟朋友一起才好玩", "跟朋友一起运动，你更开心"],
    ["ENTER", "想动就动，先跑起来再说", "一想运动，你就穿上鞋出门"]], deny: "多是通勤、顺手走的，不算运动" },
  { kind: "create", stem: "为什么想动手做这个？", on: (h, k, t) => CREATE_RE.test(t) && !/视频|播放|听歌|看过/.test(h.category || ""), opts: [
    ["ENTER", "有个好点子，马上就想做", "一有好点子，你就动手做"],
    ["PRTSC", "想记下那段日子", "你想用作品记下这段日子"],
    ["SHIFT", "想试个没做过的东西", "做作品时，你喜欢试点新花样"],
    ["TAB", "做着做着又有了新点子", "做着手里这件，你又想到了下一件"]], deny: "是工作要做的，不算爱好" },
  { kind: "sleep", stem: "睡得晚的那几晚，多半在干什么？", on: (h, k, t) => k === "health" || /睡眠|熬夜|作息|睡觉|晚睡|凌晨|深夜|入睡|失眠/.test(t), opts: [
    ["TAB", "刷着刷着就晚了", "一部接一部、一条接一条，停不下来"],
    ["ESC", "白天太吵，夜里才轮到自己", "周围都安静了，你才觉得时间是自己的"],
    ["ENTER", "手头的事没做完", "做完才睡得着"],
    ["SPACE", "在跟人聊天、打游戏", "朋友在线，就再多待一会儿"]], deny: "这些记录说明不了什么" },
  { kind: "food", stem: "为什么总点这家外卖？", on: (h, k, t) => /饮食|外卖|美食|餐饮/.test(h.category || "") || /外卖|餐饮|点了[0-9]+单/.test(t), opts: [
    ["←", "就馋它家那一口", "点外卖时，你就馋这家的味道"],
    ["CAPS LOCK", "懒得想吃什么，照旧点", "不想费心选晚饭，你就照上次点"],
    ["PRTSC", "吃到熟悉的味道就安心", "吃到熟悉的味道，你就觉得踏实"],
    ["TAB", "想换家没点过的试试", "翻到没点过的店，你就想试试"]], deny: "这些记录说明不了什么" },
];
// 三项推荐里今年没有记录、也没问到的类别，合并补问一次；答案用于所有缺项
export const NEXT_Q = { id: "q_next", kind: "next", name: "跨年", stem: "今年没记录到的那几样，跨年想怎么过？", options: [
  ["SPACE", "热闹一点，最好有人一起"], ["ESC", "安安静静，一个人待着"], ["SHIFT", "没接触过的，想试试"],
  ["CAPS LOCK", "熟悉的、轻松的就好"], ["TAB", "到处走走看看"], ["←", "把喜欢的再来一遍"]].map(([key, label]) => ({ v: key, key, label, hint: "" })) };

const headText = (h) => [h.title, h.keyInfo].filter(Boolean).join("：");
// 先给一两条具体记录：带数字的优先，多的截短
const pickRecords = (list) => {
  const sorted = [...list].sort((x, y) => /\d/.test(y.title || "") - /\d/.test(x.title || ""));
  return sorted.slice(0, 2).map((h) => ({ ids: [h.id], text: headText(h).length > 44 ? `${headText(h).slice(0, 43)}…` : headText(h) }));
};
const makeQ = (a, b, mine) => {
  const id = `q_${b.kind}`;
  return {
    id, kind: b.kind, name: QNAME[b.kind], stem: b.stem, deny: b.deny,
    records: pickRecords(mine),
    options: b.opts.map(([key, label, hint]) => ({ v: key, key, label, hint })),
    works: KINDS.includes(b.kind) ? seenWorks(a, b.kind).filter((w) => w.ids.some((x) => mine.some((h) => h.id === x))).map(({ title, creator, ids, platforms }) => ({ title, creator, ids, platforms })) : [],
  };
};
const makeNext = (missing) => ({
  ...NEXT_Q,
  records: missing.map((k) => ({ ids: [], text: `${KIND_LABEL[k]}：今年的记录里没有它` })),
  works: [],
});
export const KIND_LABEL = { music: "一首歌", film: "一部电影", game: "一款游戏" };
const KIND_SHORT = { music: "歌", film: "电影", game: "游戏" };

// 出题：每类最多一道，一条记录只用在一道题里；主问最多三道；缺推荐类别时合并补问一次
export function buildQuestions(a = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const used = new Set(), out = [];
  for (const b of BANK) {
    const mine = hls.filter((h) => !used.has(h.id) && b.on(h, keyOf(String(h.category || "")), [h.title, h.keyInfo, h.rawData].filter(Boolean).join(" ")));
    if (!mine.length) continue;
    mine.forEach((h) => used.add(h.id));
    const q = makeQ(a, b, mine);
    if (matters(a, q)) out.push(q);
  }
  out.sort((x, y) => y.score - x.score || BANK.findIndex((b) => b.kind === x.kind) - BANK.findIndex((b) => b.kind === y.kind));
  const main = out.slice(0, 3);
  const asked = new Set(main.map((q) => q.kind));
  const missing = KINDS.filter((k) => !asked.has(k));
  if (missing.length) main.push(makeNext(missing));
  return main;
}
// 试算：这道题的各个选项，会不会让键帽人格或这一类的头一个推荐不同。都不会变，这题就不问
function matters(a, q) {
  const codes = new Set(), firsts = new Set();
  for (const o of q.options) {
    const ans = { [q.id]: o.v };
    codes.add(buildPersona(a, [q], ans)?.code || "");
    if (PICK_NAME[q.kind]) firsts.add(picks(a, [q], ans, { kind: q.kind, limit: 1 })[0]?.title || "");
  }
  q.score = codes.size + (firsts.size > 1 ? 1 : 0);
  return codes.size > 1 || firsts.size > 1;
}
const PICK_NAME = { music: { who: "常听的歌" }, film: { who: "常看的片" }, game: { who: "常玩的游戏" } };

// ---------- 来年的三项推荐 ----------
// 排序的依据按轻重：本人在这类上的回答 > 补问「跨年想怎么过」的回答 > 两部以上作品共有的特征（跨平台也算）> 其它类别回答里最多的那种追求 > 探索推荐
// exclude：本人换掉过、已经体验过的作品。返回的每一条都带一句能回到记录或回答的理由
export function picks(a = {}, questions = [], answers = {}, { seed = 0, kind, limit = 8, exclude = [] } = {}) {
  const list = pickable(kind);
  if (!list?.length) return [];
  const seen = knownAll(a || {});
  const whole = flat(JSON.stringify(a?.highlights || []) + JSON.stringify(a?.items || []) + JSON.stringify(a?.connections || []));
  const gone = new Set([...(a.excluded || []), ...exclude].map(norm));
  const part = (c) => String(c).split(/\s*[·•、&/×]\s*|\s+和\s+|\s+与\s+/).map(norm).filter((p) => p.length >= 2);
  const seenCreators = new Set(seenWorks(a, kind).map((w) => norm(w.creator)).filter(Boolean));
  const live = list.filter((e) => {
    if (gone.has(norm(e.t)) || seen.titles.has(norm(e.t)) || whole.includes(norm(e.t))) return false;
    return !part(e.c).some((p) => seen.creators.has(p) || seenCreators.has(p) || whole.includes(p));
  });
  if (!live.length) return [];
  const q = questions.find((x) => x.kind === kind && x.id !== "q_next");
  const ans = q ? answers[q.id] : undefined;
  const next = answers.q_next;
  const opt = (qq, v) => (qq?.options || []).find((o) => o.v === v);
  // 两部以上作品共有的特征标签
  const tally = new Map();
  for (const w of seenWorks(a, kind)) for (const t of w.tags) tally.set(t, (tally.get(t) || 0) + 1);
  const common = [...tally.entries()].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]);
  // 其它类别里回答最多的一种追求
  const answered = (questions || []).filter((x) => x.id !== "q_next" && opt(x, answers[x.id]));
  const kc = new Map();
  for (const x of answered) kc.set(opt(x, answers[x.id]).key, (kc.get(opt(x, answers[x.id]).key) || 0) + 1);
  const modal = [...kc.entries()].sort((x, y) => y[1] - x[1])[0];
  let W = {}, basis = null;
  if (q && opt(q, ans)) {
    W[ans] = 4;
    basis = { type: "answer", key: ans, label: opt(q, ans).label, q, title: `因为你说${q.name}是「${opt(q, ans).label}」` };
  } else if (!q && opt(NEXT_Q, next)) {
    W[next] = 3;
    basis = { type: "next", key: next, label: opt(NEXT_Q, next).label, title: `你说跨年想「${opt(NEXT_Q, next).label}」` };
  } else if (common.length) {
    for (const [t, n] of common) W[t] = Math.min(2, n * 0.5);
    basis = { type: "taste", labels: common.slice(0, 2).map(([t]) => (TAGS[kind]?.[t]?.[0] || t)), title: `因为你今年的${PICK_NAME[kind].who}里多的是「${common.slice(0, 2).map(([t]) => TAGS[kind]?.[t]?.[0] || t).join("」「")}」` };
  } else if (modal && modal[0] !== "none") {
    const from = answered.find((x) => opt(x, answers[x.id]).key === modal[0]);
    W[modal[0]] = 2;
    basis = { type: "cross", key: modal[0], label: opt(from, answers[from.id]).label, q: from, title: `因为你说${from.name}是「${opt(from, answers[from.id]).label}」` };
  }
  // 依据点得上的排前面（回答的那颗键），其次对得上共同特征的；都没有就是探索推荐，照实标出来，凑够三条
  const scored = live.map((e) => {
    const ks = keysOf(kind, e);
    const tags = tagsOf(kind, e.t) || [];
    const keyHit = Boolean(basis?.key) && ks.includes(basis.key);
    const tag = tags.find((t) => W[t]);
    return { e, ks, tags, keyHit, tag, score: (keyHit ? 4 : 0) + (tag ? W[tag] : 0) };
  });
  const tierPref = (x) => (basis ? (x.e.tier || 0) : { 1: 0, 0: 1, 2: 2 })[x.e.tier ?? 1] ?? 1;
  const byScore = (x, y) => y.score - x.score || tierPref(x) - tierPref(y) || (y.e.tier || 0) - (x.e.tier || 0) || seededLt(seed, norm(x.e.t)) - seededLt(seed, norm(y.e.t));
  const grounded = scored.filter((x) => x.score > 0).sort(byScore);
  const rest = scored.filter((x) => !x.score).sort(byScore);
  // 有依据的不足三条时，用探索推荐补到三条（每一项各自标清楚），再多给几条备着换
  const order = basis ? [...grounded, ...rest.slice(0, Math.max(0, 3 - grounded.length)), ...(grounded.length >= 3 ? [] : [])] : rest;
  const used = new Set();
  return order.filter((x) => !used.has(norm(x.e.t)) && used.add(norm(x.e.t))).slice(0, limit).map(({ e, ks, tags, keyHit, tag, score }) => {
    // 相似在哪儿：对上回答那颗键的写「哪里相似」，对上共同特征的写作品自己接得上在哪，都不是就是探索
    const key = keyHit ? basis.key : "";
    const sim = key ? SIM[kind]?.[key] : "";
    const name = kind === "game" ? e.t : `《${e.t}》`;
    const explore = !score;
    let reason;
    if (explore) reason = `今年的记录里对不上${KIND_SHORT[kind]}，先放一个口碑稳的：${e.why}。`;
    else if (keyHit) reason = `${basis.title}，给你${name}：${sim}。`;
    else if (basis.type === "taste") reason = `${basis.title}，给你${name}。${e.why}。`;
    else reason = `因为你今年的${PICK_NAME[kind].who}里多的是「${TAGS[kind]?.[tag]?.[0] || tag}」，给你${name}。${e.why}。`;
    return { title: e.t, creator: e.c, year: e.y ?? null, reason, explore, key, tag, score, basisIds: basis?.q?.records?.[0]?.ids || [] };
  });
}

// ---------- 跨 App 的联系 ----------
// 轻重：同一作品在两家平台都有痕迹 > 同一个人在两家平台都被提到 > 同一个月里两份不同类别的记录同时起了变化。
// 每一条都要能指回两条亮点；同月的只是重合，算不算因果要本人确认
export function findLinks(a = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const text = (x) => [x?.title, x?.keyInfo, x?.rawData, x?.copy].filter(Boolean).join(" ");
  const items = (Array.isArray(a.items) ? a.items : []).filter(Boolean);
  const platOf = (it) => String(it?.platform || "").trim() || (it?.type === "photo" ? "相册" : "");
  const platformsOf = (idx) => [...new Set(idx.map((i) => platOf(items.find((it) => Number(it.index) === Number(i)))).filter(Boolean))];
  const out = [];
  const push = (kind, label, who, weight) => {
    const n = flat(label);
    const ids = hls.filter((x) => flat(text(x)).includes(n)).map((x) => x.id);
    const idx = [...new Set(items.filter((it) => flat([it.summary, it.subject, ...(it.facts || []).map((f) => f?.value), ...(it.items || []).map((r) => r?.label)].join(" ")).includes(n)).map((it) => it.index))];
    const platforms = platformsOf(idx);
    if (platforms.length < 2) return;
    const sources = hls.filter((x) => (x.sourceImages || []).some((i) => idx.includes(Number(i)))).map((x) => x.id);
    const evidence = [...new Set([...ids, ...sources])];
    if (evidence.length < 2) return;
    // 两侧各取一条，必须分别出自两家平台：缺了任何一侧，这条联系就只剩单平台的记录，不成立
    const sideOf = (p) => {
      const mine = hls.filter((x) => evidence.includes(x.id) && platformsOf(x.sourceImages || []).includes(p));
      return mine.find((x) => ids.includes(x.id)) || mine[0];
    };
    const A = sideOf(platforms[0]), B = sideOf(platforms[1]);
    if (!A || !B || A === B) return;
    const sides = [A, B];
    out.push({ id: `l${out.length + 1}`, kind, weight, label, who, platforms, evidence, sides });
  };
  for (const kind of KINDS) for (const w of seenWorks(a, kind)) if (w.platforms.length >= 2 && w.title) push("work", w.title, w.creator, 7);
  // 同一个人：歌手、作者、导演在两份报告里都被提到
  const names = new Map();
  for (const it of items) {
    const platform = platOf(it);
    if (!platform) continue;
    const add = (s) => {
      const t = strip(s);
      if (!looksName(t)) return;
      (names.get(t) || names.set(t, new Set()).get(t)).add(platform);
    };
    for (const s of it.topSongs || []) add(s?.artist);
    for (const r of it.items || []) add(r?.sub);
    for (const f of it.facts || []) if (/歌手|艺人|乐队|演唱|作者|作家|导演/.test(String(f?.label ?? ""))) add(f?.value);
  }
  for (const [name, set] of names) if (set.size >= 2) push("creator", name, name, 6);
  // 同一个月、不同平台、不同类别的两条记录，至少一条是转折（最高、最低、第一次）
  const head = (h) => [h.title, h.keyInfo].filter(Boolean).join(" ");
  const monthOf = (h) => {
    const m = /(?<![\d.])(1[0-2]|[1-9])\s*月/.exec(head(h));
    if (m) return Number(m[1]);
    const d = /(?<![\d.])(1[0-2]|0?[1-9])\.(0?[1-9]|[12]\d|3[01])(?![\d.])/.exec(String(h.rawData || ""));
    return d ? Number(d[1]) : null;
  };
  const turn = /最高|最低|最多|最少|最长|第一次|首次|人生第|峰值|低谷/;
  for (let i = 0; i < hls.length; i++)
    for (let j = i + 1; j < hls.length; j++) {
      const x = hls[i], y = hls[j];
      if (keyOf(String(x.category || "")) === keyOf(String(y.category || ""))) continue;
      const mx = monthOf(x);
      if (mx == null || mx !== monthOf(y)) continue;
      const px = platformsOf(x.sourceImages || []), py = platformsOf(y.sourceImages || []);
      if (!px.length || !py.length || px[0] === py[0]) continue;
      const w = (turn.test(head(x)) ? 2 : 0) + (turn.test(head(y)) ? 1 : 0);
      if (!w) continue;
      out.push({ id: `l${out.length + 1}`, kind: "time", weight: 1 + w, label: `${mx} 月`, who: "", platforms: [px[0], py[0]], evidence: [x.id, y.id], sides: [x, y], month: mx });
    }
  return out.sort((x, y) => y.weight - x.weight).slice(0, 6);
}
