// 最后一签「猜你喜欢」：从这次认出来的类别里各给一条真实存在的作品。
// 仪式、候选顺序、本轮开启的互动项，都由这一次生成的种子决定；同一次生成里不变。
// 后端接口没有变，所以推荐名录写在前端。每一条推荐都对应一条你确认过的亮点。
import { state } from "./store.js";
import { h } from "./util.js";
import { seeded, pick, shuffle, rollSeed } from "./motion.js";
import { DEMO_RECOMMENDATION } from "../shared/demo-data.js";

// 推荐名录：每一项都是真实存在的作品。m 是「你今年出现过它」的线索词，命中时优先推荐、理由也写得更具体
const CATALOG = {
  music: [
    { t: "冀西南林路行", c: "万能青年旅店", y: 2020, m: ["万能青年旅店"], w: "听过万能青年旅店，这是他们的第二张专辑" },
    { t: "瓦合", c: "草东没有派对", y: 2023, m: ["草东没有派对"], w: "听过草东没有派对，这是他们的第二张专辑" },
    { t: "猎户星座", c: "朴树", y: 2017, m: ["朴树"], w: "听过朴树，这张是他 2017 年出的" },
    { t: "Hounds of Love", c: "Kate Bush", y: 1985, m: ["Kate Bush"], w: "听过 Kate Bush，Running Up That Hill 就收在这张里" },
    { t: "范特西", c: "周杰伦", y: 2001, m: ["周杰伦"], w: "听过周杰伦，这张是他在 2001 年出的" },
    { t: "1989", c: "Taylor Swift", y: 2014, m: ["Taylor Swift"], w: "听过 Taylor Swift，这张是她转向流行的一张" },
    { t: "U87", c: "陈奕迅", y: 2005, m: ["陈奕迅"], w: "听过陈奕迅，这张里有《夕阳无限好》" },
    { t: "OK Computer", c: "Radiohead", y: 1997, m: ["Radiohead"], w: "听过 Radiohead，这张是他们在 1997 年出的" },
    { t: "Blonde", c: "Frank Ocean", y: 2016, m: ["Frank Ocean"], w: "听过 Frank Ocean，这张是他在 2016 年出的" },
  ],
  film: [
    { t: "花样年华", c: "王家卫", y: 2000 },
    { t: "爱乐之城", c: "达米恩·查泽雷", y: 2016 },
    { t: "寻梦环游记", c: "皮克斯", y: 2017 },
    { t: "请回答 1988", c: "申元浩", y: 2015 },
    { t: "漫长的季节", c: "辛爽", y: 2023 },
    { t: "沙丘", c: "丹尼斯·维伦纽瓦", y: 2021 },
    { t: "让子弹飞", c: "姜文", y: 2010 },
    { t: "流浪地球", c: "郭帆", y: 2019 },
  ],
  game: [
    { t: "塞尔达传说：王国之泪", c: "任天堂", y: 2023 },
    { t: "艾尔登法环", c: "FromSoftware", y: 2022 },
    { t: "黑神话：悟空", c: "游戏科学", y: 2024 },
    { t: "博德之门 3", c: "拉瑞安工作室", y: 2023 },
    { t: "双影奇境", c: "Hazelight", y: 2025 },
    { t: "星露谷物语", c: "ConcernedApe", y: 2016 },
    { t: "只狼：影逝二度", c: "FromSoftware", y: 2019 },
  ],
  read: [
    { t: "置身事内", c: "兰小欢", y: 2021 },
    { t: "命运", c: "蔡崇达", y: 2022 },
    { t: "我的二本学生", c: "黄灯", y: 2020 },
    { t: "把自己作为方法", c: "项飙 · 吴琦", y: 2020 },
    { t: "额尔古纳河右岸", c: "迟子建", y: 2005 },
    { t: "克拉拉与太阳", c: "石黑一雄", y: 2021 },
    { t: "活着", c: "余华", y: 1993 },
    { t: "百年孤独", c: "加西亚·马尔克斯", y: 1967 },
    { t: "许三观卖血记", c: "余华", y: 1995, m: ["余华"], w: "读过余华，这是他的另一本" },
    { t: "球状闪电", c: "刘慈欣", y: 2004, m: ["刘慈欣"], w: "读过刘慈欣，这本写在《三体》之前" },
    { t: "挪威的森林", c: "村上春树", y: 1987, m: ["村上春树"], w: "读过村上春树，这是他最早被大家知道的一本" },
  ],
  sport: [
    { t: "当我谈跑步时我谈些什么", c: "村上春树", y: 2007 },
    { t: "鞋狗", c: "菲尔·奈特", y: 2016 },
    { t: "徒手攀岩", c: "金国威 · 瓦沙瑞莉", y: 2018 },
    { t: "最后的舞步", c: "ESPN", y: 2020 },
    { t: "柏林马拉松", c: "每年 9 月", y: null, m: ["半马", "马拉松"], w: "的记录里有半马或全马，下一场可以从柏林开始" },
  ],
  travel: [
    { t: "撒哈拉的故事", c: "三毛", y: 1976 },
    { t: "在路上", c: "杰克·凯鲁亚克", y: 1957 },
    { t: "看不见的城市", c: "伊塔洛·卡尔维诺", y: 1972 },
    { t: "爱在黎明破晓前", c: "理查德·林克莱特", y: 1995 },
    { t: "午夜巴黎", c: "伍迪·艾伦", y: 2011, m: ["巴黎"], w: "去过巴黎，这部电影整夜都在巴黎街头" },
    { t: "迷失东京", c: "索菲亚·科波拉", y: 2003, m: ["东京"], w: "去过东京，这部电影拍的是东京的深夜" },
  ],
  health: [
    { t: "我们为什么要睡觉", c: "马修·沃克", y: 2017 },
    { t: "睡眠革命", c: "尼克·利特尔黑尔斯", y: 2016 },
    { t: "运动改造大脑", c: "约翰·瑞迪", y: 2008 },
  ],
  spend: [
    { t: "金钱心理学", c: "摩根·豪泽尔", y: 2020 },
    { t: "工作、消费主义和新穷人", c: "齐格蒙特·鲍曼", y: 2007 },
    { t: "纳瓦尔宝典", c: "埃里克·乔根森", y: 2020 },
  ],
};

// 认出来的类别名 -> 名录。名单里没有的类别不推荐，也不硬凑
const ALIAS = [
  ["音乐", "music"], ["歌曲", "music"], ["听歌", "music"],
  ["影视", "film"], ["电影", "film"], ["剧集", "film"], ["电视剧", "film"],
  ["游戏", "game"], ["阅读", "read"], ["书籍", "read"], ["读书", "read"],
  ["运动", "sport"], ["跑步", "sport"], ["健身", "sport"],
  ["出行", "travel"], ["旅行", "travel"], ["旅游", "travel"],
  ["睡眠", "health"], ["健康", "health"], ["消费", "spend"], ["购物", "spend"],
];
const keyOf = (kind) => (ALIAS.find(([k]) => kind === k) || ALIAS.find(([k]) => kind.includes(k)) || [])[1] || "";
const norm = (s) => String(s ?? "").replace(/[\s《》“”"'·]/g, "").toLowerCase();

const RITUALS = ["draw", "scratch", "shake"];
const PAPERS = [
  { paper: "#F3EEE4", ink: "#1B1A18" },
  { paper: "#F4EFE4", ink: "#171717" },
  { paper: "#15161A", ink: "#F4F1EA" },
  { paper: "#E9E2D3", ink: "#201D1A" },
];

const textOf = (hl) => norm([hl.title, hl.keyInfo, hl.rawData, hl.copy].join(" "));

// 真实链路：优先推荐和你今年听过的 / 读过的 / 去过的地方对得上的作品，今年已经出现过的不再推荐
function fromCatalog(kind, mine, whole, seed) {
  const list = CATALOG[keyOf(kind)];
  if (!list) return [];
  const text = norm(mine.map(textOf).join(" "));
  const live = list.filter((e) => !whole.includes(norm(e.t)));
  return live.map((e) => {
    const trig = e.m?.find((t) => text.includes(norm(t)));
    const hl = trig ? mine.find((x) => textOf(x).includes(norm(trig))) : pick(seed ^ Math.imul(mine.length + 3, 97), mine);
    return {
      title: e.t,
      creator: e.c,
      year: e.y ?? null,
      reason: trig ? `你今年${e.w || `的记录里有「${trig}」`}。` : `你的 2026：${hl.title}`,
      basis: [hl.id],
      matched: Boolean(trig),
    };
  });
}

export const ritualOf = (seed) => RITUALS[Math.floor(seeded(seed ^ 0x51ed)() * 3)];
// 这一次的互动项（甩动翻页之外再开 1 到 3 项）
const extrasOf = (seed) => {
  const r = seeded((seed ^ 0x9e3779b9) >>> 0);
  return shuffle(["parallax", "magnet", "dent", "stamp"], r).slice(0, 1 + Math.floor(r() * 3)).sort().join();
};

// 给新一轮生成抽种子：仪式和互动项不跟上一轮重样（同一个人连着做两次，一眼能看出是新的）
let lastRitual = "", lastExtras = "";
export function freshSeed() {
  let seed = rollSeed();
  for (let tries = 0; tries < 24 && (ritualOf(seed) === lastRitual || extrasOf(seed) === lastExtras); tries++) seed = rollSeed();
  lastRitual = ritualOf(seed);
  lastExtras = extrasOf(seed);
  return seed;
}

// 生成末位那张签卡。plan 里是设计结果（不含签卡）；keep 用来在「换一张」时保住仪式和互动项
export function buildFortune(seed, plan, { keep } = {}) {
  const a = state.analysis || {};
  const hls = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => x && x.include !== false);
  const cards = (plan?.cards || []).filter((c) => c.layout !== "fortune");
  const r = seeded((seed ^ 0x9e3779b9) >>> 0);
  const ritual = keep?.ritual || ritualOf(seed);
  const signature = keep?.signature || String(Math.floor(seeded(seed ^ 0xabcd)() * 10000)).padStart(4, "0");
  // 互动项：甩动翻页必开，再从其余四项里开 1 到 3 项，共 2 到 4 项
  let interactions = keep?.interactions || ["fling", ...shuffle(["parallax", "magnet", "dent", "stamp"], r).slice(0, 1 + Math.floor(r() * 3))];
  if (ritual === "scratch" && !interactions.includes("erase")) interactions = [...interactions, "erase"];

  const whole = norm(JSON.stringify(a.highlights || []) + JSON.stringify(a.items || []));
  const seen = new Set(), groups = [];
  for (const hl of hls) {
    const kind = String(hl.category || "其他").slice(0, 12);
    if (seen.has(kind)) continue;
    seen.add(kind);
    const mine = hls.filter((x) => String(x.category || "其他").slice(0, 12) === kind);
    const pool = plan?.demo
      ? (DEMO_RECOMMENDATION[kind] || []).filter((e) => e.basis.every((id) => mine.some((x) => x.id === id)))
      : fromCatalog(kind, mine, whole, seed);
    if (!pool.length) continue; // 这个类别没有合适的推荐，就明确留空
    // 对得上你今年记录的优先放进来，其余的按种子抽，一共三条
    const hot = shuffle(pool.filter((e) => e.matched), r).slice(0, 2);
    const candidates = [...hot, ...shuffle(pool.filter((e) => !e.matched), r)].slice(0, 3).map(({ matched, ...e }) => e);
    groups.push({ kind, candidates, current: Math.floor(r() * candidates.length) });
  }

  const accents = [...new Set(cards.map((c) => c.palette?.accent).filter((x) => /^#[0-9a-f]{6}$/i.test(x || "")))];
  const no = cards.reduce((m, c) => Math.max(m, Number(/^c(\d+)$/.exec(c.id || "")?.[1]) || 0), 0) + 1;
  return {
    id: keep?.id || `c${no}`,
    layout: "fortune",
    chapter: "最后一签",
    eyebrow: "猜你喜欢",
    title: "为你留了一签。",
    seed,
    ritual,
    signature,
    interactions,
    groups,
    motif: ["dots", "grid", "rules"][Math.floor(seeded(seed ^ 0x77)() * 3)],
    palette: { ...PAPERS[Math.floor(seeded(seed ^ 0x2f6e)() * PAPERS.length)], accent: accents.length ? pick(seed ^ 0x33, accents) : "#D8402C" },
    source: hls.map((x) => x.id),
    sourceLabel: `依据你确认的 ${hls.length} 条亮点`,
  };
}

// 整理台里对签卡点「换一张」：不调模型，重新抽一次候选，仪式和互动项不变
export function reroll(card) {
  const fresh = buildFortune(rollSeed(), state.plan, { keep: card });
  const keep = { id: card.id, hidden: !!card.hidden, revealed: card.revealed, palette: card.palette, eyebrow: card.eyebrow, title: card.title };
  for (const k of Object.keys(card)) delete card[k];
  Object.assign(card, fresh, keep);
}

// ---------- 仪式 ----------
export function wireRitual(cardEl, spec, onReveal) {
  const box = cardEl.querySelector(".ft-ritual");
  if (!box || !spec || spec.revealed) return () => {};
  let fired = false;
  const done = () => {
    if (fired) return;
    fired = true;
    spec.revealed = true;
    box.classList.add("is-clear");
    setTimeout(() => box.remove(), 480);
    cardEl.querySelector(".cin")?.classList.remove("ft-wait");
    onReveal?.();
  };
  const wire = { draw: wireDraw, scratch: wireScratch, shake: wireShake }[spec.ritual] || wireDraw;
  return wire(box, done, spec);
}

function wireDraw(box, done) {
  const back = box.querySelector(".ft-back");
  let drag = null;
  const down = (e) => {
    if (e.button) return;
    drag = { id: e.pointerId, x: e.clientX, dx: 0, far: 0 };
    back.classList.add("is-drag");
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    drag.far = Math.max(drag.far, Math.abs(drag.dx));
    back.style.transform = `translate(${(drag.dx * 0.55).toFixed(1)}px, ${(Math.abs(drag.dx) * 0.05).toFixed(1)}px) rotate(${(drag.dx * 0.045).toFixed(2)}deg)`;
  };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    try {
      box.releasePointerCapture(e.pointerId);
    } catch {}
    back.classList.remove("is-drag");
    back.style.transform = "";
    // 抽出去，或者点一下，都算抽牌
    if (Math.abs(d.dx) > 64 || d.far < 8) flip();
  };
  const cancel = () => {
    drag = null;
    back.classList.remove("is-drag");
    back.style.transform = "";
  };
  let flipped = false;
  const flip = () => {
    if (flipped) return;
    flipped = true;
    box.classList.add("is-flip");
    setTimeout(done, 300);
  };
  const key = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    flip();
  };
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", cancel);
  box.addEventListener("keydown", key);
  return () => {
    box.removeEventListener("pointerdown", down);
    box.removeEventListener("pointermove", move);
    box.removeEventListener("pointerup", up);
    box.removeEventListener("pointercancel", cancel);
    box.removeEventListener("keydown", key);
  };
}

// 刮层：一张不透明的涂层盖在结果上，手指抹过的地方变透明，抹开一半就全部揭开
export function eraseLayer(canvas, { onDone, seed = 1, sig = "", ratio = 0.5 } = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 400, hh = canvas.clientHeight || 380;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(hh * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const cs = getComputedStyle(canvas);
  const ink = cs.getPropertyValue("--ink").trim() || "#1b1a18";
  const paper = cs.getPropertyValue("--paper").trim() || "#f3eee4";
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, hh);
  ctx.strokeStyle = paper;
  ctx.globalAlpha = 0.07;
  ctx.lineWidth = 7;
  for (let x = -hh; x < w + hh; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + hh, hh);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = paper;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(Math.min(30, w / 10))}px ${cs.fontFamily}`;
  ctx.fillText("刮开看看", w / 2, hh / 2 - 14);
  ctx.font = `12px ${cs.fontFamily}`;
  ctx.globalAlpha = 0.7;
  if (sig) ctx.fillText(`№ ${sig}`, w / 2, hh / 2 + 20);
  ctx.globalAlpha = 1;

  // 取样用的小图：抹掉的比例从它的透明度里数
  const probe = h("canvas", { width: 24, height: 24 });
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  let left = 0, done = false;
  const check = () => {
    pctx.clearRect(0, 0, 24, 24);
    pctx.drawImage(canvas, 0, 0, 24, 24);
    const d = pctx.getImageData(0, 0, 24, 24).data;
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 40) clear++;
    if (clear / (24 * 24) >= ratio && !done) (done = true), onDone?.();
  };
  canvas.style.touchAction = "none";
  const pos = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * w, y: ((e.clientY - b.top) / b.height) * hh };
  };
  let last = null;
  const scratch = (p) => {
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 52;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    last = p;
    if (++left % 6 === 0) check();
  };
  const down = (e) => {
    last = pos(e);
    scratch(last);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  };
  const move = (e) => {
    if (!last) return;
    scratch(pos(e));
  };
  const up = () => {
    if (last) check();
    last = null;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
  };
}

function wireScratch(box, done, spec) {
  const canvas = h("canvas", { "aria-hidden": "true" });
  box.prepend(canvas);
  const stop = eraseLayer(canvas, { onDone: done, seed: spec.seed, sig: spec.signature });
  const skip = box.querySelector("[data-skip]");
  const onSkip = (e) => {
    e.stopPropagation();
    done();
  };
  skip?.addEventListener("click", onSkip);
  return () => {
    stop();
    skip?.removeEventListener("click", onSkip);
  };
}

function wireShake(box, done) {
  let last = null, peaks = [], fired = false, timer = 0;
  const fire = () => {
    if (fired) return;
    fired = true;
    clearTimeout(timer);
    window.removeEventListener("devicemotion", onMotion);
    box.classList.add("is-shake");
    setTimeout(done, 620);
  };
  // 真的摇：一秒之内两次明显的晃动
  const onMotion = (e) => {
    const g = e.accelerationIncludingGravity;
    if (!g) return;
    if (last && Math.abs(g.x - last.x) + Math.abs(g.y - last.y) > 16) {
      const now = performance.now();
      peaks = peaks.filter((t) => now - t < 900);
      peaks.push(now);
      if (peaks.length >= 2) fire();
    }
    last = { x: g.x, y: g.y };
  };
  window.addEventListener("devicemotion", onMotion);
  // 长按也算摇：没有传感器，或者系统没给权限时，照样揭得开
  let down = null;
  const press = (e) => {
    down = { t: performance.now(), x: e.clientX, y: e.clientY };
    clearTimeout(timer);
    timer = setTimeout(fire, 520);
  };
  const lift = () => clearTimeout(timer);
  // iPhone 上读传感器要先征得同意：轻点一下这张签时问（滑动翻页不问），点了同意，摇才有效
  const tap = (e) => {
    if (fired || !down || performance.now() - down.t > 400 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    try {
      window.DeviceMotionEvent?.requestPermission?.()?.catch?.(() => {});
    } catch {}
  };
  box.addEventListener("pointerdown", press);
  box.addEventListener("pointerup", lift);
  box.addEventListener("pointercancel", lift);
  box.addEventListener("pointerleave", lift);
  box.addEventListener("click", tap);
  const btn = box.querySelector("[data-skip]");
  const onSkip = async (e) => {
    e.stopPropagation();
    try {
      if (typeof window.DeviceMotionEvent?.requestPermission === "function") await window.DeviceMotionEvent.requestPermission();
    } catch {}
    fire();
  };
  btn?.addEventListener("click", onSkip);
  const key = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    fire();
  };
  box.addEventListener("keydown", key);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("devicemotion", onMotion);
    box.removeEventListener("pointerdown", press);
    box.removeEventListener("pointerup", lift);
    box.removeEventListener("pointercancel", lift);
    box.removeEventListener("pointerleave", lift);
    box.removeEventListener("click", tap);
    btn?.removeEventListener("click", onSkip);
    box.removeEventListener("keydown", key);
  };
}
