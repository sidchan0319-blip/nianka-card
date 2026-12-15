// 本机拼的两张前页：年度概览、最有意思的一条跨 App 关联。只从本人确认过的记录里来，不请求模型。
// 改答、撤来源之后和人格卡、签卡一起在本机重算（flow.js 的 applyLocal）
import { state, yearOf } from "./store.js";
import { keyOf } from "../shared/catalog.js";
import { findLinks } from "./qa.js";

// 这条记录来自本人补充的文字（服务端这样标；示例数据里的原话也带着「你补充的」）
export const fromNote = (hl) => /来自你的补充|你补充的|你亲口说的/.test([hl?.rawData, ...(hl?.issues || [])].filter(Boolean).join(" "));
const NAME = { music: "音乐", film: "影视", game: "游戏", read: "阅读", sport: "运动", travel: "出行", health: "健康", spend: "消费", other: "生活" };
const CATEGORY_FALLBACK = "生活";

// 本机拼的几张卡都用年卡现有的纸色；强调色跟整套方案
export function paperOf(plan) {
  const accents = (plan?.cards || []).map((c) => c.palette?.accent).filter((x) => /^#[0-9a-f]{6}$/i.test(x || ""));
  return { paper: "#F3EEE4", ink: "#1B1A18", accent: accents[0] || "#D8402C" };
}

// 年度概览：每一类有几条记录、头一条说了什么；本人补充的单独列出；照片张数。没有的项不出
export function buildOverview(a = {}, plan = {}) {
  // 没有任何出处、也不是本人补充的条目不进概览（它多半连贺卡都做不成）
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => x && x.include !== false && x.id && ((x.sourceImages || []).length || fromNote(x)));
  if (!hls.length) return null;
  const by = new Map();
  for (const hl of hls) {
    const k = keyOf(String(hl.category || "")) || "other";
    (by.get(k) || by.set(k, []).get(k)).push(hl);
  }
  const rows = [...by.entries()].sort((x, y) => y[1].length - x[1].length).slice(0, 6).map(([k, list]) => ({ k: NAME[k] || CATEGORY_FALLBACK, v: `${list.length} 条`, note: String(list[0].title || "").slice(0, 26) }));
  // 最多 8 行（类别最多 6 行），再多就压到页脚上
  const notes = hls.filter(fromNote).slice(0, Math.max(1, 8 - rows.length)).map((hl) => ({ k: "本人补充", v: "", note: String(hl.title || "").slice(0, 30), mine: true }));
  const photos = (Array.isArray(a.items) ? a.items : []).filter((it) => it?.type === "photo").length;
  if (photos) rows.push({ k: "照片", v: `${photos} 张`, note: "相册里的" });
  return {
    id: "o1", layout: "overview", chapter: "这一年", eyebrow: `${yearOf()} 年度概览`, title: "这一年，记下了这些。",
    rows: [...rows.slice(0, 6), ...notes], source: hls.map((x) => x.id), sourceLabel: "", palette: paperOf(plan), hidden: false,
  };
}

// 最有意思的一条关联：qa.js 的 findLinks 已经按轻重排好，取头一条。两侧各带平台、时间和原始数据，点得开出处。
// 同月的联系只是重合，卡上问本人一句；本人的回答和补充记在 state.linkNotes，改答时跟着重算
export function buildLink(a = {}, plan = {}) {
  const links = findLinks(a);
  if (!links.length) return null;
  const best = links[0];
  const items = Array.isArray(a.items) ? a.items : [];
  const platOf = (it) => String(it?.platform || "").trim() || (it?.type === "photo" ? "相册" : "");
  const side = (hl) => {
    const imgs = (hl.sourceImages || []).map(Number);
    const plats = [...new Set(imgs.map((i) => platOf(items.find((it) => Number(it.index) === i))).filter(Boolean))];
    return { id: hl.id, platform: plats[0] || "记录", title: String(hl.title || ""), keyInfo: String(hl.keyInfo || ""), raw: String(hl.rawData || ""), images: imgs.filter((i) => state.images[i]) };
  };
  const [A, B] = best.sides.map(side);
  const common = best.kind === "creator" ? best.label : best.kind === "work" ? `《${best.label}》` : best.label;
  const insight = best.kind === "time" ? `${best.month} 月，两份记录同时动了：${A.title}，${B.title}。` : `单看一份只知道一半：${A.platform}记下了「${A.title}」，${B.platform}记下了「${B.title}」。`;
  const caution = best.kind === "time" ? "只是时间上的重合，不一定是谁导致了谁。" : best.kind === "creator" ? "同一个人，出现在两家不同的记录里。" : "同一个作品，出现在两家不同的记录里。";
  return {
    id: "k1", layout: "link", chapter: "这一年", eyebrow: "最有意思的一条关联", title: "两份记录对上了",
    sides: [A, B], common, insight, caution, time: best.kind === "time", linkId: best.id,
    note: state.linkNotes?.[best.id] || null, source: best.evidence, sourceLabel: "", palette: paperOf(plan), hidden: false,
  };
}

// 数据冲突：同一个类别的两条记录，标题去掉数字后一模一样、数字却不同（两张截图统计的时间不一样）。请本人选一条
export function findConflicts(hls = []) {
  const key = (hl) => `${keyOf(String(hl.category || ""))}|${String(hl.title || "").replace(/[\d,.]+\s*(万|千|百|%|公里|公里)?/g, "#").replace(/\s+/g, "")}`;
  const by = new Map();
  for (const hl of hls) if (hl && hl.id && hl.include !== false) (by.get(key(hl)) || by.set(key(hl), []).get(key(hl))).push(hl);
  return [...by.values()].filter((g) => g.length > 1 && new Set(g.map((h) => String(h.title).replace(/\D/g, ""))).size > 1).slice(0, 3);
}
