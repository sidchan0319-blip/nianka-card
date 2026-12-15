// 问答：核对完亮点、动手设计之前，在本机从勾选的记录里找「答案不同、首推就不同」的问题。
// 答案只影响画像、人格卡和来年推荐；改答、撤来源都在本机重算，不重跑识别和设计，也不多发一个请求。
// 提问和排序只看作品自己的标签（shared/catalog.js）：两部以上的记录对得上同一个标签才拿来说事，同月不算联系，歌名撞地名不出题。
import { CATALOG, TAGS, tagsOf, kbCreator, knownAll, keyOf, norm } from "../shared/catalog.js";
import { tastes } from "./profile.js";

const KINDS = ["film", "music", "game"]; // 有标签、能提问的三类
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

// 今年记录里、对得上标签的作品。同一个作品在两份报告里各出现一次时并成一条，平台都记下
export function seenWorks(a = {}, kind) {
  if (!KINDS.includes(kind)) return [];
  const items = (Array.isArray(a.items) ? a.items : []).filter(Boolean);
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const text = (x) => [x?.title, x?.keyInfo, x?.rawData, x?.copy].filter(Boolean).join(" ");
  const quoted = (s) => [...String(s ?? "").matchAll(/《([^》]{1,30})》/g)].map((m) => m[1].trim());
  const found = new Map();
  const add = (title, creator, it) => {
    const t = strip(title);
    if (!looksTitle(t)) return;
    const tags = tagsOf(kind, t);
    if (!tags) return;
    const k = norm(t).split(/[：:]/)[0];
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

// 候选与排序：排除今年记录里出现过的作品和创作者，按偏好权重排，同分时陌生一点的在前。
// penalty：这一题里没被选中的其它选项。同时像它们的候选要减分——选了「黑白光影」，就推最像黑白光影、最不那么悬念的那部
export function rankWorks(kind, weights, a, seed = 0, { limit = 3, penalty = [] } = {}) {
  const list = CATALOG[kind];
  if (!list || !Object.keys(weights || {}).length) return [];
  const seen = knownAll(a || {});
  const whole = flat(JSON.stringify(a?.highlights || []) + JSON.stringify(a?.items || []) + JSON.stringify(a?.connections || []));
  const seenCreators = new Set(seenWorks(a, kind).map((w) => norm(w.creator)).filter(Boolean));
  const part = (c) => String(c).split(/\s*[·•、&/]\s*|\s+和\s+|\s+与\s+/).map(norm).filter((p) => p.length >= 2);
  const live = list.filter((e) => {
    if (seen.titles.has(norm(e.t)) || whole.includes(norm(e.t))) return false;
    if (e.nq) return true;
    const names = part(e.c);
    return !names.some((p) => seen.creators.has(p) || seenCreators.has(p) || whole.includes(p));
  });
  const ranked = live
    .map((e) => {
      const tags = tagsOf(kind, e.t) || [];
      const hits = tags.filter((t) => weights[t]);
      const score = hits.reduce((s, t) => s + weights[t], 0) - 1.5 * tags.filter((t) => t in penalty || penalty.includes(t)).length;
      return { e, score, hits };
    })
    .filter((x) => x.score > 0)
    // 同分：先看陌生的那几部（tier 大的多半没碰过），再用种子打散，同一次生成里顺序不变
    .sort((x, y) => y.score - x.score || (y.e.tier || 0) - (x.e.tier || 0) || seededLt(seed, norm(x.e.t)) - seededLt(seed, norm(y.e.t)));
  // 名录里顺着同一作者、同一地方往外推的那几项只作兜底，排在最后

  return [...ranked.filter((x) => !x.e.near), ...ranked.filter((x) => x.e.near)].slice(0, limit);
}
// 轻量的确定性打散：同一次生成里同名作品拿到的随机数一样
const seededLt = (seed, s) => {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return (h % 1000) / 1000;
};

const shortName = (c) => String(c || "").split(/[·•]/).filter(Boolean).pop() || "";
const CN = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九"];
const cn = (n) => CN[n] || String(n);
const META = {
  film: { verb: "看", unit: "部", next: "下一部最想看", who: "常看的片" },
  music: { verb: "听", unit: "首", next: "下一张最想听", who: "常听的歌" },
  game: { verb: "玩", unit: "款", next: "下一款最想玩", who: "常玩的游戏" },
};
export const labelOf = (kind, tag) => TAGS[kind]?.[tag]?.[0] || tag;

// 出题：每类先看记录里的作品带哪些标签，再按每个选项各排一次候选。至少两个选项各有匹配作品、首推又不同，才值得问
export function buildQuestions(a = {}) {
  const out = [];
  for (const kind of KINDS) {
    const works = seenWorks(a, kind);
    if (works.length < 2) continue;
    const tally = new Map();
    for (const w of works) for (const t of w.tags) (tally.get(t) || tally.set(t, []).get(t)).push(w);
    const tried = [...tally.entries()]
      .sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0]))
      .slice(0, 4)
      .map(([tag, ws]) => ({ tag, n: ws.length, label: labelOf(kind, tag) }));
    // 每个选项各排一次：选它，就推最像它、最不像同题其它选项的作品
    for (const o of tried) o.picks = rankWorks(kind, { [o.tag]: 4 }, a, 0, { penalty: tried.filter((x) => x.tag !== o.tag).map((x) => x.tag) }).map((x) => x.e.t);
    const valid = [], firsts = new Set();
    for (const o of tried) {
      if (valid.length >= 3) break;
      if (!o.picks.length || firsts.has(norm(o.picks[0]))) continue; // 推不出东西，或者和前面的选项首推一样，问了也分不出
      firsts.add(norm(o.picks[0]));
      valid.push(o);
    }
    if (valid.length < 2) continue;
    // 区分度：首推有几种，前三里互相重合的有几部
    const overlap = valid.reduce((s, o, i) => s + valid.slice(i + 1).reduce((m, p) => m + o.picks.filter((t) => p.picks.includes(t)).length, 0), 0) / valid.length;
    const by = new Map();
    for (const w of works) if (w.creator) (by.get(w.creator) || by.set(w.creator, []).get(w.creator)).push(w);
    const top = [...by.entries()].sort((x, y) => y[1].length - x[1].length)[0];
    const m = META[kind];
    const stem = top && top[1].length >= 2 && top[1].length >= works.length - 1 ? `${m.verb}了${cn(top[1].length)}${m.unit}${shortName(top[0])}，${m.next}什么？` : `今年${m.verb}的这些，${m.next}什么？`;
    out.push({
      id: `q_${kind}`, kind, stem, options: valid.map(({ tag, n, label, picks }) => ({ tag, n, label, picks })),
      works: works.map(({ title, creator, tags, ids, platforms }) => ({ title, creator, tags, ids, platforms })),
      score: firsts.size + (3 - overlap) / 3 + Math.min(works.length, 6) / 10,
    });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 3);
}

// 答案变成偏好权重：本人选的标签最重；两部以上作品都带的标签算口味；答「都不是」的，这一类记录不拿来说事
export function prefOf(a, questions = [], answers = {}) {
  const out = {};
  for (const kind of KINDS) {
    const works = seenWorks(a, kind);
    const q = questions.find((x) => x.kind === kind);
    const ans = q ? answers[q.id] : undefined;
    const weights = {};
    const tally = new Map();
    for (const w of works) for (const t of w.tags) tally.set(t, (tally.get(t) || 0) + 1);
    if (q && ans && ans !== "none") weights[ans] = 4; // 回答了：只按回答排，和出题时的试排一致
    else if (!(q && ans === "none")) for (const [t, n] of tally) if (n >= 2) weights[t] = Math.min(2, n * 0.5);
    out[kind] = { weights, works, answer: q && ans && ans !== "none" ? ans : "", denied: Boolean(q && ans === "none"), q };
  }
  return out;
}

// 来年推荐：每一类给最多三条候选。理由先写本人的口味（回答，或两部以上作品共有的标签），再写这部新作哪里对味
export function recommend(a, questions, answers, { seed = 0, kind, likes = [] } = {}) {
  const p = prefOf(a, questions, answers)[kind];
  if (!p || p.denied) return [];
  const picks = rankWorks(kind, p.weights, a, seed, { penalty: p.answer ? p.q.options.map((o) => o.tag).filter((t) => t !== p.answer) : [] }).map(({ e, hits }) => {
    const lead = hits.slice().sort((x, y) => (p.answer === y) - (p.answer === x) || p.weights[y] - p.weights[x])[0];
    const label = labelOf(kind, lead);
    const m = META[kind];
    const basis = [...new Set(p.works.filter((w) => w.tags.includes(lead)).flatMap((w) => w.ids))];
    const anchor = p.answer ? `因为你说${m.next}「${label}」` : `因为你今年${m.who}里多的是「${label}」`;
    const title = e.nq ? e.t : `《${e.t.split(/[：:]/)[0]}》`;
    const fit = likes.filter((t) => FIT[kind].includes(t.key)).sort((x, y) => y.strength - x.strength)[0];
    return { title: e.t, creator: e.c, year: e.y ?? null, pref: anchor, basis: basis.length ? basis : (fit?.evidence || []).slice(0, 1), reason: `${anchor}，给你${title}。${e.why}。`, hits, tag: label };
  });
  // 没有标签能当理由时，退一步用画像里的偏好（偏爱的气质、是不是一个人上路），但不再拿一条不相干的记录凑数
  if (!picks.length && likes.length) {
    const m = META[kind];
    const fit = likes.filter((t) => FIT[kind].includes(t.key)).sort((x, y) => y.strength - x.strength)[0];
    if (fit) {
      const pref = fit.key === "mood" ? `偏爱${fit.tags.slice(0, 2).join("、")}的字眼` : fit.prefS || fit.pref;
      for (const { e, hits } of rankWorksTastes(kind, fit, a, seed)) picks.push({ title: e.t, creator: e.c, year: e.y ?? null, pref, basis: fit.evidence.slice(0, 2), reason: `因为你今年${pref}，给你${e.nq ? e.t : `《${e.t.split(/[：:]/)[0]}》`}。${e.why}。`, hits });
    }
  }
  return picks.slice(0, 3);
}
// 每一类借哪几条画像偏好来说理由（没有标签可用时才轮到）
const FIT = { music: ["mood", "voice"], film: ["mood", "again"], game: ["mood"], read: ["again", "mood"], sport: ["rhythm", "solo"], travel: ["solo", "mood"], health: ["rhythm"], spend: ["rhythm"] };
function rankWorksTastes(kind, fit, a, seed) {
  const list = CATALOG[kind];
  if (!list) return [];
  const seen = knownAll(a || {});
  const whole = flat(JSON.stringify(a?.highlights || []) + JSON.stringify(a?.items || []));
  const part = (c) => String(c).split(/\s*[·•、&/]\s*/).map(norm).filter((x) => x.length >= 2);
  return list
    .filter((e) => !seen.titles.has(norm(e.t)) && !whole.includes(norm(e.t)) && (e.nq || !part(e.c).some((x) => seen.creators.has(x) || whole.includes(x))))
    .map((e) => ({ e, hits: (e.g || []).filter((w) => fit.tags.includes(w)) }))
    .filter((x) => x.hits.length)
    .sort((x, y) => y.hits.length - x.hits.length || (y.e.tier || 0) - (x.e.tier || 0) || seededLt(seed, norm(x.e.t)) - seededLt(seed, norm(y.e.t)))
    .slice(0, 3)
    .map((x) => ({ ...x, e: { ...x.e, near: 0 } }));
}

// 人格卡：一句好玩的称号、一句短评、点得开的依据。没有回答、也从记录里归纳不出偏好时，不出这张卡
// 六个字以上的称号从中间断开（「失真吉他 / 爱好者」），版式上两行比把一个词拆开好看
const splitTitle = (t) => (typeof t === "string" && t.length >= 6 ? `${t.slice(0, Math.ceil(t.length / 2))}\n${t.slice(Math.ceil(t.length / 2))}` : t);
const PERSONA = { voice: "耳机常驻民", again: "复读机成精", solo: "独行动物", mood: "意象收集者", rhythm: "节气型选手" };
export function buildPersona(a = {}, questions = [], answers = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []);
  const titleOf = (id) => hls.find((x) => x?.id === id)?.title || "";
  const asked = questions.map((q) => [q, answers[q.id]]).find(([, v]) => v && v !== "none");
  if (asked) {
    const [q, tag] = asked;
    const [label, title] = TAGS[q.kind]?.[tag] || [tag, tag];
    const m = META[q.kind];
    const names = q.works.filter((w) => w.tags.includes(tag)).map((w) => `《${w.title}》`);
    return {
      source: "answer", kind: q.kind, tag, title: splitTitle(title),
      blurb: `${q.stem.replace(/什么？$/, "")}「${label}」。`,
      keywords: [label, ...q.options.filter((o) => o.tag !== tag).map((o) => o.label)].slice(0, 4),
      evidence: [{ type: "answer", id: q.id, text: q.stem, answer: label }, ...q.works.filter((w) => w.tags.includes(tag)).map((w) => ({ type: "highlight", ids: w.ids, text: `《${w.title}》${w.creator ? ` · ${shortName(w.creator)}` : ""}` }))].slice(0, 5),
      names,
    };
  }
  const likes = tastes(a);
  const top = likes.find((t) => t.evidence.length >= 2 || t.strength >= 50);
  if (!top) return null;
  return {
    source: "taste", key: top.key, title: PERSONA[top.key] || "年度常客",
    blurb: top.statement,
    keywords: [top.keyword],
    evidence: top.evidence.map((id) => ({ type: "highlight", ids: [id], text: titleOf(id) })).filter((x) => x.text),
  };
}

// 有证据的跨 App 联系：同一个作品或同一个人，出现在两家不同的记录里，并且各自能指回一条亮点。同月不算
export function findLinks(a = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => activeHl(x) && x.id);
  const text = (x) => [x?.title, x?.keyInfo, x?.rawData, x?.copy].filter(Boolean).join(" ");
  const items = (Array.isArray(a.items) ? a.items : []).filter(Boolean);
  const out = [];
  const push = (label, who, kind) => {
    const n = flat(label);
    const ids = hls.filter((x) => flat(text(x)).includes(n)).map((x) => x.id);
    const idx = [...new Set(items.filter((it) => flat([it.summary, it.subject, ...(it.facts || []).map((f) => f?.value), ...(it.items || []).map((r) => r?.label)].join(" ")).includes(n)).map((it) => it.index))];
    const platforms = [...new Set(idx.map((i) => items.find((it) => Number(it.index) === Number(i))?.platform).filter(Boolean))];
    if (platforms.length < 2) return;
    const sources = hls.filter((x) => (x.sourceImages || []).some((i) => idx.includes(Number(i)))).map((x) => x.id);
    const evidence = [...new Set([...ids, ...sources])];
    if (evidence.length < 2) return;
    out.push({ id: `l${out.length + 1}`, label, who, kind, platforms, evidence });
  };
  for (const kind of KINDS) for (const w of seenWorks(a, kind)) if (w.platforms.length >= 2 && w.title) push(w.title, w.creator, kind);
  // 同一个人：歌手、作者、导演在两份报告里都被提到
  const names = new Map();
  for (const it of items) {
    const platform = String(it.platform || "").trim();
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
  for (const [name, set] of names) if (set.size >= 2) push(name, name, "creator");
  return out.slice(0, 6);
}
