// 翻页引擎。整套画册只有一个进度：pos（现在是第几张，可以是小数）。
// 旧卡、连接物、新卡、右栏、纸扇都是 pos 的函数，所以反拖就是把同一个函数倒着走。
// 手势直接改 pos；松手、按钮、键盘交给同一根弹簧，从当前的位置和速度接着走。
// 页面叠在一起、不滚动：没有 scrollTop 可跳，也没有滚动触发的二次进场。
import { state } from "./store.js";
import { h, fmt } from "./util.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
const inOut = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const OMEGA = 12.5, ZETA = 0.9, VMAX = 8; // 弹簧：略欠阻尼，中途速度不掉到零，落位几乎不过冲。一页大约走半秒
const px = (s) => parseFloat(s) || 0;

// 四个圆角（像素）。卡片整体是缩放过的，看到多大的圆角要乘上缩放
const radii = (cs, k) => [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => px(String(v).split(" ")[0]) * k);
const radiiCss = (r) => `${r.map((v) => Math.max(0, v).toFixed(1)).join("px ")}px`;
// 阴影里的长度同样乘上缩放，颜色里的数字不动
function scaleShadow(s, k) {
  if (!s || s === "none") return s || "none";
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && !depth) parts.push(cur), (cur = "");
    else cur += ch;
  }
  parts.push(cur);
  return parts
    .map((p) => {
      const m = p.match(/rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]+/i);
      const inset = /\binset\b/.test(p) ? "inset " : "";
      const lens = p.replace(m ? m[0] : /$^/, "").replace(/\binset\b/, "").trim().replace(/-?[\d.]+px/g, (n) => `${(parseFloat(n) * k).toFixed(1)}px`);
      return `${inset}${lens} ${m ? m[0] : ""}`.trim();
    })
    .join(", ");
}

// 元素在静止的卡片上的样子：中心、没转角时的大小、转角、圆角、阴影。卡片是缩放过的，祖先里也可能带转角，一路乘上去
function box(el, card, origin) {
  const cs = getComputedStyle(el);
  let sx = 1, rot = 0;
  for (let e = el; e && e !== card.parentElement; e = e.parentElement) {
    const t = getComputedStyle(e).transform;
    if (t && t !== "none") {
      const m = new DOMMatrix(t);
      sx *= Math.hypot(m.a, m.b);
      rot += (Math.atan2(m.b, m.a) * 180) / Math.PI;
    }
  }
  const r = el.getBoundingClientRect();
  return { el, x: r.left - origin.left + r.width / 2, y: r.top - origin.top + r.height / 2, w: px(cs.width) * sx, h: px(cs.height) * sx, lw: px(cs.width), lh: px(cs.height), sx, rot, radius: radii(cs, sx), shadow: scaleShadow(cs.boxShadow, sx) };
}

// 颜色里的不透明度（0 到 1）
const alphaOf = (c) => {
  const m = /rgba?\(([^)]+)\)/.exec(c || "");
  if (!m) return c && c !== "transparent" ? 1 : 0;
  const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
  return p.length > 3 ? p[3] : 1;
};
// 压在这张照片上的东西（不算别的照片和它自己的纸框）：邮戳、贴纸、说明框。
// 替身落在新的那页上时盖在最上面，这些东西要另起一层、在最后那段路上淡回来，不然交还那一帧它们会突然冒出来
function decorations(ph, card, origin) {
  const pr = ph.getBoundingClientRect();
  const others = [...card.querySelectorAll("[data-photo]")].filter((x) => x !== ph);
  const out = [];
  for (const el of card.querySelectorAll("*")) {
    if (el.contains(ph) || ph.contains(el)) continue;
    if (others.some((x) => el.contains(x) || x.contains(el))) continue;
    if (out.some((x) => x.el.contains(el))) continue;
    const r = el.getBoundingClientRect();
    const ow = Math.min(r.right, pr.right) - Math.max(r.left, pr.left), oh = Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top);
    if (!(ow > 2 && oh > 2 && ow * oh > 0.02 * pr.width * pr.height)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) continue;
    const drawn =
      /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(el.tagName) || el instanceof SVGElement ||
      cs.backgroundImage !== "none" || alphaOf(cs.backgroundColor) > 0.05 ||
      (parseFloat(cs.borderTopWidth) > 0 && alphaOf(cs.borderTopColor) > 0.05) ||
      [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ||
      getComputedStyle(el, "::before").content !== "none" || getComputedStyle(el, "::after").content !== "none";
    if (drawn) out.push(box(el, card, origin));
  }
  return out;
}

// 卡片的纸色（不透明的那种才有用；透明就当没有）
function paperOf(card) {
  const m = /^rgba?\(([^)]+)\)/.exec(getComputedStyle(card).backgroundColor || "");
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
  return a > 0.9 ? [r, g, b] : null;
}
const mixCss = (p, q, t) => `rgb(${p.map((v, k) => Math.round(lerp(v, q[k], clamp(t)))).join(",")})`;

// 把算好的样式抄成内联的：挪到过渡层里、离开卡片也不会变样
function freeze(from, to, root, opacity) {
  const cs = getComputedStyle(from);
  const drop = root ? ["transform", "translate", "rotate", "scale"] : [];
  for (const k of cs) {
    // 根节点上变换类的不抄：真元素身上带着进场动画的位移和转角，替身只要它落位之后的样子（子元素自己的倾角照抄，量的时候已经在终点上）。
    // 自定义属性（配色、字体）要抄：伪元素里的 var() 靠继承才认得出来
    if (k.startsWith("transition") || k.startsWith("animation") || drop.includes(k) || k.startsWith("offset") || k === "visibility") continue;
    to.style.setProperty(k, cs.getPropertyValue(k));
  }
  to.style.transition = "none";
  to.style.animation = "none";
  to.style.visibility = "visible";
  if (root) {
    to.style.position = "absolute";
    to.style.left = "50%";
    to.style.top = "50%";
    to.style.right = "auto";
    to.style.bottom = "auto";
    to.style.margin = "0";
    to.style.transformOrigin = "50% 50%";
    to.style.opacity = opacity;
  }
}

// 连子元素一起抄一份冻住的：邮戳的圆圈、说明框里的字，样式都挂在各自的标签上
function frost(el, op, card, origin) {
  const node = el.cloneNode(true);
  const src = [el, ...el.querySelectorAll("*")], dst = [node, ...node.querySelectorAll("*")];
  src.forEach((x, k) => freeze(x, dst[k], false, op));
  const b = box(el, card, origin);
  Object.assign(node.style, { position: "absolute", left: `${(b.x - b.lw / 2).toFixed(2)}px`, top: `${(b.y - b.lh / 2).toFixed(2)}px`, width: `${b.lw}px`, height: `${b.lh}px`, margin: "0", transformOrigin: "50% 50%", transform: `scale(${b.sx.toFixed(4)}) rotate(${b.rot.toFixed(2)}deg)` });
  return node;
}

export function mountTurn({ deck, pages, end, specs, chapters, chapterOf, shell, onIndex, still = false, onTap = null, start = 0 }) {
  const N = pages.length;
  const recs = pages.map((p) => ({ pg: p.pg, fr: p.fr, card: p.card, i: p.i, inner: p.pg.querySelector(".vpage-inner"), meta: p.pg.querySelector(".vp-meta") }));
  recs.push({ pg: end, i: N, card: null, inner: end, meta: null, end: true });
  // 放在 deck 里面、和各页做兄弟：连接物平时盖在所有页上面；照片卡那一页要垫到它后面时，靠的是和它比层级，得在同一个层叠环境里
  const layer = h("div", { class: "turn-layer", "aria-hidden": "true" });
  deck.append(layer);

  let W = 1, H = 1, origin = { left: 0, top: 0 };
  let pos = clamp(Number(start) || 0, 0, N), vel = 0, target = pos, axis = "y";
  let raf = 0, lastT = 0, curPair = null, lastFront = -1, lastFocus = null, lastAngle = null, idleT = 0;
  const ghostCache = new Map(), passages = new Map();

  // ---------- 这一页自己的进场：卡片里的元素各走各的错峰，但都按同一条进度刷 ----------
  function activate(r) {
    if (r.ents) return;
    r.card.classList.add("is-active");
    r.ents = r.card.getAnimations({ subtree: true }).filter((a) => !a.effect?.target?.closest?.(".ft-ritual, [data-ritual]"));
    r.span = 1;
    for (const a of r.ents) {
      const t = a.effect.getTiming();
      r.span = Math.max(r.span, (t.delay || 0) + (t.iterations === Infinity ? t.duration : t.duration * (t.iterations || 1)));
      a.pause();
    }
    r.nums = [...r.card.querySelectorAll(".num[data-count]")].map((n) => ({ n, end: Number(n.dataset.count), dec: Number(n.dataset.decimals) || 0 }));
    r.t = -1;
  }
  // t：0 是还没进来，1 是全部到位
  function run(r, t) {
    if (r.end) return;
    if (!r.ents) activate(r);
    if (r.t === t) return;
    r.t = t;
    for (const a of r.ents) a.currentTime = t * r.span;
    for (const { n, end, dec } of r.nums) n.textContent = fmt(end * (1 - Math.pow(1 - t, 4)), dec);
  }

  // 提前把一页准备好：挂上进场的动画，停在起点。这一步不量位置
  function prepare(i) {
    const r = recs[i];
    if (!r || r.end || r.ready) return;
    r.ready = true;
    run(r, 1);
    run(r, 0);
  }
  // 量这一页：装订轴在哪、照片和标签各在什么位置。第一次用到时才量——画册刚打开的那几下，整页还在入场位移里、
  // 卡片的缩放也还没定，那时候量到的全是偏的
  function measure(r) {
    if (r.end || r.measured) return;
    r.measured = true;
    const d = deck.getBoundingClientRect();
    origin = { left: d.left, top: d.top };
    const was = r.t;
    run(r, 1);
    r.inner.style.transformOrigin = `50% ${Math.max(0, r.card.getBoundingClientRect().top - r.inner.getBoundingClientRect().top).toFixed(1)}px`;
    r.photos = [...r.card.querySelectorAll("[data-photo]")].map((el) => box(el, r.card, origin));
    // 类别标签：大卡是眉标，整张照片的卡是压在照片上的那枚小签
    const eb = r.card.querySelector(".eyebrow") || r.card.querySelector(".chip");
    r.label = eb ? { ...box(eb, r.card, origin), op: getComputedStyle(eb).opacity, pad: 0, cw: 0 } : null;
    if (r.label && eb.classList.contains("eyebrow")) {
      // 眉标的盒子是整行宽的，看得见的只有开头那一截（色条 + 字）。连接物按看得见的那一截算：pad 是盒子左边到它的距离，cw 是它的宽
      const rg = document.createRange();
      rg.selectNodeContents(eb);
      const ir = rg.getBoundingClientRect(), er = eb.getBoundingClientRect();
      if (ir.width > 0 && ir.width < er.width - 1) {
        const before = getComputedStyle(eb, "::before");
        const dash = before.display !== "none" && before.content && before.content !== "none" ? (parseFloat(before.width) + (parseFloat(getComputedStyle(eb).columnGap) || 0)) * r.label.sx : 0;
        const left = ir.left - origin.left - dash, cw = ir.width + dash;
        r.label.pad = left - (r.label.x - r.label.w / 2);
        r.label.cw = cw;
        r.label.x = left + cw / 2;
        r.label.w = cw;
      } else r.label.cw = r.label.w;
    } else if (r.label) r.label.cw = r.label.w;
    run(r, was < 0 ? 0 : was);
  }
  const ensure = (list) => list.forEach((r) => !r.end && prepare(r.i));
  const prepareAround = (i) => [i - 1, i, i + 1].forEach(prepare);
  // 其余的页趁空闲一张张备好
  function prepareAll() {
    clearTimeout(idleT);
    const next = recs.findIndex((r) => !r.end && !r.ready);
    if (next < 0) return;
    idleT = setTimeout(() => {
      prepare(next);
      prepareAll();
    }, 110);
  }

  // ---------- 连接物：按这两页实际有的东西来选 ----------
  function passage(lo, hi) {
    const key = `${lo}-${hi}`;
    if (passages.has(key)) return passages.get(key);
    const A = recs[lo], B = recs[hi];
    let ps = { kind: "paper" };
    if (!A.end && !B.end) {
      ensure([A, B]);
      measure(A);
      measure(B);
      // 同一张照片：取新卡里最大的那一张。量新卡上压着它的东西时，要把新卡的进场拨到终点再量
      let best = null;
      for (const b of B.photos || []) {
        const a = (A.photos || []).find((x) => x.el.dataset.photo === b.el.dataset.photo);
        if (a && b.w * b.h > 0 && (!best || b.w * b.h > best.b.w * best.b.h)) best = { a, b };
      }
      if (best) {
        const was = B.t;
        run(B, 1);
        const cr = B.card.getBoundingClientRect();
        ps = { kind: "photo", a: best.a, b: best.b, deco: decorations(best.b.el, B.card, origin), behind: best.a.w * best.a.h > 0.55 * cr.width * cr.height };
        run(B, was < 0 ? 0 : was);
      }
      else {
        // 出自同一条亮点，或同一张来源截图：带着那行类别标签过去
        const hls = state.analysis?.highlights || [];
        const same = (x, y) => x.some((v) => y.includes(v));
        const imgs = (c) => hls.filter((x) => (c.source || []).includes(x?.id)).flatMap((x) => x?.sourceImages || []);
        const sa = specs[lo], sb = specs[hi];
        // 人格卡：上一页的类别标签飞过来，落到键帽上，键帽再从纸面浮起（落点量的是键帽平时的样子，和进场起点一样，交接才对得上）
        const art = sb.layout === "persona" ? B.card.querySelector(".ps-art") : null;
        if (art && A.label && (same(sa.source || [], sb.source || []) || same(imgs(sa), imgs(sb)))) {
          const was = B.t;
          run(B, 1);
          const bx = box(art, B.card, origin);
          ps = { kind: "art", a: A.label, b: { ...bx, op: 1, pad: 0, cw: bx.w } };
          run(B, was < 0 ? 0 : was);
        } else if (A.label && B.label && (same(sa.source || [], sb.source || []) || same(imgs(sa), imgs(sb)))) ps = { kind: "label", a: A.label, b: B.label };
      }
    }
    passages.set(key, ps);
    return ps;
  }
  // 做替身时把这一页的进场动画拨到终态再抄：起点上元素还带着位移、半透明、裁掉一半这些样子
  // relaid：按屏幕上的实际大小重新排版（zoom）。照片用它，缩放路上不糊。
  // 标签不用：卡片里的字本来就是按原尺寸排好、再跟着卡片缩到位的，替身照这个办法画，接手和交还那两帧才和真元素一个像素不差
  function ghost(b, r, relaid = true) {
    let g = ghostCache.get(b.el);
    if (g) return g;
    const t = r.t;
    run(r, 1);
    const node = b.el.cloneNode(true);
    freeze(b.el, node, true, b.op);
    if (relaid) node.style.zoom = String(b.sx);
    else {
      node.style.width = `${b.lw}px`;
      node.style.height = `${b.lh}px`;
    }
    run(r, t < 0 ? 0 : t);
    g = { node };
    ghostCache.set(b.el, g);
    return g;
  }
  function makePair(A, B) {
    ensure([A, B]);
    const ps = passage(A.i, B.i);
    const pr = { lo: A.i, hi: B.i, kind: ps.kind, hide: [], node: null };
    if (ps.kind !== "paper") {
      pr.a = ps.a;
      pr.b = ps.b;
      pr.ga = ghost(ps.a, A, pr.kind === "photo");
      pr.gb = ghost(ps.b, B, pr.kind === "photo");
      pr.shA = h("i", { class: "tg-sh" });
      pr.shB = h("i", { class: "tg-sh" });
      if (ps.kind === "art") pr.gb.node.style.rotate = getComputedStyle(ps.b.el).rotate;
      if (ps.kind === "label") {
        // 飞在半空时底下垫一张和卡片同色的纸：深色的字飞过深蓝的星空也看得清，是一枚纸签在飞
        const ca = paperOf(A.card), cb = paperOf(B.card);
        pr.paper = ca && cb ? h("i", { class: "tg-paper" }) : null;
        pr.ca = ca;
        pr.cb = cb;
      }
      pr.shA.style.boxShadow = ps.a.shadow;
      pr.shB.style.boxShadow = ps.b.shadow;
      pr.clip = h("div", { class: "tg-clip" }, pr.ga.node, pr.gb.node);
      if (ps.kind === "label" || ps.kind === "art") {
        // 标签的替身从盒子左上角摆起，缩放以看得见的那一截的中心为轴（替身按原尺寸排版，所以坐标都除以卡片的缩放）
        for (const [g, b] of [[pr.ga, ps.a], [pr.gb, ps.b]]) {
          g.node.style.left = "0";
          g.node.style.top = "0";
          g.node.style.transformOrigin = `${((b.pad + b.cw / 2) / b.sx).toFixed(2)}px 50%`;
        }
      }
      pr.node = h("div", { class: `turn-ghost is-${ps.kind}` }, pr.paper, pr.shA, pr.shB, pr.clip);
      pr.hide = [ps.a.el, ps.b.el];
      layer.append(pr.node);
      if (ps.kind === "photo") {
        // 旧卡整张都是这张照片（照片卡）：替身放到旧卡那一页的后面去。旧卡的底色临时透明，照片让出来以后，透过那个口子看到的就是替身；
        // 邮戳、说明框照旧画在它上面，跟着纸一起翻走，不用替身去盖
        pr.behind = ps.behind;
        if (pr.behind) A.card.style.backgroundColor = "transparent";
        // 新卡上压在这张照片上的东西：克隆一层放在替身上面，最后那段路上淡回来
        if (ps.deco.length) {
          // 抄的时候把新卡的进场拨到终点：数字是跟着进场数上去的，起点上它还是 0
          const was = B.t;
          run(B, 1);
          pr.deco = h("div", { class: "turn-deco" }, ...ps.deco.map((d) => frost(d.el, 1, B.card, origin)));
          run(B, was < 0 ? 0 : was);
          pr.hide.push(...ps.deco.map((d) => d.el));
          layer.append(pr.deco);
        }
      }
    }
    return pr;
  }
  // 连接物从旧卡上的位置出发，中段抬高一点，落到新卡上的位置。两头和真的一模一样
  function placeGhost(pr, p) {
    const { a, b, node, clip, ga, gb, shA, shB } = pr;
    const cover = pr.kind === "photo";
    // 卡上的一小块照片：先在原地淡入（真照片还在下面），再起飞。它一接手就盖在最上面，压着它的贴纸、旁边叠着的照片会被它瞬间挡住一截；
    // 摊在这一小段里淡过去，就成了「照片从它们后面提起来」。整张卡都是照片的那种放在旧卡后面，不用淡，直接接手
    const lead = cover ? (pr.behind ? 0 : 0.06) : 0.02;
    const e = inOut((p - lead) / ((cover ? 0.86 : 0.82) - lead));
    // 两头的真元素留到最后一刻：起手和落位的最后半格路里，替身在真元素上面淡入淡出。
    // 替身和真元素画得再像也不是同一层光栅出来的，换手那一下的一点点清晰度差别，摊到这几帧里，不在一帧里跳
    const edge = Math.min(p, 1 - p) / 0.006;
    const landed = 1 - p < 0.006;
    const open = cover ? (pr.behind ? 0 : lead) : 0.006;
    a.el.style.visibility = p < open ? "" : "hidden";
    b.el.style.visibility = landed ? "" : "hidden";
    pr.hide.slice(2).forEach((el) => (el.style.visibility = landed ? "" : "hidden"));
    const fade = pr.behind ? Math.min(1, (1 - p) / 0.006) : Math.min(edge, p / open);
    node.style.opacity = fade < 1 ? fade.toFixed(3) : "";
    // 新卡上压着照片的东西：照片落位以后，在它上面淡回来，交还时换成真的
    if (pr.deco) {
      const d = inOut((p - 0.86) / 0.13) * edge;
      pr.deco.style.opacity = d < 1 ? d.toFixed(3) : "";
    }
    // 中段抬起来、放大一点：两张卡的眉标本来就在同一个位置，不抬起来就只是原地换字，看不出是同一个东西过去了
    const lift = Math.sin(Math.PI * e), pop = 1 + lift * (cover ? 0.05 : 0.38);
    const w = lerp(a.w, b.w, e) * pop, h = lerp(a.h, b.h, e) * pop;
    const cx = lerp(a.x, b.x, e), cy = lerp(a.y, b.y, e) - lift * (cover ? 16 : 54);
    node.style.left = `${(cx - w / 2).toFixed(2)}px`;
    node.style.top = `${(cy - h / 2).toFixed(2)}px`;
    node.style.width = `${w.toFixed(2)}px`;
    node.style.height = `${h.toFixed(2)}px`;
    node.style.transform = `rotate(${(lerp(a.rot, b.rot, e) - lift * (cover ? 2.5 : 7)).toFixed(2)}deg)`;
    clip.style.borderRadius = radiiCss(a.radius.map((v, k) => lerp(v, b.radius[k], e)));
    // 照片始终铺满这个框（居中裁切），替身里盖住隐私的小块跟着一起走
    const ka = cover ? Math.max(w / a.w, h / a.h) : w / a.w, kb = cover ? Math.max(w / b.w, h / b.h) : w / b.w;
    // 两个替身换班。照片本来就是同一张：慢慢交叉，看不出在换。
    // 文字不能交叉（会叠成双影）也不能滚动（滚到一半框是空的）：在它升得最快的那两三帧里，旧字先淡出、新字紧跟着淡入，不重叠也不留空
    let xa = 1, xb = 0;
    if (cover) {
      xa = 1 - inOut((e - 0.6) / 0.38);
      xb = 1 - xa;
    } else {
      xa = 1 - inOut((e - 0.3) / 0.06);
      xb = inOut((e - 0.36) / 0.06);
    }
    if (cover) {
      ga.node.style.transform = `translate(-50%, -50%) scale(${ka.toFixed(4)})`;
      gb.node.style.transform = `translate(-50%, -50%) scale(${kb.toFixed(4)})`;
    } else {
      // 让替身里看得见的那一截正好铺满这个框：绕着这一截的中心缩放，再把中心挪到框的正中
      const sit = (g, b, k) => (g.node.style.transform = `translate(${(w / 2 - (b.pad + b.cw / 2) / b.sx).toFixed(2)}px, ${(h / 2 - b.lh / 2).toFixed(2)}px) scale(${(k * b.sx).toFixed(4)})`);
      sit(ga, a, ka);
      sit(gb, b, kb);
    }
    ga.node.style.opacity = xa.toFixed(3);
    gb.node.style.opacity = xb.toFixed(3);
    shA.style.opacity = xa.toFixed(3);
    shB.style.opacity = xb.toFixed(3);
    if (pr.paper) {
      // 纸签：起飞时浮出来，换字的同时换成新卡的颜色，落位时隐去
      pr.paper.style.opacity = Math.min(1, lift * 1.3).toFixed(3);
      pr.paper.style.background = mixCss(pr.ca, pr.cb, inOut((e - 0.3) / 0.12));
    }
  }

  // ---------- 画一帧：全部由 pos 决定 ----------
  function teardown() {
    const pr = curPair;
    curPair = null;
    pr.hide.forEach((el) => (el.style.visibility = ""));
    pr.node?.remove();
    pr.deco?.remove();
    if (pr.behind) recs[pr.lo].card.style.backgroundColor = "";
    for (const r of [recs[pr.lo], recs[pr.hi]]) {
      r.pg.style.zIndex = "";
      r.pg.style.opacity = "";
      r.pg.style.transform = "";
      r.pg.style.pointerEvents = "";
      if (r.end) continue;
      r.inner.style.transform = "";
      r.inner.style.visibility = "";
      r.pg.style.removeProperty("--shade");
      if (r.meta) r.meta.style.opacity = "";
    }
  }
  const isPersona = (r) => Boolean(r.card?.classList.contains("l-persona"));
  function pair(A, B, p) {
    if (!curPair || curPair.lo !== A.i) {
      if (curPair) teardown();
      curPair = makePair(A, B);
    }
    const pr = curPair, ax = axis;
    const forward = B.i === A.i + 1; // 往前翻：新卡在旧卡的后面
    if (isPersona(A)) A.revealed = false; // 离开人格卡：下次从证据那边翻过来，再揭晓一次
    A.pg.style.zIndex = pr.behind ? "4" : "2";
    B.pg.style.zIndex = "1";
    if (revealFor === A) {
      cancelReveal();
      run(A, 1);
    }
    // 旧卡绕顶上的装订轴往上翻。有连接物时晚一点再动，先让它从卡上飞出来
    const lead = pr.node ? 0.1 : 0;
    const q = p <= lead ? 0 : Math.pow((p - lead) / (1 - lead), 1.12);
    // 旧卡全程不碰透明度：整页一旦半透明，浏览器要给这张大卡重建合成层，那一帧会卡住。
    // 竖向翻到快侧过来（89°）就藏起来，背面不画。不能再晚：贴边的这一段，卡的下沿离眼睛最近、被透视放大，
    // 到 89.9° 时整张卡只剩一条横贯屏幕宽度的细线，停在下一张卡的顶边上，像多出来一道边
    A.inner.style.visibility = ax === "y" && q >= 0.87 ? "hidden" : "";
    // 两头都归零：快到整页时不再留万分之几的位移和缩放，交接那一帧和停稳之后一个像素都不差
    if (ax === "y") A.inner.style.transform = q < 0.004 ? "" : `translateY(${(-q * 3).toFixed(2)}%) rotateX(${(q * 104).toFixed(2)}deg)`;
    else {
      const e = Math.pow(p, 1.6);
      A.inner.style.transform = `translateX(${(-e * 112).toFixed(2)}%) rotate(${(-e * 6).toFixed(2)}deg)`;
    }
    // 新卡一直压在下面，旧卡翻开的同一段进度里它跟着亮起来
    const r = 1 - p;
    if (B.end) {
      const e = easeOut(p);
      B.pg.style.opacity = e.toFixed(3);
      B.pg.style.transform = `translateY(${((1 - e) * 22).toFixed(1)}px)`;
      B.pg.style.pointerEvents = "none";
    } else if (r < 0.006) {
      B.pg.style.removeProperty("--shade");
      B.inner.style.transform = "";
      // 人格卡从证据那边翻过来：落位之后单独演一段揭晓（键帽浮起、落下回弹，称号和短评顺势出来）。从签卡那边回来不重演
      if (isPersona(B) && forward) {
        if (!B.revealed) {
          B.revealed = true;
          run(B, 0);
          reveal(B, clamp(B.span + 250, 900, 1600));
        }
      } else run(B, 1);
    } else {
      B.pg.style.setProperty("--shade", (0.24 * r).toFixed(3));
      // 竖向：新卡原地不动，只是暗着，旧卡翻开多少它亮多少（不挪也不缩：一挪，刚起步那一帧它的边会从旧卡底下探出来；
      // 一缩，里面的照片要按新比例重新栅格化，落位之后会突然变清晰）。横向换章：从旁边滑进来
      B.inner.style.transform = ax === "y" ? "" : `translateX(${(r * 30).toFixed(2)}%) rotate(${(r * 3).toFixed(2)}deg)`;
      // 人格卡往前翻时停在进场的起点上：键帽平放在纸上等着接连接物，揭晓留到落位以后
      if (isPersona(B) && forward) run(B, 0);
      else if (!isPersona(B)) run(B, clamp((p - 0.3) / 0.7));
    }
    if (A.meta) A.meta.style.opacity = (1 - clamp(p / 0.4)).toFixed(3);
    if (B.meta) B.meta.style.opacity = r < 0.006 ? "" : clamp((p - 0.45) / 0.55).toFixed(3);
    if (pr.node) placeGhost(pr, p);
  }
  function paint() {
    pos = clamp(pos, 0, N);
    // 停在收尾页上也算停稳：只剩它一张
    const atEnd = pos >= N - 1e-4;
    const lo = atEnd ? N : Math.min(N - 1, Math.floor(pos + 1e-4)), p = atEnd ? 0 : pos - lo, hi = atEnd ? N : Math.min(N, lo + 1);
    for (const r of recs) {
      // 停稳时只有当前这张在；一动起来，压在下面的那张才出现
      const on = r.i === lo || (p > 1e-4 && r.i === hi);
      if (r.on !== on) {
        r.on = on;
        r.pg.style.visibility = on ? "visible" : "hidden";
        r.pg.classList.toggle("is-turn", on);
      }
    }
    const A = recs[lo], B = recs[hi];
    if (p <= 1e-4) {
      if (curPair) teardown();
      if (revealFor !== A) {
        cancelReveal();
        run(A, 1);
      }
    } else pair(A, B, p);
    // 纸扇：章内不转，跨章跟着同一段进度转一格
    const cA = chapterOf(Math.min(lo, N - 1)), cB = chapterOf(Math.min(hi, N - 1)), cross = cA !== cB;
    const ang = cross ? lerp(shell.angle(cA), shell.angle(cB), inOut((p - 0.12) / 0.76)) : shell.angle(cA);
    if (ang !== lastAngle) {
      lastAngle = ang;
      shell.rotate(ang);
    }
    const front = cross && p >= 0.5 ? cB : cA;
    if (front !== lastFront) {
      lastFront = front;
      shell.mark(front);
    }
    const focus = cross && p > 0 && p < 1;
    if (focus !== lastFocus) {
      lastFocus = focus;
      shell.focus(focus);
    }
  }
  const render = () => {
    paint();
    onIndex?.(pos);
  };

  // ---------- 一根弹簧：松手、按钮、键盘都走它 ----------
  function tick() {
    const now = performance.now();
    const dt = clamp((now - lastT) / 1000, 0.001, 0.034);
    lastT = now;
    const x = pos - target;
    vel = clamp(vel + (-2 * ZETA * OMEGA * vel - OMEGA * OMEGA * x) * dt, -VMAX, VMAX);
    pos += vel * dt;
    // 不过冲：一过目标就钉住，下一张不会探出头来闪一帧
    if (x !== 0 && (pos - target) * x < 0) {
      pos = target;
      vel = 0;
      raf = 0;
      render();
      return;
    }
    // 停稳的判定：差 0.5% 页以内时旧卡已经翻过去 / 滑出画面，新卡也归零了，看不出来，不必等弹簧把最后一点尾巴走完
    if (Math.abs(x) < 0.005 && Math.abs(vel) < 0.08) {
      pos = target;
      vel = 0;
      raf = 0;
      render();
      return;
    }
    render();
    raf = requestAnimationFrame(tick);
  }
  const decode = (i) => {
    const r = recs[i];
    if (!r || r.end || r.decoded) return;
    r.decoded = true;
    for (const im of r.pg.querySelectorAll("img")) im.decode?.().catch?.(() => {});
  };
  function glide(to) {
    target = clamp(to, 0, N);
    if (still) {
      cancelAnimationFrame(raf);
      raf = 0;
      pos = target;
      vel = 0;
      render();
      return;
    }
    for (let i = Math.floor(Math.min(pos, target)); i <= Math.ceil(Math.max(pos, target)); i++) decode(i);
    if (!raf) {
      lastT = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  const whole = () => Math.abs(pos - Math.round(pos)) < 0.02;
  const step = (dir, ax = "y") => {
    if (whole()) axis = ax;
    glide(clamp((raf ? target : Math.round(pos)) + dir, 0, N));
  };

  // ---------- 手势：动多少走多少 ----------
  let g = null, dragRaf = 0; // 触摸事件一秒可能来上百个，画面一帧只画一次
  function down(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest("button, a, input, [data-ritual]")) return;
    // 按在照片上拖，浏览器默认当成「拖拽这张图」，走两步就把手势取消掉；选中文字也一样。这里要的是翻页
    e.preventDefault();
    // 按下时翻页可能还在路上：记下它正要去的那一张，松手时从那里数
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), p0: pos, base: raf ? target : Math.round(pos), flying: Boolean(raf), axis: null, far: 0, v: raf ? vel : 0, lastP: pos, lastT: performance.now(), moved: false };
    try {
      deck.setPointerCapture(e.pointerId);
    } catch {}
  }
  function move(e) {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    g.far = Math.max(g.far, Math.hypot(dx, dy));
    if (!g.axis) {
      if (g.far <= 9) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
      // 动了手才接管，弹簧停在这里，位置和速度都留着
      cancelAnimationFrame(raf);
      raf = 0;
      vel = g.v;
      if (whole()) axis = g.axis;
      const i0 = Math.round(g.p0), cur = chapters[chapterOf(Math.min(i0, N - 1))];
      // 横向只在章的开头停：往前是下一章，往后是这一章的开头（已经在开头就是上一章）
      g.fwd = chapters[chapterOf(Math.min(i0, N - 1)) + 1]?.first ?? N;
      g.back = i0 > cur.first ? cur.first : (chapters[chapterOf(Math.min(i0, N - 1)) - 1]?.first ?? 0);
      const c = recs[i0];
      if (c?.card) c.card.classList.add("is-drag");
      g.moved = true;
    }
    pos = g.axis === "y" ? clamp(g.p0 - dy / (H * 0.85), Math.max(0, g.p0 - 1), Math.min(N, g.p0 + 1)) : dx < 0 ? lerp(g.p0, g.fwd, clamp(-dx / (W * 0.62))) : lerp(g.p0, g.back, clamp(dx / (W * 0.62)));
    const now = performance.now(), dt = Math.max(1, now - g.lastT) / 1000;
    g.v = g.v * 0.8 + ((pos - g.lastP) / dt) * 0.2;
    g.lastP = pos;
    g.lastT = now;
    if (!still && !dragRaf) dragRaf = requestAnimationFrame(() => ((dragRaf = 0), render()));
  }
  function up(e, cancelled) {
    if (!g || e.pointerId !== g.id) return;
    const d = g;
    g = null;
    try {
      deck.releasePointerCapture(e.pointerId);
    } catch {}
    for (const r of recs) r.card?.classList.remove("is-drag");
    if (cancelled) return glide(Math.round(d.p0));
    if (!d.axis) {
      // 没有动：算点一下。弹簧没被接管，还在照常走
      if (d.far < 8 && performance.now() - d.t < 450) onTap?.(recs[Math.round(pos)], e);
      return;
    }
    cancelAnimationFrame(dragRaf);
    dragRaf = 0;
    render();
    const back = Math.abs(pos - d.p0) < 0.02;
    if (still) {
      // 不做动效：拖过一点就直接翻过去。往前是进度增加（手指往上、往左）
      const dir = pos - d.p0;
      if (d.axis === "y") return glide(clamp(Math.round(d.p0) + (dir > 0.02 ? 1 : dir < -0.02 ? -1 : 0), 0, N));
      return glide(back ? Math.round(d.p0) : pos < d.p0 ? d.back : d.fwd);
    }
    vel = d.v;
    // 松手后大致会滑到哪：竖向翻到最近的一张（从按下时正要去的那一张数，路上再甩一下也照算），横向要么翻到下一章、要么回到这一章的开头
    // carry：这一下手势自己能把进度带出去多远（拖了多少 + 甩出去的惯性）。够远就往前（或往后）数一张
    const carry = pos - d.p0 + d.v * 0.16;
    const k = Math.abs(carry) < (d.flying ? 0.35 : 0.5) ? 0 : Math.sign(carry) || 1;
    const to = d.axis === "y" ? clamp(d.base + k, 0, N) : back || Math.abs(carry) < 0.06 ? d.base : carry > 0 ? d.fwd : d.back;
    glide(to);
  }
  let wheelAt = 0;
  function wheel(e) {
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 480 || Math.abs(e.deltaY) < 6) return;
    wheelAt = now;
    step(Math.sign(e.deltaY), "y");
  }

  // ---------- 刚打开时这一页的进场：同一套错峰，只是不翻页也在演 ----------
  let revealRaf = 0, revealFor = null;
  function cancelReveal() {
    cancelAnimationFrame(revealRaf);
    revealRaf = 0;
    revealFor = null;
    revealSkip?.();
    revealSkip = null;
  }
  let revealSkip = null;
  function reveal(r, ms) {
    cancelReveal();
    if (still || r.end) return run(r, 1);
    revealFor = r;
    const t0 = performance.now();
    run(r, 0);
    // 揭晓可以跳过：落位之后手一碰就直接是终态
    const skip = () => cancelReveal() || run(r, 1);
    deck.addEventListener("pointerdown", skip, { capture: true, once: true });
    revealSkip = () => deck.removeEventListener("pointerdown", skip, { capture: true });
    const tk = (now) => {
      const t = clamp((now - t0) / ms);
      run(r, easeOut(t));
      revealRaf = t < 1 ? requestAnimationFrame(tk) : 0;
      if (t >= 1) {
        revealFor = null;
        revealSkip?.();
        revealSkip = null;
      }
    };
    revealRaf = requestAnimationFrame(tk);
  }

  const upEnd = (e) => up(e, false), upCancel = (e) => up(e, true);
  deck.addEventListener("pointerdown", down);
  deck.addEventListener("pointermove", move);
  deck.addEventListener("pointerup", upEnd);
  deck.addEventListener("pointercancel", upCancel);
  deck.addEventListener("wheel", wheel, { passive: false });

  function relayout() {
    // 重量之前先停稳：量的是卡片静止时的位置。还在路上就落到它正要去的那一张，不能退回去
    cancelAnimationFrame(raf);
    cancelAnimationFrame(dragRaf);
    raf = 0;
    dragRaf = 0;
    pos = target;
    vel = 0;
    g = null;
    const d = deck.getBoundingClientRect();
    W = d.width || 1;
    H = d.height || 1;
    origin = { left: d.left, top: d.top };
    clearTimeout(idleT);
    ghostCache.clear();
    passages.clear();
    for (const r of recs) r.measured = false;
    const i = Math.round(pos);
    prepareAround(i);
    prepareAll();
    render();
  }

  const api = {
    pos: () => pos,
    current: () => Math.round(pos),
    // 正要去的那一张：还在路上就是目标，停稳了就是当前。连点换章、连点翻页要从它往下数，不然路上那几下等于白点
    heading: () => Math.round(raf ? target : pos),
    still: () => still,
    step,
    // 到某一章的开头
    chapter(ci) {
      const t = chapters[ci];
      if (!t) return;
      if (whole()) axis = "x";
      glide(t.first);
    },
    // 重播某一页的进场（人格卡的「重播揭晓」）
    replay(i) {
      const r = recs[i];
      if (!r || r.end) return;
      reveal(r, clamp(r.span + 250, 900, 1600));
    },
    // 打开之后：备好相邻的页，把这一页的进场演一遍
    begin() {
      const i = Math.round(pos);
      decode(i - 1);
      decode(i);
      decode(i + 1);
      const r = recs[i];
      if (!r.end) reveal(r, clamp(r.span + 150, 600, 1500));
    },
    relayout,
    destroy() {
      cancelAnimationFrame(raf);
      cancelReveal();
      cancelAnimationFrame(dragRaf);
      clearTimeout(idleT);
      if (curPair) teardown();
      layer.remove();
      deck.removeEventListener("pointerdown", down);
      deck.removeEventListener("pointermove", move);
      deck.removeEventListener("pointerup", upEnd);
      deck.removeEventListener("pointercancel", upCancel);
      deck.removeEventListener("wheel", wheel);
      for (const r of recs) r.card?.classList.remove("is-drag");
    },
  };
  if (deck.isConnected) relayout();
  else paint(); // 还没挂到页面上：先只把该显示的那张挑出来（这一步不回报，外面还没接好），位置等挂上之后再量
  return api;
}
