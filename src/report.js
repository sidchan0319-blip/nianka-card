// 结果页：全屏翻卡（沉浸浏览）与整理台（编辑、排序、隐藏、导出）
import { state, setState, visibleCards, yearOf } from "./store.js";
import { go } from "./router.js";
import { h, fmt, deepClone, prefersReducedMotion } from "./util.js";
import { button, icon, toast, sheet, cardFrame, lightbox, maskStyle } from "./ui.js";
import { animateCard, EXPORT_PX, FIELDS, LAYOUTS, LAYOUT_LABEL, setYear } from "./cards.js";
import { design, credit } from "./api.js";
import { openExport, cardBlob, shareBlob, shareCard, fileStem, saveImage } from "./export.js";
import { mountMotion, planFor } from "./motion.js";
import { mountInteractions } from "./interaction.js";
import { reroll } from "./fortune.js";
import { openAnswerSheet } from "./flow.js";
import { mountShell, playIntro, lowPerf } from "./shell.js";

const images = () => state.images.map((i) => i.dataUrl);
const pad2 = (n) => String(n).padStart(2, "0");
const STILL = { dir: 1, mag: 0, ry: 0, rz: 0 }; // 不做动效时，卡片只按原来的方式淡出、缩小

// ---------- 全屏翻卡 ----------
const GOLD = "#D9A441";
// 章节按顺序归并：相邻的同名章算一章
const chaptersOf = (cards) => {
  const out = [];
  cards.forEach((c, i) => {
    const name = String(c.chapter || "").trim() || "这一年";
    const last = out[out.length - 1];
    if (last && last.name === name) last.last = i;
    else out.push({ name, first: i, last: i });
  });
  return out;
};
// 金色刻度弧：走到第几页，亮到第几格
function tickArc(i, total) {
  const N = 28, on = Math.round(((i + 1) / Math.max(1, total)) * N), cx = 60, cy = 58, r = 46;
  const ticks = Array.from({ length: N }, (_, k) => {
    const a = Math.PI + (k / (N - 1)) * Math.PI, big = k % 7 === 0, r1 = r - (big ? 9 : 5);
    return h("svg:line", { x1: (cx + Math.cos(a) * r1).toFixed(1), y1: (cy + Math.sin(a) * r1).toFixed(1), x2: (cx + Math.cos(a) * r).toFixed(1), y2: (cy + Math.sin(a) * r).toFixed(1), stroke: k < on ? GOLD : "rgba(243,238,228,.28)", "stroke-width": big ? 1.3 : 0.8 });
  });
  return h("svg:svg", { class: "vp-arc", viewBox: "0 0 120 66", "aria-hidden": "true" }, h("svg:path", { d: `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`, fill: "none", stroke: GOLD, "stroke-width": 0.7, opacity: 0.3 }), ticks);
}
// 右栏（手机上在卡片下面）写什么：年度数字取卡上最要紧的那个数，短评取正文第一句
const keyNumber = (c) => {
  if (c.layout === "stat" && c.number != null) return `${fmt(c.number)}${c.unit ? ` ${c.unit}` : ""}`;
  if (c.layout === "photo" && c.chip) return String(c.chip);
  const t = String(c.title || (c.lines || [])[0] || c.eyebrow || "").split("\n")[0];
  return t.length > 16 ? `${t.slice(0, 15)}…` : t;
};
const shortLine = (c) => {
  const t = String(c.body || c.blurb || c.aside || "").split(/[。！？]/)[0].trim();
  return t.length > 46 ? `${t.slice(0, 45)}…` : t;
};
function metaPanel(c, i, total, ch, ci) {
  return h(
    "aside",
    { class: "vp-meta", "aria-hidden": "true" },
    tickArc(i, total),
    h("p", { class: "vp-chapter" }, h("b", { text: pad2(ci + 1) }), h("span", { text: ch.name })),
    h("p", { class: "vp-num", text: keyNumber(c) }),
    shortLine(c) ? h("p", { class: "vp-line", text: shortLine(c) }) : null,
    c.sourceLabel ? h("p", { class: "vp-src", text: `来源：${c.sourceLabel}` }) : null,
    h("p", { class: "vp-page" }, pad2(i + 1), h("em", { text: ` / ${pad2(total)}` })),
  );
}

export function mountViewer(opts = {}) {
  if (!state.plan) return go("home");
  setYear(yearOf());
  const cards = visibleCards();
  const ratio = state.ratio;
  const reduce = prefersReducedMotion();
  const still = reduce || lowPerf(); // 减弱动态效果或机器吃力：外壳不演，直接是清晰的终态
  const seed = state.seed || 1;
  const chapters = chaptersOf(cards);
  const chapterOf = (i) => Math.max(0, chapters.findIndex((c) => i >= c.first && i <= c.last));
  const narrow = () => matchMedia("(max-width: 760px)").matches;
  const deck = h("div", { class: "deck", tabindex: "-1", "aria-label": "年度贺卡，上下滑动翻页" });
  // 上下要留给导航和纸扇；手机上卡片在上、文字在下，桌面左图右文。桌面端允许略微放大，不然 480 宽的卡片在大屏上显得小
  const room = () => deck.clientHeight - (narrow() ? 396 : 182);
  const pages = cards.map((spec, i) => {
    const ci = chapterOf(i);
    const fr = cardFrame(spec, { page: i + 1, total: cards.length, animate: !reduce, ratio }, { maxHeight: room, maxScale: 1.2 });
    const pg = h("section", { class: `vpage${ci === 0 ? " is-chapter" : ""}${spec.layout === "fortune" ? " is-last" : ""}`, "data-i": i, "aria-label": `第 ${i + 1} 张` }, h("div", { class: "vpage-inner" }, fr.wrap), metaPanel(spec, i, cards.length, chapters[ci], ci));
    deck.append(pg);
    return { pg, fr, card: fr.card, i, active: false };
  });
  deck.append(endPage(cards.length));
  // 动效和互动只在全屏翻卡里挂；系统开了「减弱动态效果」，卡片就整张按静态呈现
  const motion = reduce ? null : mountMotion({ pages, seed, sig: cards.find((c) => c.layout === "fortune")?.signature });

  const num = h("span", { class: "hud-num" }, pad2(1));
  const bar = h("i", { class: "hud-bar" });
  const touch = matchMedia("(pointer:coarse)").matches;
  const hint = h("div", { class: "swipe-hint" }, h("span", { text: touch ? "上滑翻卡，左右滑换章" : "滚动翻卡，← → 换章" }), h("i", null, icon("down", 16)));
  const leave = () => go("home", { keepScroll: true, fromLeft: true });
  const reanswer = () => openAnswerSheet({ onDone: () => go("viewer", { index: current() }) });
  const hud = h(
    "div",
    { class: "hud" },
    h(
      "div",
      { class: "hud-top" },
      h(
        "div",
        { class: "hud-left" },
        h("button", { class: "hud-btn", type: "button", onclick: leave, title: "回到书桌" }, icon("back", 16), h("span", { text: "书桌" })),
        h("button", { class: "hud-btn", type: "button", onclick: () => go("grid"), title: "整理台" }, h("i", { class: "grid-glyph" }, h("i"), h("i"), h("i"), h("i")), h("span", { text: "整理台" })),
      ),
      h("div", { class: "hud-mid" }, h("span", { class: "hud-count" }, num, h("em", { text: ` / ${pad2(cards.length)}` })), h("div", { class: "hud-track" }, bar)),
      h(
        "div",
        { class: "hud-right" },
        state.questions?.length ? h("button", { class: "hud-btn", type: "button", onclick: reanswer, title: "改一改我的回答" }, icon("edit", 16), h("span", { text: "改答" })) : null,
        h("button", { class: "hud-btn", type: "button", onclick: () => openExport({ cards, startIndex: current() }), title: "导出" }, icon("download", 18), h("span", { text: "导出" })),
      ),
    ),
    hint,
  );
  const prevB = h("button", { class: "nav-btn prev", type: "button", "aria-label": "上一章", onclick: () => goChapter(chapterOf(current()) - 1) }, icon("back", 22));
  const nextB = h("button", { class: "nav-btn next", type: "button", "aria-label": "下一章", onclick: () => goChapter(chapterOf(current()) + 1) }, icon("chev", 22));
  const el = h("div", { class: "viewer" }, deck, hud, prevB, nextB);
  const shell = mountShell({ el, chapters, onJump: goChapter });
  document.body.classList.add("is-locked");

  let raf = 0;
  const layout = () => {
    pages.forEach((p) => p.fr.fit());
    motion?.place(); // 装饰要避开文字，得等卡片量完尺寸再摆
    update(true);
  };
  let lastIdx = -1, lastAtEnd = false, lastCh = -1;
  const current = () => {
    const idx = Math.round(deck.scrollTop / Math.max(1, deck.clientHeight));
    return Math.max(0, Math.min(pages.length - 1, idx));
  };
  const update = (force = false) => {
    const vh = deck.clientHeight || 1;
    for (const p of pages) {
      const r = p.pg.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const c = (r.top + r.height / 2 - vh / 2) / vh;
      const a = Math.min(1, Math.abs(c));
      p.card.style.opacity = String(1 - a * 0.5);
      // 翻页时卡片往一侧滑、带一点转角：方向和幅度按这次的种子分给每张卡。甩动、回弹的位移（o）也叠在这里
      const m = reduce ? STILL : planFor(seed, p.i);
      const o = p.offset || p.fling || null;
      p.card.style.transform = `${o ? `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) rotate(${o.r.toFixed(2)}deg) ` : ""}scale(${(p.fr.scale * (1 - a * 0.08)).toFixed(4)}) translate(${(c * m.dir * m.mag).toFixed(2)}%, ${(c * -5).toFixed(2)}%) rotateX(${(c > 0 ? -c * 4 : c * 2).toFixed(2)}deg) rotateY(${(c * m.dir * m.ry).toFixed(2)}deg) rotateZ(${(c * m.rz).toFixed(2)}deg)`;
      if (reduce) continue;
      if (a < 0.62 && !p.active) {
        p.active = true;
        p.card.classList.remove("is-out");
        p.card.classList.add("is-active");
        animateCard(p.card);
      } else if (a >= 0.8 && p.active) {
        // 离开画面：元素各自往另一个方向退出去
        p.active = false;
        p.card.classList.remove("is-active");
        p.card.classList.add("is-out");
      }
    }
    const idx = current();
    const atEnd = Math.round(deck.scrollTop / vh) >= pages.length; // 已经翻到最后一屏（收尾页）
    const ch = chapterOf(idx);
    if (idx !== lastIdx || atEnd !== lastAtEnd || ch !== lastCh || force) {
      lastAtEnd = atEnd;
      lastIdx = idx;
      if (ch !== lastCh || force) {
        lastCh = ch;
        shell.set(ch); // 章内翻卡不转纸扇，只有换章才转
      }
      num.textContent = pad2(idx + 1);
      const total = deck.scrollHeight - deck.clientHeight;
      bar.style.width = `${total > 0 ? (deck.scrollTop / total) * 100 : 100}%`;
      hint.classList.toggle("hide", idx > 0);
      const ci = chapterOf(idx);
      prevB.disabled = ci <= 0;
      nextB.disabled = ci >= chapters.length - 1;
      document.title = `${idx + 1}/${cards.length} · 给自己的年度贺卡`;
    }
    raf = 0;
  };
  const schedule = () => raf || (raf = requestAnimationFrame(() => update()));
  const jump = (dir) => {
    const idx = Math.min(pages.length, Math.max(0, current() + dir));
    deck.scrollTo({ top: idx * deck.clientHeight, behavior: reduce ? "instant" : "smooth" }); // 减弱动态效果时直接跳过去
  };

  // 换章：旧卡缩回原槽，纸扇恢复清晰并绕轴转一格，新卡抽出，背景再次虚化，页码同步。约 550ms。连点时上一段先走完
  let seq = null;
  function goChapter(ci) {
    const target = chapters[ci];
    if (!target) return;
    const from = chapterOf(current());
    if (ci === from && !seq) return;
    const move = () => {
      deck.scrollTop = target.first * deck.clientHeight;
      const p = pages[target.first];
      if (!still) {
        p.card.classList.remove("is-extract");
        void p.card.offsetWidth;
        p.card.classList.add("is-extract");
      }
      update(true);
    };
    seq?.flush();
    if (still) return move();
    const cur = pages[Math.max(0, Math.min(pages.length - 1, current()))];
    const s = { timers: [], moved: false };
    s.flush = () => {
      s.timers.forEach(clearTimeout);
      if (!s.moved) move();
      cur.card.classList.remove("is-retract");
      if (seq === s) seq = null;
    };
    seq = s;
    cur.card.classList.add("is-retract");
    shell.set(ci);
    shell.focus(430);
    s.timers.push(setTimeout(() => { move(); s.moved = true; }, 230));
    s.timers.push(setTimeout(() => pages[target.first].card.classList.remove("is-extract"), 620));
    s.timers.push(setTimeout(() => el.classList.remove("sh-focus"), 430));
    s.timers.push(setTimeout(() => { cur.card.classList.remove("is-retract"); if (seq === s) seq = null; }, 380));
  }

  const onKey = (e) => {
    if (e.key === "Escape") return leave();
    if (e.key === "ArrowLeft") return goChapter(chapterOf(current()) - 1);
    if (e.key === "ArrowRight") return goChapter(chapterOf(current()) + 1);
    const map = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
    if (e.key === " ") return jump(e.shiftKey ? -1 : 1);
    if (map[e.key]) {
      e.preventDefault();
      jump(map[e.key]);
    }
  };
  // 人格卡上的依据：回答直接看；亮点可以点回原图
  const onEvidence = (e) => {
    const spec = cards.find((c) => c.layout === "persona");
    const ev = spec?.evidence?.[e.detail.index];
    if (!ev) return;
    const body =
      ev.type === "answer"
        ? h("div", { class: "ev-body" }, h("p", { class: "sheet-text", text: ev.text }), h("p", { class: "ev-answer" }, "你的回答：", h("b", { text: `「${ev.answer}」` })), h("p", { class: "fine", text: "来年推荐里，这一类只按这个回答排。" }))
        : h(
            "div",
            { class: "ev-body" },
            ...(ev.ids || []).map((id) => state.analysis?.highlights?.find((x) => x?.id === id)).filter(Boolean).map((hl) => {
              const sources = (hl.sourceImages || []).map((i) => state.images[i]).filter(Boolean);
              return h("div", { class: "ev-hl" }, h("b", { text: hl.title }), hl.keyInfo ? h("p", { class: "fine", text: hl.keyInfo }) : null, sources.length ? h("div", { class: "source-grid" }, sources.map((im) => h("button", { class: "source-img", type: "button", onclick: () => lightbox(im, { caption: im.name }) }, h("img", { src: im.dataUrl, alt: im.name }), (im.mask || []).map((r) => h("i", { class: "thumb-mask", style: maskStyle(r) }))))) : null);
            }),
          );
    let s;
    s = sheet({
      title: ev.type === "answer" ? "这个称号从哪来" : "这句话的依据",
      subtitle: "每一句判断都能回到你的记录或你的回答。",
      className: "sheet-source",
      body,
      actions: [button("知道了", { onClick: () => s.close() }), button("改一改回答", { variant: "primary", onClick: () => { s.close(); reanswer(); } })],
    });
  };
  const onResize = () => layout();
  let ix = null; // 翻卡里的互动，挂上之后离开时统一解绑
  deck.addEventListener("scroll", schedule, { passive: true });
  deck.addEventListener("persona:evidence", onEvidence);
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", onKey);
  document.getElementById("topbar").replaceChildren();

  const ready = () => {
    const start = Math.min(pages.length, Math.max(0, Number(opts.index) || 0)); // 等于张数时是收尾页
    if (start > 0) deck.scrollTop = start * deck.clientHeight;
    deck.focus({ preventScroll: true });
    update(true);
    if (!reduce) {
      // 横向甩动交给换章，竖向翻卡照旧
      ix = mountInteractions({ deck, pages, jump: (d) => goChapter(chapterOf(current()) + d), render: update, current });
      hintOnce();
    }
    // 缩放框的观察器会在这一帧末尾再量一次宽度、重写一次缩放；下一帧补一次，翻页的侧滑和转角才不会丢
    requestAnimationFrame(() => update(true));
  };
  const play = !still && !state.entered; // 入场只在这一套第一次打开时演
  state.entered = true;
  requestAnimationFrame(() => {
    pages.forEach((p) => p.fr.fit());
    motion?.place();
    if (!play) return ready();
    playIntro({ el, shell, onDone: ready });
  });
  // 这一轮开了哪些玩法，第一次进来时说一声，省得没人发现。
  // 等封面进场演完再出，免得两条信息抢同一眼；这期间已经自己往下翻的，不用再教
  let gone = false, hintT = 0;
  const hintOnce = () => {
    const f = cards.find((c) => c.layout === "fortune");
    if (!f || state.plan.hinted) return;
    state.plan.hinted = true;
    hintT = setTimeout(() => {
      if (gone || current() > 0) return;
      const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
      const word = { draw: "抽一张", scratch: "刮一刮", shake: "摇一摇", fling: "左右甩动换章", parallax: fine ? "移动指针有视差" : "转动手机有视差", magnet: "小装饰会跟着躲", dent: "按下去有压痕", stamp: "点空白处盖章" };
      toast([f.ritual, ...(f.interactions || [])].map((k) => word[k]).filter(Boolean).join(" · "), { ms: 4800 });
    }, play ? 3200 : 1500);
  };
  return {
    el,
    cleanup: () => {
      gone = true;
      clearTimeout(hintT);
      seq?.flush();
      ix?.();
      shell.destroy();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("is-locked");
      document.title = `给自己的年度贺卡 · ${yearOf()}`;
    },
  };
}

function endPage(total) {
  const cards = visibleCards();
  // 优先分享人格卡；没有就分享身份卡；再没有就最后一张内容卡（末位固定是签卡，不拿它当分享卡）
  const persona = cards.find((c) => c.layout === "persona");
  const share = persona || cards.find((c) => c.layout === "identity") || cards.filter((c) => c.layout !== "fortune").slice(-1)[0];
  const at = cards.indexOf(share);
  return h(
    "section",
    { class: "vpage vpage-end", "aria-label": "翻完了" },
    h(
      "div",
      { class: "end-card" },
      h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "最后一张"),
      h("h2", { text: "这一年，收好了。" }),
      h("p", { class: "sub", text: `${total} 张贺卡。整套存下来，或者挑几张单独发出去，都行。` }),
      h(
        "div",
        { class: "end-actions" },
        persona
          ? button("分享年度人格卡 1080×1440", { variant: "primary", size: "lg", icon: "share", onClick: () => shareCard(persona, { page: at + 1, total: cards.length, filename: `${yearOf()}年度人格.png` }).catch((e) => (console.error(e), toast("人格卡没有生成成功，再试一次", { type: "error", ms: 6000 }))) })
          : null,
        state.questions?.length ? button("改一改我的回答", { variant: "ghost", size: "lg", icon: "edit", onClick: () => openAnswerSheet({ onDone: () => go("viewer", { index: cards.length }) }) }) : null,
        button("全部保存", { variant: persona ? "ghost" : "primary", size: "lg", icon: "download", onClick: () => openExport({ cards }) }),
        !persona && share
          ? button("分享年度身份卡", { variant: "ghost", size: "lg", icon: "share", onClick: async () => {
              const blob = await cardBlob(share, { page: cards.indexOf(share) + 1, total: cards.length });
              await shareBlob(blob, `${fileStem(cards.indexOf(share))}.png`);
            } })
          : null,
        button("保存我的年度画像 PDF", { variant: "ghost", size: "lg", icon: "download", onClick: async () => {
          try {
            const { saveProfilePdf } = await import("./pdf.js");
            await saveProfilePdf();
          } catch (e) {
            console.error(e);
            toast(e.message || "画像 PDF 没有生成成功，再试一次", { type: "error", ms: 6000 });
          }
        } }),
        button("去整理台调整", { variant: "ghost", size: "lg", onClick: () => go("grid") }),
      ),
      h("p", { class: "end-brand", text: state.plan.demo ? "示例 · 来自内置的虚构记录" : `${credit().reader || "智谱 GLM"} 读懂你的 ${yearOf()} · ZCode 制作` }),
    ),
  );
}

// ---------- 整理台 ----------
export function mountGrid() {
  if (!state.plan) return go("home");
  const cards = state.plan.cards;
  const grid = h("div", { class: "cards-grid" });
  const meta = h("p", { class: "grid-meta" });
  const ratioSeg = h("div", { class: "seg", role: "radiogroup", "aria-label": "比例" }, ["3:4", "9:16"].map((r) => h("button", { type: "button", class: r === state.ratio ? "on" : "", role: "radio", "aria-checked": String(r === state.ratio), onclick: () => {
    if (state.ratio === r) return;
    setState({ ratio: r });
    go("grid", { keepScroll: true });
  } }, r, h("small", { text: `${EXPORT_PX[r].w}×${EXPORT_PX[r].h}` }))));
  const colo = h("input", { type: "checkbox", checked: state.colophon, onchange: (e) => { setState({ colophon: e.target.checked }); renderAll(); } });
  const issues = state.plan.issues || [];
  const el = h(
    "div",
    { class: "page grid-page" },
    h(
      "main",
      { class: "wide" },
      h(
        "header",
        { class: "grid-head" },
        h("div", null, h("p", { class: "kicker" }, h("i", { class: "kicker-dot" }), "我的贺卡"), h("h2", { class: "page-title", text: "整理台" })),
        meta,
      ),
      h(
        "div",
        { class: "toolbar" },
        button("全屏浏览", { icon: "expand", onClick: () => go("viewer") }),
        state.questions?.length ? button("改答", { icon: "edit", onClick: () => openAnswerSheet({ onDone: () => go("grid", { keepScroll: true }) }) }) : null,
        ratioSeg,
        button("分享卡", { icon: "share", onClick: async () => {
          const c = cards.find((x) => x.layout === "persona" && !x.hidden) || cards.find((x) => x.layout === "identity" && !x.hidden) || visibleCards().filter((x) => x.layout !== "fortune").slice(-1)[0];
          if (!c) return toast("没有可以分享的贺卡");
          if (c.layout === "persona") return shareCard(c, { page: visibleCards().indexOf(c) + 1, total: visibleCards().length, filename: `${yearOf()}年度人格.png` });
          const blob = await cardBlob(c, { page: visibleCards().indexOf(c) + 1, total: visibleCards().length });
          await shareBlob(blob, `${yearOf()}年度身份卡.png`, { title: `我的 ${yearOf()} 年度身份` });
        } }),
        button("生成长图", { icon: "image", onClick: () => openExport({ quick: "long" }) }),
        button("全部导出 ZIP", { variant: "primary", icon: "download", onClick: () => openExport({ quick: "zip" }) }),
      ),
      h(
        "div",
        { class: "toolbar-sub" },
        h("label", { class: "toggle" }, colo, h("i"), h("span", { text: `贺卡落款：${credit().short || "智谱 GLM"}` })),
        issues.length ? h("button", { class: "link-warn", type: "button", onclick: () => toast(`有 ${issues.length} 张贺卡上的数字在亮点里找不到出处，已标出，请核对`, { type: "error", ms: 6500 }) }, icon("warn", 16), h("span", { text: `${issues.length} 张的数字待核对` })) : null,
      ),
      grid,
    ),
  );
  const frames = [];
  function renderAll() {
    frames.splice(0).forEach((f) => f.destroy());
    const vis = cards.filter((c) => !c.hidden);
    meta.textContent = `${vis.length} 张 · ${state.ratio} · ${state.plan.demo ? "演示模式" : "AI 在线"}`;
    const order = [...vis, ...cards.filter((c) => c.hidden)];
    grid.replaceChildren(
      ...order.map((c) => {
        const hidden = c.hidden;
        const no = vis.indexOf(c);
        const fr = cardFrame(c, { page: no + 1, total: vis.length, animate: false });
        frames.push(fr);
        // 手机上一行放不下六个操作：编辑 / 换一张 / 更多 留在外面，其余收进「更多」
        const bar = h(
          "figcaption",
          { class: "gc-bar" },
          h("span", { class: "gc-no", text: hidden ? "—" : pad2(no + 1) }),
          tool("编辑", "edit", () => openEditor(c, () => renderAll())),
          tool("换一张", "refresh", () => redo(c, bar)),
          tool("上移", "up", () => move(c, -1), "tool-secondary"),
          tool("下移", "down", () => move(c, 1), "tool-secondary"),
          hidden ? tool("恢复", "show", () => toggleHide(c), "tool-secondary") : tool("隐藏", "hide", () => toggleHide(c), "tool-secondary"),
          tool("PNG", "download", () => exportOne(c, no), "tool-secondary"),
          tool("更多", "more", () => openMore(c, no), "tool-more"),
        );
        const warn = issues.find((x) => x.id === c.id) ? h("span", { class: "gc-warn", title: "卡片上的数字在亮点里找不到出处", onclick: () => openEditor(c, () => renderAll()) }, icon("warn", 14), "数字待核对") : null;
        return h("figure", { class: `gc ${hidden ? "is-hidden" : ""}`, "data-id": c.id }, h("div", { class: "gc-view", onclick: (e) => (e.target.closest("button") || hidden ? null : go("viewer", { index: no })) }, fr.wrap, hidden ? h("div", { class: "gc-veil" }, h("span", { text: "已隐藏，不会出现在翻卡和导出里" })) : null, warn), bar);
      }),
    );
  }
  async function exportOne(c, no) {
    try {
      saveImage(await cardBlob(c, { page: no + 1, total: visibleCards().length }), `${fileStem(no)}.png`);
    } catch (e) {
      console.error(e);
      toast("导出没有成功，再试一次", { type: "error" });
    }
  }
  function openMore(c, no) {
    const vis = cards.filter((x) => !x.hidden);
    const pos = vis.indexOf(c);
    const act = (label, ic, fn, { disabled = false, danger = false } = {}) => h("button", { type: "button", class: `action ${danger ? "danger" : ""}`, disabled: disabled ? "" : null, onclick: () => { close(); fn(); } }, icon(ic, 18), h("span", { text: label }));
    let close = () => {};
    const s = sheet({
      title: `第 ${pad2(no + 1)} 张`,
      subtitle: c.hidden ? "这张已隐藏。" : "还可以对它做这些。",
      className: "sheet-more",
      body: h(
        "div",
        { class: "action-list" },
        act("编辑文字与配色", "edit", () => openEditor(c, () => renderAll())),
        act("换一种设计", "refresh", () => redo(c, document.querySelector(`.gc[data-id="${c.id}"] .gc-bar`)), { disabled: c.hidden }),
        act("上移一位", "up", () => move(c, -1), { disabled: c.hidden || pos <= 0 }),
        act("下移一位", "down", () => move(c, 1), { disabled: c.hidden || pos >= vis.length - 1 }),
        act(c.hidden ? "恢复这张" : "隐藏这张", c.hidden ? "show" : "hide", () => toggleHide(c), { danger: !c.hidden }),
        act("导出这一张 PNG", "download", () => exportOne(c, no)),
      ),
      onClose: () => {},
    });
    close = s.close;
  }
  function tool(label, ic, fn, cls = "") {
    return h("button", { class: `tool ${cls}`, type: "button", title: label, "aria-label": label, onclick: fn }, icon(ic, 15), h("span", { text: label }));
  }
  function move(c, d) {
    const vis = cards.filter((x) => !x.hidden);
    const i = vis.indexOf(c), j = i + d;
    if (j < 0 || j >= vis.length) return;
    const a = cards.indexOf(vis[i]), b = cards.indexOf(vis[j]);
    [cards[a], cards[b]] = [cards[b], cards[a]];
    renderAll();
  }
  function toggleHide(c) {
    c.hidden = !c.hidden;
    if (!visibleCards().length) return (c.hidden = false), toast("至少留一张贺卡");
    renderAll();
  }
  async function redo(c, bar) {
    if (state.busy) return;
    if (c.layout === "fortune") {
      // 签卡不调模型：重新抽一次候选，仪式和互动项不变
      reroll(c);
      renderAll();
      return toast("又抽了一签");
    }
    setState({ busy: true });
    bar.classList.add("busy");
    const n = (c.variant || 0) + 1;
    try {
      const data = await design({ scope: "card", card: c, variant: n });
      if (data.demo) Object.assign(c, data.card, { variant: n });
      else {
        // 真实模型给的是一张完整的新卡：整体替换，别留下旧版式的字段
        const keep = { id: c.id, hidden: !!c.hidden, variant: n };
        for (const k of Object.keys(c)) delete c[k];
        Object.assign(c, data.card, keep);
      }
      renderAll();
      toast("换了一种设计");
    } catch (e) {
      toast(e.message || "没有换成功，再试一次", { type: "error" });
    } finally {
      setState({ busy: false });
      bar.classList.remove("busy");
    }
  }
  renderAll();
  return { el, cleanup: () => frames.splice(0).forEach((f) => f.destroy()) };
}

// ---------- 编辑某一张 ----------
export function openEditor(card, onSaved) {
  const draft = deepClone(card);
  const preview = h("div", { class: "editor-preview" });
  let frame = null;
  const fields = h("div", { class: "editor-fields" });
  const rerender = () => {
    frame?.destroy();
    frame = cardFrame(draft, { page: 1, total: 1, animate: false, ratio: state.ratio }, { observe: false, maxHeight: Math.min(400, window.innerHeight * 0.42) });
    frame.card.classList.add("no-shadow");
    preview.replaceChildren(frame.wrap);
    const pw = Math.max(120, preview.clientWidth - 32);
    frame.fit(pw);
  };
  let t = 0;
  const changed = () => {
    clearTimeout(t);
    t = setTimeout(rerender, 140);
  };
  const input = (label, key, { multi = false, num = false, max = 120 } = {}) => {
    const el = multi ? h("textarea", { rows: 2, class: "in", oninput: (e) => ((draft[key] = e.target.value), changed()) }) : h("input", { class: "in", type: num ? "number" : "text", maxlength: max, oninput: (e) => ((draft[key] = num ? e.target.value.replace(/[^\d.\-]/g, "") : e.target.value), changed()) });
    el.value = num ? (draft[key] ?? "") : Array.isArray(draft[key]) ? draft[key].join("\n") : draft[key] ?? "";
    return h("label", { class: "field" }, h("span", { class: "field-label", text: label }), el);
  };
  const rowsEditor = (label, key, cols) => {
    const list = h("div", { class: "rows" });
    const draw = () => {
      list.replaceChildren(
        ...(draft[key] || []).map((row, i) =>
          h(
            "div",
            { class: "row-edit" },
            cols.map(([cLabel, cKey, opts]) => {
              const el = h(opts?.multi ? "textarea" : "input", { class: "in", rows: 1, placeholder: cLabel, oninput: (e) => ((row[cKey] = opts?.num ? Number(e.target.value.replace(/[^\d.-]/g, "")) || 0 : e.target.value), changed()) });
              el.value = row[cKey] ?? "";
              return el;
            }),
            h("button", { class: "icon-btn", type: "button", "aria-label": "删除这一行", onclick: () => (draft[key].splice(i, 1), draw(), changed()) }, icon("close", 14)),
          ),
        ),
      );
    };
    draw();
    return h("div", { class: "field" }, h("span", { class: "field-label", text: label }), list, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => (draft[key].push(cols.reduce((o, [, k, opt]) => ((o[k] = opt?.num ? 0 : ""), o), {})), draw(), changed()) }, icon("up", 14), h("span", { text: "加一行" })));
  };
  const L = {
    eyebrow: () => input("左上角的小标签", "eyebrow"),
    title: () => input("标题", "title", { multi: true }),
    lines: () => input("大字（每行一句）", "lines", { multi: true, max: 200 }),
    body: () => input("说明文字", "body", { multi: true }),
    aside: () => input("补充一句（斜体）", "aside", { multi: true }),
    to: () => input("寄给", "to"),
    from: () => input("来自", "from"),
    number: () => input("主数字", "number", { num: true }),
    unit: () => input("单位", "unit"),
    chip: () => input("照片上的小标签", "chip"),
    note: () => input("高亮那一项的说明", "note"),
    sourceLabel: () => input("数据出处（会印在卡片底部）", "sourceLabel"),
    items: () => rowsEditor("榜单条目", "items", [["名称", "label"], ["副标题", "sub"], ["数值", "value", { num: true }]]),
    blocks: () => rowsEditor("分栏内容", "blocks", [["小标签", "k"], ["标题", "title", { multi: true }], ["说明", "body", { multi: true }]]),
    tiles: () => rowsEditor("图鉴方块", "tiles", [["标签", "k"], ["内容", "v"]]),
    stats: () => rowsEditor("数据块", "stats", [["数值", "v"], ["单位", "u"], ["说明", "k"]]),
    keywords: () => {
      const el = h("input", { class: "in", oninput: (e) => ((draft.keywords = e.target.value.split(/[，,、\s]+/).filter(Boolean)), changed()) });
      el.value = (draft.keywords || []).join("，");
      return h("label", { class: "field" }, h("span", { class: "field-label", text: "关键词（用逗号分隔）" }), el);
    },
    months: () => {
      const grid = h("div", { class: "months-edit" });
      const draw = () => grid.replaceChildren(...(draft.months || []).map((m) => h("label", { class: "mo" }, h("span", { text: `${m.m} 月` }), h("input", { class: "in", type: "number", value: m.value, oninput: (e) => ((m.value = Number(e.target.value) || 0), changed()) }))));
      draw();
      return h("div", { class: "field" }, h("span", { class: "field-label", text: "每个月的数值（条形高度按真实比例画）" }), grid);
    },
  };
  const palette = h(
    "div",
    { class: "palette-edit" },
    ["paper", "ink", "accent"].map((k) => {
      const c = h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(draft.palette?.[k] || "") ? draft.palette[k] : "#000000", oninput: (e) => ((draft.palette = { ...draft.palette, [k]: e.target.value }), changed()) });
      return h("label", { class: "swatch" }, c, h("span", { text: { paper: "底色", ink: "文字", accent: "强调色" }[k] }));
    }),
    h("label", { class: "swatch" }, h("select", { class: "in", onchange: (e) => ((draft.layout = e.target.value), drawFields(), changed()) }, // 签卡的内容不来自字段，别的卡不往它那边换；它自己也不往别的版式换
LAYOUTS.filter((l) => l !== "fortune" || draft.layout === "fortune").map((l) => h("option", { value: l, selected: l === draft.layout ? "" : null, text: LAYOUT_LABEL[l] || l }))), h("span", { text: "版式" })),
  );
  function drawFields() {
    fields.replaceChildren(palette, ...(FIELDS[draft.layout] || []).map((k) => L[k]?.()).filter(Boolean));
  }
  drawFields();
  let s;
  s = sheet({
    title: "编辑这张贺卡",
    subtitle: "数字请照着原始截图改，贺卡上出现的每个数都应该有出处。",
    className: "sheet-editor",
    body: h("div", { class: "editor" }, preview, fields),
    actions: [button("取消", { onClick: () => s.close() }), button("保存", { variant: "primary", icon: "check", onClick: () => {
      Object.keys(card).forEach((k) => delete card[k]);
      Object.assign(card, draft);
      s.close();
      onSaved?.();
      toast("已保存");
    } })],
    onClose: () => {
      clearTimeout(t);
      frame?.destroy();
    },
  });
  requestAnimationFrame(() => rerender());
}
