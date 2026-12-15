// 翻卡里的互动。只用 Pointer Events 一套事件（鼠标、手指、触控笔通用），动效都在 rAF 里统一处理。
// 只有全屏翻卡会挂，离开时全部解绑；导出和系统「减弱动态效果」下不挂。
import { state } from "./store.js";
import { toast } from "./ui.js";
import { clamp, h } from "./util.js";
import { seeded, decorate, replay } from "./motion.js";
import { wireRitual } from "./fortune.js";
import { postmarkSvg, fortuneRow, CARD_W } from "./cards.js";
import { moreOf } from "./fortune.js";

const finePointer = () => typeof matchMedia === "function" && matchMedia("(hover:hover) and (pointer:fine)").matches;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 3D 视差 ----------
// area 是感应范围，target 跟着转（它的父级带 perspective 才看得出远近）；vars 把指针位置写成 --px / --py。
// 没有精确指针的设备（手机、平板）在 motion 为真时改用 devicemotion，都没有就保持不动。
export function parallax(area, target, { rx = 7, ry = 9, vars = null, motion = false } = {}) {
  if (reduced()) return () => {};
  let raf = 0, px = 0, py = 0;
  const stops = [];
  const listen = (t, type, fn) => (t.addEventListener(type, fn), stops.push(() => t.removeEventListener(type, fn)));
  const write = () => {
    target.style.transform = `rotateX(${(-py * rx).toFixed(2)}deg) rotateY(${(px * ry).toFixed(2)}deg)`;
    if (vars) {
      vars.style.setProperty("--px", px.toFixed(3));
      vars.style.setProperty("--py", py.toFixed(3));
    }
  };
  const frame = () => raf || (raf = requestAnimationFrame(() => (raf = 0, write())));
  const move = (e) => {
    const r = area.getBoundingClientRect();
    if (!r.width || !r.height) return;
    px = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
    py = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
    frame();
  };
  const tilt = (e) => {
    const g = e.accelerationIncludingGravity;
    if (!g) return;
    const portrait = innerHeight >= innerWidth;
    px = clamp(((portrait ? g.x : g.y) / 9.81) * 0.8, -0.5, 0.5);
    py = clamp(((portrait ? g.y : -g.x) / 9.81) * 0.8, -0.5, 0.5);
    frame();
  };
  const reset = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    px = py = 0;
    target.style.transform = "";
    write();
  };
  if (finePointer()) {
    listen(area, "pointermove", move);
    listen(area, "pointerleave", reset);
  } else if (motion && typeof DeviceMotionEvent !== "undefined") listen(window, "devicemotion", tilt);
  return () => {
    cancelAnimationFrame(raf);
    target.style.transform = "";
    stops.forEach((f) => f());
  };
}

// ---------- 翻卡里的全部互动 ----------
// 翻页本身（跟手、松手、换章）在 turn.js 里；这里只剩盖章、视差、磁吸、压痕和签卡的仪式。
export function mountInteractions({ deck, pages, current, moving }) {
  // 这一轮开了哪些互动，写在末位那张签卡上
  const spec = state.plan?.cards.find((c) => c.layout === "fortune");
  const enabled = new Set(Array.isArray(spec?.interactions) && spec.interactions.length ? spec.interactions : ["fling"]);
  const active = () => pages[Math.max(0, Math.min(pages.length - 1, current()))];
  const stops = [];
  const timers = new Set();
  const listen = (target, type, fn, opts) => (target.addEventListener(type, fn, opts), stops.push(() => target.removeEventListener(type, fn, opts)));
  const later = (fn, ms) => {
    const t = setTimeout(() => (timers.delete(t), fn()), ms);
    timers.add(t);
  };
  let raf = 0;
  const tasks = new Set();
  const frame = (fn) => {
    tasks.add(fn);
    if (!raf) raf = requestAnimationFrame(() => ((raf = 0), [...tasks].forEach((f) => f()), tasks.clear()));
  };
  let refresh = () => {}; // 翻到别的页之后叫一声，视差挪到新的当前页上

  // 盖章 / 撒纸屑：点一下卡片空白处，落点和角度由种子决定；每张卡 300 毫秒里最多一次
  const imprint = (p, e) => {
    const now = performance.now();
    if (now - (p.lastTap || 0) < 300) return;
    p.lastTap = now;
    const r = p.card.getBoundingClientRect(), k = r.width / CARD_W || 1;
    const rr = seeded((state.seed ^ Math.imul(p.i + 1, 3571)) >>> 0);
    const mark = rr() < 0.5;
    const node = mark
      ? postmarkSvg()
      : h("div", { class: "fb-confetti" }, Array.from({ length: 14 }, (_, j) => {
          const a = rr() * Math.PI * 2, d = 34 + rr() * 54;
          return h("i", { style: { "--tx": `${(Math.cos(a) * d).toFixed(1)}px`, "--ty": `${(Math.sin(a) * d - 22).toFixed(1)}px`, "--rr": `${Math.round((rr() - 0.5) * 540)}deg`, "--dl": `${Math.round(rr() * 60)}ms`, background: j % 3 ? "var(--accent)" : j % 2 ? "var(--ink)" : "var(--accent-ink)" } });
        }));
    node.classList.add("fb", mark ? "fb-mark" : "fb-burst");
    node.style.left = `${((e.clientX - r.left) / k + (rr() - 0.5) * 16).toFixed(1)}px`;
    node.style.top = `${((e.clientY - r.top) / k + (rr() - 0.5) * 16).toFixed(1)}px`;
    node.style.setProperty("--r", `${((rr() - 0.5) * 36).toFixed(1)}deg`);
    p.card.append(node);
    later(() => node.remove(), 920);
  }

  // 视差：指针在翻卡区移动时，当前这张卡（幅度是首页的一半）跟着转
  if (enabled.has("parallax")) {
    const slots = pages.map((p) => ({ p, frame: p.pg.querySelector(".frame"), inner: p.pg.firstElementChild }));
    const fine = finePointer();
    let px = 0, py = 0;
    // 翻页途中不转：连接物按不倾斜的位置落到新卡上，这时候卡片要是还带着视差，交还真元素会差几个像素
    const apply = () => {
      const a = active(), still = !moving?.();
      for (const s of slots) {
        if (s.p === a && still) {
          s.frame.classList.toggle("has-parallax", fine);
          s.frame.style.transform = `rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 4.5).toFixed(2)}deg)`;
        } else if (s.p === a && !still && s.frame.classList.contains("has-parallax")) {
          // 翻页途中立刻放平（不带过渡）
          s.frame.classList.remove("has-parallax");
          s.frame.style.transform = "";
          s.inner?.style.setProperty("--px", px.toFixed(3));
          s.inner?.style.setProperty("--py", py.toFixed(3));
        } else if (s.frame.style.transform) {
          s.frame.style.transform = "";
          s.frame.classList.remove("has-parallax");
        }
      }
    };
    const move = (e) => {
      const r = deck.getBoundingClientRect();
      px = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
      py = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
      frame(apply);
    };
    if (fine) {
      listen(deck, "pointermove", move);
      listen(deck, "pointerleave", () => ((px = py = 0), frame(apply)));
    } else if (typeof DeviceMotionEvent !== "undefined") {
      listen(window, "devicemotion", (e) => {
        const g = e.accelerationIncludingGravity;
        if (!g) return;
        const portrait = innerHeight >= innerWidth;
        px = clamp(((portrait ? g.x : g.y) / 9.81) * 0.8, -0.5, 0.5);
        py = clamp(((portrait ? g.y : -g.x) / 9.81) * 0.8, -0.5, 0.5);
        frame(apply);
      });
    }
    refresh = () => frame(apply);
    frame(apply);
  }

  // 磁吸 / 躲闪：邮戳、照片这些小装饰跟着指针挪一点，方向和幅度按种子分给每个元素
  let magRaf = 0;
  if (enabled.has("magnet")) {
    let nx = 0, ny = 0, running = false;
    const magnets = (p) => {
      if (p.magnets) return p.magnets;
      // 每个元素的方向和幅度各抽各的（一半跟着指针走，一半往反方向躲）
      const r = seeded((state.seed ^ Math.imul(p.i + 1, 2654435761)) >>> 0);
      p.magnets = [...p.card.querySelectorAll(".stamp, .postmark, .seal, .print, .motif svg[data-track]")].map((el) => {
        const m = 6 + r() * 12, a = r() * Math.PI * 2, sign = r() < 0.5 ? -1 : 1;
        return { el, vx: Math.cos(a) * sign * m, vy: Math.sin(a) * sign * m, x: 0, y: 0 };
      });
      return p.magnets;
    };
    const tick = () => {
      magRaf = 0;
      let live = false;
      const a = active();
      for (const p of pages) {
        if (!p.magnets) continue;
        for (const g of p.magnets) {
          const tx = p === a ? g.vx * nx * 2 : 0, ty = p === a ? g.vy * ny * 2 : 0;
          g.x += (tx - g.x) * 0.16;
          g.y += (ty - g.y) * 0.16;
          if (!tx && !ty && Math.abs(g.x) + Math.abs(g.y) < 0.08) {
            if (g.x || g.y) {
              g.x = g.y = 0;
              g.el.style.setProperty("--mx", "0px");
              g.el.style.setProperty("--my", "0px");
            }
            continue;
          }
          live = true;
          g.el.style.setProperty("--mx", `${g.x.toFixed(2)}px`);
          g.el.style.setProperty("--my", `${g.y.toFixed(2)}px`);
        }
      }
      running = live;
      if (live) magRaf = requestAnimationFrame(tick);
    };
    const wake = () => running || ((running = true), (magRaf = requestAnimationFrame(tick)));
    listen(deck, "pointermove", (e) => {
      if (moving?.()) return; // 翻页途中不跟：刚落位的那张要稳稳接住连接物，等指针再动才跟
      const now = active();
      magnets(now); // 装饰挂好之后第一次移进来时才认得出有哪些元素
      const r = now.card.getBoundingClientRect();
      nx = clamp((e.clientX - (r.left + r.width / 2)) / r.width, -0.6, 0.6);
      ny = clamp((e.clientY - (r.top + r.height / 2)) / r.height, -0.6, 0.6);
      wake();
    });
    listen(deck, "pointerleave", () => ((nx = ny = 0), wake()));
  }

  // 压痕：卡里能按的地方按下去缩一点、压出一圈内阴影，松手弹回来
  if (enabled.has("dent")) {
    let pressed = null;
    listen(deck, "pointerdown", (e) => {
      const t = e.target.closest("[data-dent]");
      if (!t) return;
      pressed = t;
      t.classList.add("is-pressed");
    });
    const release = () => {
      pressed?.classList.remove("is-pressed");
      pressed = null;
    };
    listen(window, "pointerup", release);
    listen(window, "pointercancel", release);
  }

  // 末位那张签卡：仪式，和揭开之后的「喜欢 / 换一个」
  const fp = pages.find((p) => p.card.classList.contains("l-fortune"));
  if (fp && spec) {
    listen(fp.card, "click", (e) => {
      const b = e.target.closest("[data-ft]");
      if (!b) return;
      const gi = Number(b.dataset.g), g = spec.groups?.[gi];
      if (!g?.candidates?.length) return;
      if (b.dataset.ft === "like") {
        const c = g.candidates[g.current];
        c.liked = !c.liked;
        b.setAttribute("aria-pressed", c.liked ? "true" : "false");
        b.textContent = c.liked ? "已喜欢" : "喜欢";
      } else {
        // 换一个：换掉的那一部记下来，整理台里再「换一张」时它也不会回来
        const gone = g.candidates[g.current];
        if (b.dataset.ft === "swap" && gone && g.candidates.length > 1) {
          gone.rejected = true;
          spec.rejected = [...(spec.rejected || []), gone.title];
        }
        // 已体验：记下来，以后不再出现。两项都只是换到下一部，另外两项不动
        if (b.dataset.ft === "done" && gone) spec.experienced = [...(spec.experienced || []), gone.title];
        if (g.current + 1 >= g.candidates.length && !moreOf(spec, gi).length) return toast("这一类的候选都出现过了");
        g.current = Math.min(g.candidates.length - 1, g.current + 1);
        const row = fortuneRow(spec, gi, true);
        decorate(row, state.seed, fp.i);
        b.closest(".ft-row")?.replaceWith(row);
      }
    });
    const done = () => replay(fp.card.querySelectorAll(".ft-list .m-in"));
    stops.push(wireRitual(fp.card, spec, done));
  }
  // 人格卡上的「为什么是这颗键」「保存这张」、关联卡上的出处和本人的回答：这里只认点击，弹什么由结果页决定（它才知道题和亮点）
  const pp = pages.find((p) => p.card.classList.contains("l-persona"));
  if (pp)
    listen(pp.card, "click", (e) => {
      if (e.target.closest("[data-ps]")) pp.card.dispatchEvent(new CustomEvent("persona:why", { bubbles: true }));
      if (e.target.closest("[data-ps-save]")) pp.card.dispatchEvent(new CustomEvent("persona:save", { bubbles: true }));
    });
  const lp = pages.find((p) => p.card.classList.contains("l-link"));
  if (lp)
    listen(lp.card, "click", (e) => {
      const t = e.target.closest("[data-lk], [data-lk-yes], [data-lk-no], [data-lk-edit]");
      if (!t) return;
      lp.card.dispatchEvent(new CustomEvent("link:action", { bubbles: true, detail: { id: t.dataset.lk, yes: t.hasAttribute("data-lk-yes"), no: t.hasAttribute("data-lk-no"), edit: t.hasAttribute("data-lk-edit") } }));
    });

  const stop = () => {
    stops.forEach((f) => f());
    cancelAnimationFrame(raf);
    cancelAnimationFrame(magRaf);
    timers.forEach(clearTimeout);
    pages.forEach((p) => {
      const f = p.pg.querySelector(".frame");
      if (f) {
        f.style.transform = "";
        f.classList.remove("has-parallax");
      }
    });
  };
  // 翻页引擎认出「点了一下」时叫这个：这一轮开了盖章才盖
  stop.tap = (p, e) => {
    if (enabled.has("stamp") && p?.card) imprint(p, e);
  };
  stop.refresh = () => refresh();
  return stop;
}
