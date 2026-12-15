// 跨 App 个人画像：先从这次确认过的亮点里读出几条偏好（反复听谁、绕回去哪本、偏爱什么字眼……），再归纳出几个倾向，逐年存在这台设备的浏览器里。
// 每个维度、每条判断都回到具体的亮点；数值是归纳出来的倾向度，不是平台给的原始数据。
import { state } from "./store.js";
import { buildPersona } from "./keycap.js";

export const YEAR = 2026; // 示例素材的年份；真实总结的年份由本人选（state.year），没选就是今年
const KEY = "nianka.profile.v1";
const yearNow = () => Number(state.year) || new Date().getFullYear();
// 标成「工作需要」「被动听的」的亮点不拿来说口味
const active = (x) => x && x.include !== false && x.mood !== "work" && x.mood !== "passive";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// ---------- 内容层 ----------
// 读 analysis 里的具体内容：反反复复出现的是谁、绕回去最多的是哪本、偏爱什么样的字眼、是不是一个人上路、一年里有什么固定节奏。
// 每一条都指回真实的亮点，写进判断的专名都从 analysis 里原样取；读不出内容的那一条就不出。
// 归纳出的偏好也交给签卡去挑候选（fortune.js）：tags 是偏好的字眼，pref 是「因为你今年……」里的那半句。
const IMAGERY = [
  // [这一族, 词]：同一族的字眼出现在两部以上的作品名里，才算偏爱这一种气质
  ["open", /星|山|海|岛|月亮|月光|月色|明月|天空|路|途|风|云|雪|湖|河|江|原野|草原|高原|荒原|沙漠|远方/],
  ["alone", /一个人|独自|孤独|寂寞|晚安|失眠|夜|晚/],
  ["city", /城市|街|地铁|楼|北京|上海|广州|深圳|杭州|成都|武汉|西安|南京|香港|台北|出租|上班|下班|加班|打工|快递|外卖|租房|房东|公司|办公室/],
  ["warm", /妈妈|母亲|父亲|爸爸|朋友|春天|夏天|阳光|微笑|温柔|厨房|晚餐|生日|邻居|爱人|恋人/],
  ["leave", /告别|离开|再见|后来|失去|想念|想家|乡愁|故乡|回家/],
];
const FAMILY = { open: ["偏爱开阔的意象", "开阔"], alone: ["偏爱孤独的气质", "孤独"], city: ["偏爱城市日常的题材", "城市日常"], warm: ["偏爱生活里的暖意", "暖意"], leave: ["偏爱离别和故乡的题材", "故乡"] };
const SCOPE = { song: "反复听的歌", book: "翻得最多的书", film: "追过的片" };
const WORD_ORDER = "星山海洋月天空夜路风云雪湖河江岛原"; // 同样命中时，先写更有画面的那个字
const ROAD = ["自驾", "出国", "徒步", "骑行", "旅行", "露营", "爬山", "看海"]; // 「一个人」后面跟的、上路的事
const LIFE = ["吃饭", "看病", "过年", "跑步", "住"]; // 「一个人」后面跟的、日常的事
const PRI = ["voice", "solo", "again", "mood", "rhythm"]; // 拼一句话时的先后：最能说明「这是个什么样的人」的在前
const seasonOf = (m) => (m >= 3 && m <= 5 ? "春" : m >= 6 && m <= 8 ? "夏" : m >= 9 && m <= 11 ? "秋" : "冬");
const strip = (s) => String(s ?? "").replace(/^《|》$/g, "").trim();
const rank = (w) => {
  const i = WORD_ORDER.indexOf(w[0]);
  return i < 0 ? 99 : i;
};
// 书名、歌名里的题材：送快递、上班算「打工」；带地名算「城市」。签卡拿它去找同题材、不同作者的书
const FIELD = [
  [/快递|外卖|骑手|送餐|打工|上班|工作|工厂|工地|车间|服务员|零工|日结|司机/, ["打工", "上班"]],
  [/北京|上海|广州|深圳|杭州|成都|武汉|县城|小镇|城市|城中村/, ["城市", "街"]],
  [/跑步|马拉松|徒步|骑行|爬山|健身/, ["跑步", "走路"]],
  [/睡|梦|失眠/, ["睡觉"]],
  [/钱|消费|穷|富|理财|经济|工资|房价/, ["花钱"]],
  [/孤独|一个人|独自|寂寞/, ["一个人", "孤独"]],
  [/母亲|父亲|妈妈|爸爸|家|孩子|亲人/, ["家", "母亲", "父亲"]],
  [/离开|故乡|回乡|乡愁|搬家/, ["离开", "故乡", "回家"]],
];
const fieldOf = (title) => FIELD.filter(([re]) => re.test(title)).flatMap(([, tags]) => tags);
const wordsIn = (title) => [...new Set(IMAGERY.flatMap(([, re]) => String(title ?? "").match(new RegExp(re.source, "g")) || []))].sort((x, y) => rank(x) - rank(y));
const PHOTO = { 旅行: "在路上拍的", 出行: "在路上拍的", 运动: "运动中的瞬间", 音乐: "演出现场", 阅读: "书桌边", 生活: "日常的样子", 城市: "城市的街角" };
// 名字得像名字：指标名、表头、单位这些不算
const looksTitle = (s) => {
  const t = strip(s);
  return t.length > 0 && t.length <= 30 && !/时长|播放|次数|首歌|分钟|小时|公里|总数|累计|合计|报告|统计|名称|歌手|作者|天数|最多|最高|最低|最长|最常|平均|单次|占比|排名|数量|状态|标题|周期|数据|截止|月份|时间|年度|之书|最爱|距离|里程|配速|卡路里|书籍|页数|字数|评分|等级|金额|消费|支出|收入|完成/.test(t);
};
const looksArtist = (s) => {
  const t = strip(s);
  return t.length > 0 && t.length <= 20 && !/\d/.test(t) && !/歌手|艺人|作者|名称|类型|备注|单位|未知|其他|循环|最多|最少|最常|单曲|热门|排行|第一|置顶|头条|推荐|收藏|播放|^乐队$|^无$/.test(t);
};
const mode = (list) => list.slice().sort((x, y) => list.filter((v) => v === y).length - list.filter((v) => v === x).length)[0] || "";

// 素材里这件事叫什么（「跑步」「听歌」……），按月的起落拿它来说
function verbOf(it) {
  const p = `${it.platform || ""} ${it.category || ""} ${(it.months || [])[0]?.unit || ""}`;
  if (/骑/.test(p)) return "骑行";
  if (/跑|配速|公里/.test(p)) return "跑步";
  if (/步/.test(p)) return "走路";
  if (/健身|keep/i.test(p)) return "健身";
  if (/睡/.test(p)) return "睡觉";
  if (/书|读/.test(p)) return "读书";
  if (/音乐|听|歌|播/.test(p)) return "听歌";
  if (/消费|支付|账单|花/.test(p)) return "花钱";
  if (/出行|旅行|地图|足迹/.test(p)) return "出行";
  if (/剧|影|视频/.test(p)) return "看剧";
  if (/游戏/.test(p)) return "打游戏";
  return String(it.category || "记录").slice(0, 4);
}

// 只看 analysis，不碰界面：画像和签卡都用它
export function tastes(a = {}) {
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => active(x) && x.id);
  // 被标掉的亮点用过的素材，也不再从里面读内容
  const used = new Set(hls.flatMap((x) => (x.sourceImages || []).map(Number)));
  const items = (Array.isArray(a.items) ? a.items : []).filter((it) => it && (!used.size || used.has(Number(it.index))));
  const text = (x) => [x?.title, x?.keyInfo, x?.rawData, x?.copy].filter(Boolean).join(" ");
  const flat = (s) => String(s ?? "").replace(/[\s《》“”"'‘’·，。、；！？,.!?;:：「」（）()]/g, "").toLowerCase();
  // 一段内容落在哪几条亮点里：先找文字里提到它的，没有就找用了这张素材的，再没有就回到全部亮点
  const ev = (needle, idx) => {
    const n = flat(needle);
    const hit = n ? hls.filter((x) => flat(text(x)).includes(n)).map((x) => x.id) : [];
    if (hit.length) return hit;
    const by = idx == null ? [] : hls.filter((x) => (x.sourceImages || []).map(Number).includes(Number(idx))).map((x) => x.id);
    return by.length ? by : hls.map((x) => x.id);
  };
  const out = [];
  if (!hls.length) return out;

  // 反复听的声音：歌单和年度歌手里出现最多、放得最久的那一个
  const tally = new Map();
  const bump = (artist, song, plays, idx) => {
    const k = strip(artist);
    if (!looksArtist(k) || k.length > 30) return;
    const o = tally.get(k) || { plays: 0, song: "", songPlays: 0, idx };
    o.plays += Number(plays) || 0;
    if (looksTitle(song) && (Number(plays) || 0) >= o.songPlays) [o.song, o.songPlays] = [strip(song), Number(plays) || 0];
    tally.set(k, o);
  };
  for (const it of items) {
    const music = it.category === "音乐" || /音乐|听歌|歌单|播放/.test(`${it.platform || ""} ${it.summary || ""}`);
    for (const s of it.topSongs || []) bump(s.artist, s.title, s.plays, it.index);
    if (!music) continue;
    for (const x of it.items || []) if (looksArtist(x.sub)) bump(x.sub, x.label, x.value, it.index);
    for (const f of it.facts || []) {
      const lab = String(f?.label ?? ""), val = String(f?.value ?? "");
      if (/歌手|艺人|乐队|演唱/.test(lab)) bump(val, "", 0, it.index);
      const m = /《([^》]+)》\s*[·\-—]?\s*([^\s，,；;。]+)/.exec(val);
      if (m) bump(m[2], m[1], 0, it.index);
    }
  }
  const top = [...tally.entries()].sort((x, y) => y[1].plays - x[1].plays || y[1].songPlays - x[1].songPlays)[0];
  if (top) {
    const [artist, o] = top;
    const evidence = ev(artist, o.idx);
    // 素材里没留下歌名时，到亮点里找「《歌名》N 次」
    let song = o.song;
    if (!song) {
      const rows = hls
        .filter((x) => flat(text(x)).includes(flat(artist)))
        .flatMap((x) => [...text(x).matchAll(/《([^》]{1,30})》[^\n。；;]{0,14}?(\d[\d,]*)\s*次/g)].map((m) => ({ t: m[1].trim(), n: Number(String(m[2]).replace(/,/g, "")) })))
        .filter((r) => looksTitle(r.t))
        .sort((x, y) => y.n - x.n);
      if (rows[0]) song = rows[0].t;
    }
    out.push({
      key: "voice", label: "反复听的声音",
      statement: song ? `今年耳机里来回放的，是${artist}，一首《${song}》听了一遍又一遍。` : `今年耳机里来回放的，是${artist}。`,
      evidence, strength: Math.min(90, 64 + 8 * evidence.length), tags: wordsIn(song),
      pref: `耳机里放着${artist}`, prefS: artist.length > 6 ? "反复听着同一把声音" : `耳机里放着${artist}`, short: `耳机里多是${artist}`, keyword: "同一把声音", frag: `耳机里放着${artist}`,
    });
  }

  // 绕回去最多的一本：年度之书、重读遍数；都没有就取书单里排第一的
  const books = [];
  for (const it of items) {
    const reading = it.category === "阅读" || /读|书/.test(`${it.platform || ""} ${it.category || ""}`);
    if (!reading) continue;
    for (const f of it.facts || []) {
      const lab = String(f?.label ?? ""), v = `${f?.value ?? ""} ${f?.raw ?? ""}`;
      const m = /《([^》]+)》/.exec(v);
      if (!m || !looksTitle(m[1]) || !/书|读|作者|遍/.test(lab + v)) continue;
      const n = Number((/(\d+)\s*遍/.exec(v) || [])[1]) || 0, star = /年度|最爱/.test(lab);
      books.push({ title: m[1].trim(), n, star, score: (star ? 100 : 50) + n, idx: it.index });
    }
    for (const x of it.items || []) if (looksTitle(x.label) && (/《/.test(String(x.label)) || looksArtist(x.sub))) books.push({ title: strip(x.label), n: 0, star: false, score: Math.min(40, Number(x.value) || 0), idx: it.index });
  }
  // 素材里只留下了「年度之书 3 遍」这种没书名的：到亮点里找「年度之书《……》」
  for (const hl of hls) {
    const t = text(hl);
    if (!/之书|图书|最爱|重读|读了\s*\d+\s*遍|翻了\s*\d+\s*遍/.test(t)) continue;
    const m = /《([^》]+)》/.exec(t);
    if (!m || !looksTitle(m[1])) continue;
    const n = Number((/(\d+)\s*遍/.exec(t) || [])[1]) || 0, star = /年度|最爱/.test(t);
    books.push({ title: m[1].trim(), n, star, score: (star ? 90 : 40) + n, idx: hl.sourceImages?.[0] });
  }
  const book = books.sort((x, y) => y.score - x.score)[0];
  if (book) {
    const { title } = book;
    const statement = book.n >= 2 ? `《${title}》读了一遍又一遍，是今年绕回去最多的一本。` : book.star ? `《${title}》是你的年度之书，也是绕回去最多的一本。` : `《${title}》在你的书单里排第一，是绕回去最多的一本。`;
    const name = title.length > 12 ? "一本书" : `《${title}》`;
    out.push({ key: "again", label: "绕回去最多的一本", statement, evidence: ev(title, book.idx), strength: Math.min(96, 70 + book.n * 8), tags: [...new Set([...wordsIn(title), ...fieldOf(title)])], pref: `把${name}读了又读`, prefS: title.length > 5 ? "把一本书读了又读" : `把${name}读了又读`, short: `${name}读了又读`, keyword: "一本读几遍", frag: `把${name}翻来覆去地读` });
  }

  // 偏爱的气质：作品名里反复出现同一族的字眼
  const works = [];
  for (const it of items) {
    const kind = it.category === "阅读" ? "book" : it.category === "影视" ? "film" : it.category === "音乐" ? "song" : "";
    for (const s of it.topSongs || []) if (looksTitle(s.title)) works.push({ title: s.title, kind: "song", idx: it.index });
    if (kind) for (const x of it.items || []) if (looksTitle(x.label) && (/《/.test(String(x.label)) || looksArtist(x.sub))) works.push({ title: x.label, kind, idx: it.index });
    for (const f of it.facts || []) {
      const m = /《([^》]+)》/.exec(`${f?.value ?? ""}`);
      const lab = String(f?.label ?? "");
      if (m && looksTitle(m[1])) works.push({ title: m[1], kind: /书|读|作者/.test(lab) || kind === "book" ? "book" : /电影|剧|片|导演/.test(lab) || kind === "film" ? "film" : "song", idx: it.index });
    }
  }
  const uniq = [...new Map(works.filter((w) => w.title).map((w) => [flat(w.title), w])).values()];
  const families = IMAGERY.map(([key, re]) => {
    const hits = uniq.filter((w) => re.test(w.title));
    return { key, hits, words: [...new Set(hits.flatMap((w) => w.title.match(new RegExp(re.source, "g")) || []))].sort((x, y) => rank(x) - rank(y)) };
  }).sort((x, y) => y.hits.length - x.hits.length);
  const fam = families[0];
  if (fam.hits.length >= 2) {
    const scope = [...new Set(fam.hits.map((w) => w.kind))].map((k) => SCOPE[k]).join("、");
    const words = fam.words.slice(0, 3).join("、");
    out.push({
      key: "mood", label: "偏爱的气质", statement: `${FAMILY[fam.key][0]}，${scope}里多是${words}这样的字眼。`,
      evidence: [...new Set(fam.hits.slice(0, 3).flatMap((w) => ev(w.title, w.idx)))], strength: Math.min(90, 44 + 14 * fam.hits.length), tags: fam.words,
      pref: `偏爱${fam.words.slice(0, 2).join("、")}的字眼`, prefS: `偏爱${fam.words[0]}的字眼`, short: `偏爱${fam.words[0]}的字眼`, keyword: `偏爱${FAMILY[fam.key][1]}`, frag: `偏爱${fam.words.slice(0, 2).join("、")}这样的字眼`,
    });
  }

  // 独处倾向：亮点里不止一次出现「一个人」
  const solo = hls.filter((x) => /一个人|独自/.test(text(x)));
  if (solo.length >= 2) {
    const road = [...new Set(ROAD.filter((w) => solo.some((x) => text(x).includes(w))))].slice(0, 2);
    const life = [...new Set(LIFE.filter((w) => solo.some((x) => text(x).includes(w))))].slice(0, 2);
    const acts = road.length ? road : life;
    const away = road.length > 0 || solo.some((x) => /出行|旅行/.test(String(x.category || "")));
    out.push({
      key: "solo", label: "独处倾向",
      statement: road.length ? `今年反复出现一个人上路的记录：${road.join("、")}，都没等同伴。` : acts.length ? `今年反复出现一个人去做的事：${acts.join("、")}，都是自己陪自己。` : "今年的记录和作品里，反复出现「一个人」。",
      evidence: solo.map((x) => x.id), strength: Math.min(94, 50 + 16 * solo.length), tags: away ? ["一个人", "孤独", "路", "远方"] : ["一个人", "孤独"],
      pref: away ? "习惯一个人出门" : "把「一个人」挂在嘴边", prefS: away ? "习惯一个人出门" : "常提起一个人", short: away ? "一个人上路的记录" : "反复出现的「一个人」", keyword: away ? "一个人上路" : "一个人的姿态", frag: away ? "一个人也照样上路" : "把「一个人」挂在嘴边",
    });
  }

  // 一年里的固定节奏：按月的数据里，哪件事在哪个季节最多
  const series = items
    .map((it) => {
      const ms = (it.months || []).filter((x) => Number.isFinite(Number(x?.value)) && Number(x.m) >= 1 && Number(x.m) <= 12);
      if (ms.length < 6) return null;
      const vals = ms.map((x) => Number(x.value)), max = Math.max(...vals), min = Math.min(...vals);
      if (max <= 0) return null;
      return { name: verbOf(it), hi: seasonOf(Number(ms.find((x) => Number(x.value) === max).m)), lo: seasonOf(Number(ms.find((x) => Number(x.value) === min).m)), clear: (max - vals.reduce((s, v) => s + v, 0) / vals.length) / max, idx: it.index };
    })
    .filter(Boolean)
    .sort((x, y) => y.clear - x.clear);
  const sa = series[0], sb = series.find((s) => s !== sa && s.name !== sa.name && s.clear >= 0.15);
  if (sa && sa.clear >= 0.15) {
    out.push({
      key: "rhythm", label: "一年里的固定节奏",
      statement: sb ? `${sa.name}入${sa.hi}最多，${sb.name}入${sb.hi}最密。` : `${sa.name}入${sa.hi}最多，入${sa.lo}最少。`,
      evidence: [...new Set([sa, sb].filter(Boolean).flatMap((s) => ev("", s.idx)))], strength: Math.min(78, Math.round(30 + 80 * sa.clear)),
      tags: [sa.name, ...(sb ? [sb.name] : [])], pref: `${sa.name}跟着季节涨落`, prefS: `${sa.name}跟着季节涨落`, short: `${sa.name}入${sa.hi}最多`, keyword: "有自己的节奏", frag: `${sa.name}有固定的节奏`,
    });
  }
  return out.sort((x, y) => y.strength - x.strength);
}

// ---------- 归纳 ----------
// 类目维度来自这次认出来的类别；其余几个维度只看素材本身的样子（照片比例、按月覆盖、来源多少……）。
// 全部从 state.analysis 里算，没有写死的维度模板。
export function buildProfile() {
  const a = state.analysis || {};
  const year = yearNow();
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => active(x) && x.id);
  const conns = (Array.isArray(a.connections) ? a.connections : []).filter((c) => c && c.include !== false);
  const items = Array.isArray(a.items) ? a.items : [];
  const byIdx = new Map(items.map((it) => [Number(it.index), it]));
  const ids = hls.map((x) => x.id);
  const dim = (key, label, value, evidence, note) => ({ key, label, value: Math.max(0, Math.min(100, Math.round(value))), evidence, note });
  const clip = (s, n) => {
    const t = String(s || "").trim();
    return t.length > n ? `${t.slice(0, n - 1)}…` : t;
  };
  // 内容层先读出来：维度下面的一句话、画像的一句话和关键词都从这里来
  const byPri = tastes(a).sort((x, y) => PRI.indexOf(x.key) - PRI.indexOf(y.key));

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
  // 维度下面写这个类目里反复出现的内容，不再报条数
  const names = (c) => {
    const its = [...c.img].map((i) => byIdx.get(Number(i))).filter(Boolean);
    const places = its.flatMap((it) => (it.places || []).map((p) => p?.name).filter(Boolean));
    if (places.length >= 2) return places.slice(0, 3).join("、");
    // 书名、歌名要么带着书名号，要么后面跟着作者、歌手；光秃秃的一个词可能只是半截指标
    const titled = (x) => looksTitle(x.label) && (/《/.test(String(x.label)) || looksArtist(x.sub));
    const titles = its.flatMap((it) => [...(it.topSongs || []).map((x) => x.title), ...(it.items || []).filter(titled).map((x) => x.label)]);
    if (titles.length) return `《${strip(titles[0])}》`;
    const star = its.flatMap((it) => it.facts || []).find((f) => /年度|最爱|最常/.test(String(f?.label ?? "")) && looksTitle(f?.value) && !/^\d/.test(String(f?.value ?? "").trim()));
    return star ? `${String(star.label).replace(/^年度/, "")}${strip(star.value)}` : "";
  };
  const catNote = (c) => clip(byPri.find((t) => t.evidence.some((id) => c.ids.includes(id)))?.short || names(c) || hls.find((x) => c.ids.includes(x.id))?.title || "", 22);
  const catDims = catList.map((c) => dim(`c:${c.name}`, c.name, 14 + 82 * Math.sqrt(raw(c) / top), c.ids, catNote(c)));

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
    // 这几项的说明也写内容：照片多半是什么、记录从哪个季节到哪个季节、来自哪几家
    dim("link", "跨 App 连接", Math.min(96, 26 * conns.length), linked.size ? [...linked] : ids, conns.length ? clip(conns[0].title, 22) : "这次没有发现跨平台的重合"),
    dim("photo", "影像记录", items.length ? (photos.length / items.length) * 96 : 0, of((x) => (x.sourceImages || []).some((i) => photoIdx.has(Number(i)))), !items.length ? "这次没有素材" : photos.length ? `照片多半是${PHOTO[mode(photos.map((it) => String(it.category || "").trim()).filter(Boolean))] || "生活里的样子"}` : "这次上传的都是截图"),
    dim("span", "时间跨度", months.size * 8, of((x) => (x.sourceImages || []).some((i) => monthIdx.has(Number(i)))), !months.size ? "素材里没有按月的数据" : months.size >= 10 ? "一年到头都有记录" : months.size >= 5 ? `从${seasonOf(Math.min(...months))}到${seasonOf(Math.max(...months))}都有记录` : "记录只集中在少数几个月"),
    dim("dense", "记录密度", reports.length ? Math.min(96, (facts / reports.length) * 5.3) : 0, ids, !reports.length ? "素材里没有年度报告" : facts / reports.length >= 8 ? "每份报告都逐项读了下来" : "报告里只留下最要紧的几项"),
    dim("wide", "素材广度", Math.min(96, (places.size + cats.size) * 7), ids, places.size ? `来自${[...places].slice(0, 2).join("、")}${places.size > 2 ? "等" : ""}` : "来源比较单一"),
    dim("focus", "重点集中", head ? 20 + 76 * (head.n / Math.max(1, hls.length)) : 0, head ? head.ids : ids, head ? `心思更多在${head.name}` : "这次没有亮点"),
  ];

  // 六到八个维度：类目维度在前，不够的用素材维度的补
  const target = Math.min(8, Math.max(6, catDims.length + 3));
  const dimensions = [...catDims.slice(0, target - 2), ...extra].slice(0, target);

  // 一句话和关键词都从内容层的判断里来；一条都归纳不出时，才退回到记录最多的类目
  const oneLine = byPri.length
    ? `一个${byPri.slice(0, 2).map((t) => t.frag).join("、")}的人。`
    : `这一年，${catDims.slice(0, 3).map((d) => d.label).join("、") || "这里"}是你留下记录最多的地方。`;
  const said = (state.plan?.cards || []).flatMap((c) => (Array.isArray(c.keywords) ? c.keywords : [])).filter((k) => typeof k === "string" && k.trim());
  const keywords = byPri.length
    ? [...new Set(byPri.map((t) => t.keyword))].slice(0, 5)
    : [...new Set([...said.slice(0, 3), ...catDims.map((d) => d.label).filter((l) => l !== "其他")])].slice(0, 5);

  const prev = previousProfile(year);
  // 只和口径一致的年份比：同一版算法（metrics 相同）才算数，老档案没有这个标记就不比
  const growth = prev && prev.metrics === METRICS
    ? dimensions.map((d) => {
        const o = (prev.dimensions || []).find((x) => x?.key === d.key);
        if (!o || !Number.isFinite(o.value)) return { key: d.key, delta: null, text: `${prev.year} 年还没有这一项` };
        const delta = d.value - o.value;
        return { key: d.key, delta, text: delta === 0 ? `和 ${prev.year} 年持平` : delta > 0 ? `比 ${prev.year} 年高 ${delta}` : `比 ${prev.year} 年低 ${-delta}` };
      })
    : [];

  // 画像里只留判断本身；tags、pref 这些给签卡用的字段不存
  const traits = byPri.slice().sort((x, y) => y.strength - x.strength).map(({ key, label, statement, evidence, strength }) => ({ key, label, statement, evidence, strength }));
  // 留给明年的档案：键帽人格、偏好、来年三签和依据摘要，明年可以对照
  const p = (state.plan?.cards || []).find((c) => c.layout === "persona")?.persona || buildPersona(a, state.questions || [], state.answers || {});
  const f = (state.plan?.cards || []).find((c) => c.layout === "fortune");
  const persona = p
    ? { code: p.code, tier: p.tier, tierName: p.tierName, title: p.title, blurb: clip(p.blurb, 60), tentative: Boolean(p.tentative), keys: p.keys || [], evidence: (p.evidence || []).slice(0, 2).map((e) => clip(e.answer ? `你选了「${e.answer}」` : e.text, 60)) }
    : null;
  const fortune = ((f && f.groups) || []).map((g) => g.candidates?.[g.current]).filter(Boolean).map((c) => ({ kind: clip(c.title, 40), creator: clip(c.creator || "", 40), explore: Boolean(c.explore) }));
  return { schema: 2, metrics: METRICS, year, generatedAt: new Date().toISOString(), seed: state.seed || 0, oneLine, keywords, dimensions, traits, growth,
    persona, prefs: byPri.slice(0, 5).map(({ key, label }) => ({ key, label })), fortune, next: state.answers?.q_next || "" };
}
export const METRICS = "v2"; // 倾向值的算法口径：改了算法就换一个，历年对照只在同口径之间做

// ---------- 档案文件：导出、校验、导入 ----------
// 分享图只是图片，不能拿来恢复；换设备靠这个带版本号的档案文件
export const ARCHIVE_FORMAT = "nianka-archive";
export const ARCHIVE_VERSION = 2;
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
// 校验并只留下认识的字段：任何一项不对都说明原因，不写入
export function validateArchive(raw) {
  const bad = (why) => ({ ok: false, why });
  if (!raw || typeof raw !== "object") return bad("不是一份档案文件");
  if (raw.format !== ARCHIVE_FORMAT) return bad("这不是「年度贺卡」的档案文件");
  if (!Number.isInteger(raw.version) || raw.version < 1 || raw.version > ARCHIVE_VERSION) return bad(`档案版本不对（只认 1 到 ${ARCHIVE_VERSION}）`);
  const p = raw.profile;
  if (!p || typeof p !== "object") return bad("档案里没有画像");
  const year = Number(raw.year ?? p.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return bad("档案里的年份不对");
  if (!Array.isArray(p.dimensions) || !p.dimensions.length) return bad("档案里没有倾向数据");
  if (!p.dimensions.every((d) => d && typeof d.key === "string" && Number.isFinite(Number(d.value)))) return bad("倾向数据的格式不对");
  if (typeof p.oneLine !== "string") return bad("档案里没有一句话画像");
  const profile = {
    schema: Number(p.schema) || 1,
    metrics: str(p.metrics, 8),
    year,
    generatedAt: str(p.generatedAt, 40),
    seed: Number(p.seed) || 0,
    oneLine: str(p.oneLine, 200),
    keywords: (Array.isArray(p.keywords) ? p.keywords : []).filter((k) => typeof k === "string").slice(0, 8).map((k) => k.slice(0, 30)),
    dimensions: p.dimensions.slice(0, 12).map((d) => ({ key: str(d.key, 40), label: str(d.label, 30), value: Math.max(0, Math.min(100, Math.round(Number(d.value)))), evidence: (Array.isArray(d.evidence) ? d.evidence : []).filter((x) => typeof x === "string").slice(0, 12).map((x) => x.slice(0, 20)), note: str(d.note, 60) })),
    traits: (Array.isArray(p.traits) ? p.traits : []).filter((t) => t && typeof t === "object").slice(0, 8).map((t) => ({ key: str(t.key, 20), label: str(t.label, 30), statement: str(t.statement, 120), evidence: (Array.isArray(t.evidence) ? t.evidence : []).filter((x) => typeof x === "string").slice(0, 12).map((x) => x.slice(0, 20)), strength: Number(t.strength) || 0 })),
    growth: [],
    persona: p.persona && typeof p.persona === "object" ? { code: str(p.persona.code, 20), tier: str(p.persona.tier, 12), tierName: str(p.persona.tierName, 12), title: str(p.persona.title, 30), blurb: str(p.persona.blurb, 80), tentative: Boolean(p.persona.tentative), keys: (Array.isArray(p.persona.keys) ? p.persona.keys : []).filter((k) => typeof k === "string").slice(0, 2).map((k) => k.slice(0, 12)), evidence: (Array.isArray(p.persona.evidence) ? p.persona.evidence : []).filter((x) => typeof x === "string").slice(0, 2).map((x) => x.slice(0, 80)) } : null,
    prefs: (Array.isArray(p.prefs) ? p.prefs : []).filter((t) => t && typeof t === "object").slice(0, 8).map((t) => ({ key: str(t.key, 20), label: str(t.label, 30) })),
    fortune: (Array.isArray(p.fortune) ? p.fortune : []).filter((x) => x && typeof x === "object").slice(0, 6).map((x) => ({ kind: str(x.kind, 40), creator: str(x.creator, 40), explore: Boolean(x.explore) })),
    next: str(p.next, 20),
  };
  return { ok: true, profile, overwrite: Boolean(loadProfiles().years[year]) };
}
export function importProfile(profile) {
  try {
    const store = loadProfiles();
    store.years[profile.year] = profile;
    localStorage.setItem(KEY, JSON.stringify({ years: store.years }));
    return true;
  } catch (e) {
    console.warn(e);
    return false;
  }
}
export function exportArchive(year) {
  const profile = loadProfiles().years[year];
  if (!profile) return null;
  return JSON.stringify({ format: ARCHIVE_FORMAT, version: ARCHIVE_VERSION, year, exportedAt: new Date().toISOString(), profile }, null, 2);
}
// 图鉴里本人拿到过的键位：历年档案里的，加上今年这一颗
export function obtainedCodes(current) {
  const set = new Set(Object.values(loadProfiles().years).map((p) => p?.persona?.code).filter(Boolean));
  if (current) set.add(current);
  return set;
}

// ---------- 本地逐年累积 ----------
export function loadProfiles() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "null");
    if (data && typeof data === "object" && data.years && typeof data.years === "object") return { years: data.years };
  } catch {}
  return { years: {} };
}

export function previousProfile(year = yearNow()) {
  const years = loadProfiles().years;
  const past = Object.keys(years).map(Number).filter((y) => y < year && Array.isArray(years[y]?.dimensions));
  return past.length ? years[Math.max(...past)] : null;
}

// 每次生成之后写一次；浏览器不让存（无痕模式、空间满了）也不影响别的功能。示例不写：它不是这个人的真实记录
export function writeProfile() {
  if (state.plan?.demo || state.analysis?.demo) return null;
  try {
    const store = loadProfiles();
    const profile = buildProfile();
    store.years[profile.year] = profile;
    localStorage.setItem(KEY, JSON.stringify({ years: store.years }));
    return profile;
  } catch (e) {
    console.warn(e);
    return null;
  }
}

// 这次勾选的亮点条数：PDF 上的说明要用
export const selectedCount = () => (state.analysis?.highlights || []).filter((x) => active(x)).length;
