// 键帽人格的计分：把今年的行为、记录和本人的回答都算进去，结果只由输入决定（没有随机数），每一步都摆到明面上。
// 一颗键怎么定：本人的回答排在最前（票数一样多时先答的在前），其后是记录里的行为（每种行为最多记 2 票），再后是补问和口味归纳。
// 排好之后取前三格：一种追求只有一处出处就占一格，两处出处占两格，三处占三格（所以「两题都选了同一类」才成得了组合键，一条记录认不出组合）。
// 三格交给原版 JMTI 的规则定键（src/jmti.js 的 resolve）。
import { resolve, info, TIERS, TIER_ORDER, ORDER, keyName } from "./jmti.js";
import { tastes } from "./profile.js";
import { activeHl } from "./qa.js";

export const KEYS = { "←": "回放", "CAPS LOCK": "熟悉", PRTSC: "留住", SPACE: "朋友", ESC: "独处", TAB: "逛逛", SHIFT: "换新", ENTER: "行动" };

// 记录里认得出的行为。按顺序认，一条记录只记第一种认得出的；认的是标题和关键信息，都没认出再看原始数据里的硬证据
const SIGNALS = [
  ["SPACE", /朋友|组队|结伴|多人|双人|闺蜜|聚会|一起(?:看|玩|听|去|吃|唱|跑|旅行)|演唱会|现场|家人|同事/, "和朋友或家人一起"],
  ["ESC", /一个人|独自|独处|深夜|凌晨|熬夜|失眠/, "一个人，或是在深夜"],
  ["←", /循环|单曲循环|反复|重看|二刷|三刷|重温|刷了|再听|又听|又看|回放|倒回去/, "同一首、同一部反复回看"],
  ["SHIFT", /第一次|人生第|首次|初次|新尝试|没做过|第一个|首秀/, "第一次去做一件事"],
  ["ENTER", /说走就走|先买票|先报|报名|挑战|完赛|突破|拿下|达成|目标/, "定下目标就去做了"],
  ["TAB", /去了|座城市|旅行|自驾|逛|探店|路线|环线|新城市|出发|公路|走过|足迹/, "出门逛、走没走过的路"],
  ["PRTSC", /照片|截图|相册|拍下|拍了|记录下|收藏|留影|留念|影像/, "把当时的画面留了下来"],
  ["CAPS LOCK", /年度歌手|年度之书|年度导演|年度作者|最常|连续|习惯|每天|每日|固定|同一家|老样子|常年/, "日复一日的老习惯"],
];
const RAW_ONLY = new Set(["←", "CAPS LOCK", "ESC"]);
// 口味归纳（profile.js 的 tastes）对应的那颗键
const TASTE_KEY = { voice: "CAPS LOCK", again: "←", solo: "ESC", rhythm: "CAPS LOCK" };

const signalOf = (hl) => {
  const head = [hl.title, hl.keyInfo].filter(Boolean).join(" ");
  for (const [key, re, why] of SIGNALS) if (re.test(head)) return { key, why };
  const raw = String(hl.rawData || "");
  for (const [key, re, why] of SIGNALS) if (RAW_ONLY.has(key) && re.test(raw)) return { key, why };
  return null;
};

export const RULE_TEXT = "你的回答排最前，其次是记录里认得出的行为，再是补问和口味归纳。排好之后取前三格：一种追求只有一处出处占一格，两处占两格，三处占三格。再按原版 JMTI 的规则定键，认不出组合键就是排第一的那颗基础键。";

// a：识别结果；questions / answers：问答。返回 null 表示一点依据都没有，不出人格卡
export function buildPersona(a = {}, questions = [], answers = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const titleOf = (id) => (Array.isArray(a.highlights) ? a.highlights : []).find((x) => x?.id === id)?.title || "";
  const votes = []; // 每一票：{ key, src, ids, text }
  const optOf = (q, v) => (q?.options || []).find((o) => o.v === v);
  // 1. 回答（含「跨年想怎么过」那次补问，只记 1 票）
  for (const q of questions || []) {
    const v = answers?.[q.id], o = optOf(q, v);
    if (!o) continue;
    votes.push({ key: o.key, src: q.id === "q_next" ? "next" : "answer", ids: (q.records || []).flatMap((r) => r.ids), text: `你${q.id === "q_next" ? "说跨年" : `说${q.name}`}是「${o.label}」`, qid: q.id, label: o.label });
  }
  // 2. 记录里的行为
  for (const hl of hls) {
    const s = signalOf(hl);
    if (!s) continue;
    votes.push({ key: s.key, src: "record", ids: [hl.id], text: `「${hl.title}」：${s.why}`, why: s.why });
  }
  // 3. 口味归纳：同一种行为还没有记录在先时才记
  const hasKey = new Set(votes.filter((v) => v.src === "record").map((v) => v.key));
  for (const t of tastes(a)) {
    const key = TASTE_KEY[t.key];
    if (!key || hasKey.has(key)) continue;
    hasKey.add(key);
    votes.push({ key, src: "taste", ids: t.evidence.slice(0, 3), text: `从记录里归纳：${t.label}` });
  }
  if (!votes.length) return null;
  // 每颗键有几票、出自几处（同一种行为在记录里最多记 2 票）
  const PR = { answer: 0, record: 1, next: 2, taste: 3 };
  const firstSrc = (key) => Math.min(...votes.filter((v) => v.key === key).map((v) => PR[v.src]));
  const agg = new Map();
  votes.forEach((v, i) => {
    const k = agg.get(v.key) || { key: v.key, n: 0, src: 0, records: 0, first: i };
    if (v.src === "record" && ++k.records > 2) return;
    k.n++;
    k.src++;
    agg.set(v.key, k);
  });
  // 回答过的键整体排前；组内票数多的在前，一样多时先出现的在前
  const rank = [...agg.values()].sort((x, y) => (firstSrc(x.key) === 0 ? 0 : 1) - (firstSrc(y.key) === 0 ? 0 : 1) || y.n - x.n || x.first - y.first);
  const top = [];
  for (const k of rank) {
    const take = Math.min(3 - top.length, k.src >= 3 ? 3 : k.src >= 2 ? 2 : 1);
    for (let n = 0; n < take; n++) top.push(k.key);
    if (top.length >= 3) break;
  }
  const code = resolve(top);
  const p = info(code);
  if (!p) return null;
  // 最有说服力的依据：取定下这颗键的那几票，回答优先
  const used = votes.filter((v) => top.includes(v.key)).sort((x, y) => ({ answer: 0, next: 1, record: 2, taste: 3 })[x.src] - ({ answer: 0, next: 1, record: 2, taste: 3 })[y.src]);
  const seenT = new Set();
  const evidence = [];
  for (const v of used) {
    const sig = v.src + v.text;
    if (seenT.has(sig)) continue;
    seenT.add(sig);
    evidence.push(v.src === "answer" || v.src === "next" ? { type: "answer", id: v.qid, text: v.text, answer: v.label, key: v.key } : { type: "highlight", ids: v.ids, text: titleOf(v.ids[0]) || v.text, why: v.text, key: v.key, src: v.src });
    if (evidence.length >= 2) break;
  }
  const all = votes.map((v) => ({ ...v, title: v.src === "record" ? titleOf(v.ids[0]) : "" }));
  return {
    code, tier: p.tier, tierName: TIERS[p.tier], title: p.name, blurb: p.blurb, story: p.story, trait: p.trait || "",
    color: p.color, color2: p.color2, keys: code.split("+"), keyName: keyName(code),
    tentative: votes.length < 3, votes: all, top, evidence,
    // 计分表：每颗键实际记了几票（记录里的同一种行为最多记 2 票）、出自哪几处
    tally: rank.map((k) => ({ key: k.key, n: k.n, src: [...new Set(votes.filter((v) => v.key === k.key).map((v) => v.src))], in: top.includes(k.key) })),
    keywords: top.map((k) => KEYS[k]),
  };
}

// 图鉴：16 款按原顺序分四档。obtained 是本人拿到过的键位（今年和历年档案里的）；光看不算收集
export function gallery(obtained = new Set()) {
  const out = new Map(TIER_ORDER.map((tier) => [tier, { tier, name: TIERS[tier], items: [] }]));
  for (const code of ORDER) {
    const p = info(code);
    if (!p) continue;
    out.get(p.tier)?.items.push({ code, name: p.name, blurb: p.blurb, story: p.story, trait: p.trait || "", keys: code.split("+"), keyName: keyName(code), mine: obtained.has(code) });
  }
  return [...out.values()];
}
