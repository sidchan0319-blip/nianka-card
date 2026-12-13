// 跨 App 个人画像：从这次确认过的亮点里归纳出几个倾向，逐年存在这台设备的浏览器里。
// 每个维度都回到具体的亮点；数值是归纳出来的倾向度，不是平台给的原始数据。
import { state } from "./store.js";

export const YEAR = 2026;
const KEY = "nianka.profile.v1";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// ---------- 归纳 ----------
// 类目维度来自这次认出来的类别；其余几个维度只看素材本身的样子（照片比例、按月覆盖、来源多少……）。
// 全部从 state.analysis 里算，没有写死的维度模板。
export function buildProfile() {
  const a = state.analysis || {};
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => x && x.include !== false && x.id);
  const conns = (Array.isArray(a.connections) ? a.connections : []).filter((c) => c && c.include !== false);
  const items = Array.isArray(a.items) ? a.items : [];
  const byIdx = new Map(items.map((it) => [Number(it.index), it]));
  const ids = hls.map((x) => x.id);
  const dim = (key, label, value, evidence, note) => ({ key, label, value: Math.max(0, Math.min(100, Math.round(value))), evidence, note });

  // 每个类目：几条亮点、几张素材、多少项数据、覆盖几个月
  const cats = new Map();
  for (const hl of hls) {
    const name = String(hl.category || "其他").slice(0, 12);
    const c = cats.get(name) || { name, n: 0, img: new Set(), facts: 0, months: new Set(), ids: [] };
    c.n++;
    c.ids.push(hl.id);
    for (const i of Array.isArray(hl.sourceImages) ? hl.sourceImages : []) {
      const it = byIdx.get(Number(i));
      if (!it || c.img.has(i)) continue;
      c.img.add(i);
      c.facts += (Array.isArray(it.facts) ? it.facts.length : 0) + (Array.isArray(it.items) ? it.items.length : 0);
      for (const m of Array.isArray(it.months) ? it.months : []) {
        const mm = num(m?.m);
        if (mm >= 1 && mm <= 12) c.months.add(mm);
      }
    }
    cats.set(name, c);
  }
  const raw = (c) => c.n * 2.4 + Math.min(c.img.size, 8) * 1.6 + Math.min(c.facts, 30) / 4 + c.months.size * 0.35;
  const catList = [...cats.values()].sort((x, y) => raw(y) - raw(x));
  const top = Math.max(1, ...catList.map(raw));
  const catDims = catList.map((c) => dim(`c:${c.name}`, c.name, 14 + 82 * Math.sqrt(raw(c) / top), c.ids, [`${c.n} 条亮点`, `${c.img.size} 张素材`, c.months.size ? `覆盖 ${c.months.size} 个月` : ""].filter(Boolean).join(" · ")));

  const photos = items.filter((it) => it?.type === "photo");
  const reports = items.filter((it) => it?.type === "app_report" || it?.type === "bill");
  const facts = reports.reduce((s, it) => s + (Array.isArray(it.facts) ? it.facts.length : 0) + (Array.isArray(it.items) ? it.items.length : 0), 0);
  const months = new Set(items.flatMap((it) => (Array.isArray(it.months) ? it.months : []).map((m) => num(m?.m)).filter((m) => m >= 1 && m <= 12)));
  const places = new Set(items.map((it) => String(it.platform || "").trim()).filter(Boolean));
  const of = (test) => {
    const hit = hls.filter(test).map((x) => x.id);
    return hit.length ? hit : ids;
  };
  const linked = new Set(conns.flatMap((c) => (Array.isArray(c.evidence) ? c.evidence : []).filter((id) => ids.includes(id))));
  const photoIdx = new Set(photos.map((it) => Number(it.index)));
  const monthIdx = new Set(items.filter((it) => Array.isArray(it.months) && it.months.length).map((it) => Number(it.index)));
  const head = catList[0];
  const extra = [
    dim("link", "跨 App 连接", Math.min(96, 26 * conns.length), linked.size ? [...linked] : ids, conns.length ? `${conns.length} 次跨平台重合` : "这次没有发现跨平台的重合"),
    dim("photo", "影像记录", items.length ? (photos.length / items.length) * 96 : 0, of((x) => (x.sourceImages || []).some((i) => photoIdx.has(Number(i)))), items.length ? `${photos.length} 张照片，共 ${items.length} 张素材` : "这次没有素材"),
    dim("span", "时间跨度", months.size * 8, of((x) => (x.sourceImages || []).some((i) => monthIdx.has(Number(i)))), months.size ? `记录覆盖 ${months.size} 个月` : "素材里没有按月的数据"),
    dim("dense", "记录密度", reports.length ? Math.min(96, (facts / reports.length) * 5.3) : 0, ids, reports.length ? `每份报告平均 ${(facts / reports.length).toFixed(1)} 项数据` : "素材里没有年度报告"),
    dim("wide", "素材广度", Math.min(96, (places.size + cats.size) * 7), ids, `${places.size} 个来源 · ${cats.size} 个类别`),
    dim("focus", "重点集中", head ? 20 + 76 * (head.n / Math.max(1, hls.length)) : 0, head ? head.ids : ids, head ? `${head.name}占 ${head.n} / ${hls.length} 条亮点` : "这次没有亮点"),
  ];

  // 六到八个维度：类目维度在前，不够的用素材维度的补
  const target = Math.min(8, Math.max(6, catDims.length + 3));
  const dimensions = [...catDims.slice(0, target - 2), ...extra].slice(0, target);

  const labels = catDims.slice(0, 3).map((d) => d.label);
  const oneLine =
    labels.length >= 3
      ? `这一年，你在${labels[0]}、${labels[1]}和${labels[2]}留下的记录最多。`
      : labels.length === 2
        ? `这一年，你在${labels[0]}和${labels[1]}留下的记录最多。`
        : `这一年，${labels[0] || "这里"}是你留下记录最多的地方。`;
  // 关键词：有的话先用设计里写的那几个（身份卡），再补上记录最多的类目
  const said = (state.plan?.cards || []).flatMap((c) => (Array.isArray(c.keywords) ? c.keywords : [])).filter((k) => typeof k === "string" && k.trim());
  const keywords = [...new Set([...said.slice(0, 3), ...catDims.map((d) => d.label).filter((l) => l !== "其他")])].slice(0, 5);

  const prev = previousProfile(YEAR);
  const growth = prev
    ? dimensions.map((d) => {
        const o = (prev.dimensions || []).find((x) => x?.key === d.key);
        if (!o || !Number.isFinite(o.value)) return { key: d.key, delta: null, text: `${prev.year} 年还没有这一项` };
        const delta = d.value - o.value;
        return { key: d.key, delta, text: delta === 0 ? `和 ${prev.year} 年持平` : delta > 0 ? `比 ${prev.year} 年高 ${delta}` : `比 ${prev.year} 年低 ${-delta}` };
      })
    : [];

  return { schema: 1, year: YEAR, generatedAt: new Date().toISOString(), seed: state.seed || 0, oneLine, keywords, dimensions, growth };
}

// ---------- 本地逐年累积 ----------
export function loadProfiles() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "null");
    if (data && typeof data === "object" && data.years && typeof data.years === "object") return { years: data.years };
  } catch {}
  return { years: {} };
}

export function previousProfile(year = YEAR) {
  const years = loadProfiles().years;
  const past = Object.keys(years).map(Number).filter((y) => y < year && Array.isArray(years[y]?.dimensions));
  return past.length ? years[Math.max(...past)] : null;
}

// 每次生成之后写一次；浏览器不让存（无痕模式、空间满了）也不影响别的功能
export function writeProfile() {
  try {
    const store = loadProfiles();
    const profile = buildProfile();
    store.years[YEAR] = profile;
    localStorage.setItem(KEY, JSON.stringify({ years: store.years }));
    return profile;
  } catch (e) {
    console.warn(e);
    return null;
  }
}

// 这次勾选的亮点条数：PDF 上的说明要用
export const selectedCount = () => (state.analysis?.highlights || []).filter((x) => x && x.include !== false).length;
