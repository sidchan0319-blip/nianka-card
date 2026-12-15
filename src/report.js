// 结果页：全屏翻卡（沉浸浏览）与整理台（编辑、排序、隐藏、导出）
import { state, setState, visibleCards, yearOf } from "./store.js";
import { go, actions } from "./router.js";
import { h, fmt, deepClone, prefersReducedMotion } from "./util.js";
import { button, icon, toast, sheet, cardFrame, lightbox, maskStyle } from "./ui.js";
import { EXPORT_PX, FIELDS, LAYOUTS, LAYOUT_LABEL, LOCAL_LAYOUTS, setYear } from "./cards.js";
import { RULE_TEXT, KEYS, gallery } from "./keycap.js";
import { ART } from "./jmti.js";
import { obtainedCodes } from "./profile.js";
import { applyLocal, openAnswerSheet } from "./flow.js";
import { design, credit } from "./api.js";
import { openExport, cardBlob, shareBlob, shareCard, fileStem, saveImage } from "./export.js";
import { mountMotion } from "./motion.js";
import { mountInteractions } from "./interaction.js";
import { reroll } from "./fortune.js";
import { mountShell, playIntro, lowPerf } from "./shell.js";
import { mountTurn } from "./turn.js";

const images = () => state.images.map((i) => i.dataUrl);
const pad2 = (n) => String(n).padStart(2, "0");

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
  const reanswer = (qid) => openAnswerSheet({ onDone: () => go("viewer", { index: cardIdx() }), focus: qid });
  const hud = h(
    "div",
    { class: "hud" },
    h(
      "div",
      { class: "hud-top" },
      h(
        "div",
        { class: "hud-left" },
        h("button", { class: "hud-btn", type: "button", onclick: leave, title: "回首页，这次的进度会留着" }, icon("home", 16), h("span", { text: "回首页" })),
        h("button", { class: "hud-btn", type: "button", onclick: () => go("questions"), title: "回到问答，改了答案在这里重算" }, icon("back", 16), h("span", { text: "上一步" })),
        h("button", { class: "hud-btn", type: "button", onclick: () => go("grid"), title: "整理台" }, h("i", { class: "grid-glyph" }, h("i"), h("i"), h("i"), h("i")), h("span", { text: "整理台" })),
      ),
      h("div", { class: "hud-mid" }, h("span", { class: "hud-count" }, num, h("em", { text: ` / ${pad2(cards.length)}` })), h("div", { class: "hud-track" }, bar)),
      h(
        "div",
        { class: "hud-right" },
        state.questions?.length ? h("button", { class: "hud-btn", type: "button", onclick: reanswer, title: "改一改我的回答" }, icon("edit", 16), h("span", { text: "改答" })) : null,
        h("button", { class: "hud-btn", type: "button", onclick: () => openExport({ cards, startIndex: cardIdx() }), title: "导出" }, icon("download", 18), h("span", { text: "导出" })),
      ),
    ),
    hint,
  );
  // 往前 / 往后数几章：从正要去的那一章数，连点几下就走几章
  const goChapter = (d) => turn.chapter(Math.max(0, Math.min(chapters.length - 1, chapterOf(Math.min(pages.length - 1, turn.heading())) + d)));
  const prevB = h("button", { class: "nav-btn prev", type: "button", "aria-label": "上一章", onclick: () => goChapter(-1) }, icon("back", 22));
  const nextB = h("button", { class: "nav-btn next", type: "button", "aria-label": "下一章", onclick: () => goChapter(1) }, icon("chev", 22));
  const el = h("div", { class: "viewer" }, deck, hud, prevB, nextB);
  const shell = mountShell({ el, chapters, onJump: (ci) => turn.chapter(ci) }); // 点纸扇上的某一章：直接去那一章
  shell.live(true);
  document.body.classList.add("is-locked");

  let ix = null; // 翻卡里的互动，挂上之后离开时统一解绑
  let tap = null; // 翻页引擎认出「点了一下」时，交给互动去盖章
  const layout = () => {
    pages.forEach((p) => p.fr.fit());
    motion?.place(); // 装饰要避开文字，得等卡片量完尺寸再摆
    turn.relayout();
  };
  let lastIdx = -1, lastAtEnd = false, lastCh = -1, lastMoving = false;
  // 现在第几张（收尾页算最后一张内容卡）
  const cardIdx = () => Math.min(pages.length - 1, Math.max(0, turn.current()));
  // 翻页引擎每帧报进度：进度条跟着走，页码、换章按钮、标题只在换页时改
  const onIndex = (p) => {
    const idx = Math.round(p), atEnd = idx >= pages.length, ch = chapterOf(cardIdx());
    bar.style.width = `${(p / pages.length) * 100}%`;
    // 动起来 / 停下来各说一声：视差在翻页途中收起，停稳再跟上
    const mv = Math.abs(p - idx) > 0.002;
    if (mv !== lastMoving) {
      lastMoving = mv;
      ix?.refresh?.();
    }
    if (idx === lastIdx && atEnd === lastAtEnd && ch === lastCh) return;
    lastAtEnd = atEnd;
    lastIdx = idx;
    lastCh = ch;
    num.textContent = pad2(Math.min(idx + 1, pages.length));
    hint.classList.toggle("hide", idx > 0);
    prevB.disabled = ch <= 0;
    nextB.disabled = ch >= chapters.length - 1;
    document.title = `${Math.min(idx + 1, pages.length)}/${cards.length} · 给自己的年度贺卡`;
    ix?.refresh?.();
  };
  // 翻页只有一个进度（现在是第几张，可以是小数）：跟手、松手、按钮、键盘、纸扇都从它出
  const turn = mountTurn({ deck, pages, end: deck.lastElementChild, specs: cards, chapters, chapterOf, shell, onIndex, still, onTap: (p, e) => tap?.(p, e), start: Number(opts.index) || 0 });

  const onKey = (e) => {
    if (e.key === "Escape") return leave();
    if (e.key === "ArrowLeft") return goChapter(-1);
    if (e.key === "ArrowRight") return goChapter(1);
    const map = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
    if (e.key === " ") return turn.step(e.shiftKey ? -1 : 1);
    if (map[e.key]) {
      e.preventDefault();
      turn.step(map[e.key]);
    }
  };
  // 出处：一条亮点出自哪张图（敏感区域盖着）
  const showSources = (ids = []) => {
    const rows = ids.map((id) => state.analysis?.highlights?.find((x) => x?.id === id)).filter(Boolean);
    const imgs = [...new Set(rows.flatMap((hl) => hl.sourceImages || []).map(Number))].map((i) => state.images[i]).filter(Boolean);
    const thumb = (im) => h("button", { class: "source-img", type: "button", onclick: () => lightbox(im, { caption: im.name }) }, h("img", { src: im.dataUrl, alt: im.name }), (im.mask || []).map((r) => h("i", { class: "thumb-mask", style: maskStyle(r) })));
    const facts = rows.flatMap((hl) => [h("dt", { text: hl.title }), h("dd", { text: `${hl.rawData || "（没有记录）"}${hl.keyInfo ? ` · ${hl.keyInfo}` : ""}` })]);
    let sh;
    sh = sheet({
      title: "这条记录从哪来",
      subtitle: "每一项数据都应该能回到原图。",
      className: "sheet-source",
      body: h("div", { class: "source-body" }, h("div", { class: "source-grid" }, ...imgs.map(thumb)), h("dl", { class: "source-facts" }, ...facts)),
      actions: [button("知道了", { variant: "primary", onClick: () => sh.close() })],
    });
  };
  // 人格图鉴：16 款按原顺序分四档，本人拿到过的标出来；点一款看它的故事
  const gallerySheet = (current) => {
    const mine = obtainedCodes(current);
    const body = h("div", { class: "gal" });
    for (const tier of gallery(mine)) {
      if (!tier.items.length) continue;
      body.append(
        h("h4", { class: `gal-tier t-${tier.tier}` }, tier.name),
        h(
          "ul", { class: "gal-grid" },
          ...tier.items.map((it) => {
            const open = () => {
              const story = li.querySelector(".gal-story");
              const was = !story.hidden;
              body.querySelectorAll(".gal-story").forEach((x) => (x.hidden = true));
              story.hidden = was;
            };
            const li = h(
              "li", { class: `gal-item${it.mine ? " is-mine" : ""}`, "data-code": it.code },
              h("button", { type: "button", class: "gal-card", "data-dent": "", onclick: open, "aria-expanded": "false" },
                h("span", { class: "gal-art" }, ...it.keys.map((k) => h("img", { src: `assets/jmti/${ART[k]}.webp`, alt: "", loading: "lazy", decoding: "async", draggable: "false" }))),
                h("span", { class: "gal-key", text: it.keyName }),
                h("b", { text: it.name }),
                h("span", { class: "gal-blurb", text: it.blurb }),
                it.mine ? h("i", { class: "gal-mine", text: "已获得" }) : null),
              h("div", { class: "gal-story", hidden: "" }, h("p", { text: it.story }), it.trait ? h("p", { class: "fine", text: `性格一句话：${it.trait}` }) : null),
            );
            return li;
          }),
        ),
      );
    }
    body.append(h("p", { class: "fine", text: "共 16 款：8 款基础、4 款组合键、2 款稀有、2 款隐藏。只有做出结果才算获得，光看不算。人格故事是提前写好的，只有你的回答和记录会影响结果。仅供娱乐。" }));
    let gs;
    gs = sheet({ title: "JMTI 人格图鉴", subtitle: `已获得 ${mine.size} / 16`, className: "sheet-gallery", body, actions: [button("知道了", { onClick: () => gs.close() })] });
  };
  // 为什么是这颗键：趣味短评和事实分开写；依据能回看出处、回看这题；最下面是计分
  const onWhy = () => {
    const spec = cards.find((c) => c.layout === "persona");
    const p = spec?.persona;
    if (!p) return;
    const idx = cards.indexOf(spec);
    const SRC = { answer: "你的回答", next: "跨年补问", record: "记录里的行为", taste: "口味归纳" };
    const rows = (p.tally || []).slice().sort((x, y) => Number(y.in) - Number(x.in) || y.n - x.n);
    const body = h(
      "div", { class: "why" },
      h("div", { class: "why-head" }, h("span", { class: "why-key", text: p.keyName }), h("b", { class: "why-name", text: p.title }), h("p", { class: "why-blurb", text: p.blurb }),
        h("p", { class: "fine", text: `${p.tierName}${p.tentative ? " · 依据还少，暂定" : ""}。上面这句是图鉴里的话，算趣味短评${p.trait ? `；图鉴对这款的性格描述是「${p.trait}」` : ""}。` })),
      h("div", { class: "why-sec" }, h("b", { text: "依据" }),
        ...(p.evidence || []).map((ev) =>
          h(
            "div", { class: "why-ev" },
            ev.type === "answer" ? h("span", { text: ev.text }) : h("span", null, h("b", { text: ev.text }), ev.why ? h("em", { text: ev.why.replace(/^「.*?」：/, "") }) : null),
            ev.type === "answer" ? h("button", { class: "link-btn", type: "button", onclick: () => { ws.close(); reanswer(); } }, "回看这题") : (ev.ids || []).length ? h("button", { class: "link-btn", type: "button", onclick: () => showSources(ev.ids) }, "回看出处") : null,
          )),
        !(p.evidence || []).length ? h("p", { class: "fine", text: "这次只有图鉴里的短评，没有能单独列出的依据。" }) : null),
      h("div", { class: "why-sec" }, h("b", { text: "怎么算的" }), h("p", { class: "fine", text: RULE_TEXT }),
        h("ul", { class: "why-votes" }, ...rows.map((r) => h("li", { class: r.in ? "in" : "" }, h("i", { class: "why-dot" }), h("b", { text: r.key }), h("span", { text: KEYS[r.key] || "" }), h("em", { text: `${r.n} 票 · ${r.src.map((x) => SRC[x]).join("、")}` }))),
          h("li", { class: "why-sum" }, h("span", { text: `取前三格：${p.top.join("、")}` })))),
    );
    let ws;
    ws = sheet({ title: "为什么是这颗键？", className: "sheet-why", body, actions: [button("查看图鉴", { onClick: () => gallerySheet(p.code) }), button("重播揭晓", { onClick: () => { ws.close(); turn.replay(idx); } }), button("改答", { variant: "primary", onClick: () => { ws.close(); reanswer(); } })] });
  };
  // 保存人格卡：1080×1440，依据自选（默认不带）。卡上只有年份、角色、称号、短评和键名
  const savePersona = () => {
    const spec = cards.find((c) => c.layout === "persona");
    if (!spec) return;
    const at = cards.indexOf(spec);
    const withEv = h("input", { type: "checkbox", checked: Boolean(state.psEvidence), onchange: (e) => (state.psEvidence = e.target.checked) });
    let ss;
    ss = sheet({
      title: "保存人格卡",
      subtitle: "1080×1440 的 PNG。卡上是年份、角色、称号、短评和键名；不带原图、作息和轨迹。",
      body: h("label", { class: "toggle" }, withEv, h("i"), h("span", { text: "带上两条依据（只有文字）" })),
      actions: [button("先不存", { onClick: () => ss.close() }), button("保存", { variant: "primary", icon: "download", onClick: () => { ss.close(); shareCard(spec, { page: at + 1, total: cards.length, filename: `${yearOf()}年度人格.png`, evidence: Boolean(state.psEvidence) }).catch((e) => (console.error(e), toast("人格卡没有生成成功，再试一次", { type: "error", ms: 6000 }))); } })],
    });
  };
  // 关联卡：同月的两条记录有没有关系，要本人说了算
  const onLink = (e) => {
    const spec = cards.find((c) => c.layout === "link");
    if (!spec) return;
    const d = e.detail || {};
    if (d.id && !d.yes && !d.no && !d.edit) return showSources([d.id]);
    if (d.no) {
      state.linkNotes = { ...state.linkNotes, [spec.linkId]: { yes: false, text: "" } };
      applyLocal();
      return go("viewer", { index: cardIdx() });
    }
    if (d.yes || d.edit) {
      const input = h("input", { class: "in", maxlength: "60", placeholder: "比如：那阵子在赶一个项目，跑步就少了", value: state.linkNotes?.[spec.linkId]?.note || "" });
      let ls;
      ls = sheet({
        title: "这两件事有关系吗？",
        subtitle: "写一句你自己的说法，会以「本人补充」出现在这张卡上。不写也行。",
        body: h("label", { class: "field" }, h("span", { class: "field-label", text: "你的说法" }), input),
        actions: [button("取消", { onClick: () => ls.close() }), button("只是碰巧", { onClick: () => { state.linkNotes = { ...state.linkNotes, [spec.linkId]: { yes: false, text: "" } }; ls.close(); applyLocal(); go("viewer", { index: cardIdx() }); } }), button("有关系，记下", { variant: "primary", onClick: () => { state.linkNotes = { ...state.linkNotes, [spec.linkId]: { yes: true, text: input.value.trim() } }; ls.close(); applyLocal(); go("viewer", { index: cardIdx() }); } })],
      });
      setTimeout(() => input.focus(), 480);
    }
  };
  deck.addEventListener("persona:why", onWhy);
  deck.addEventListener("persona:save", savePersona);
  deck.addEventListener("link:action", onLink);
  const onResize = () => layout();
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", onKey);
  document.getElementById("topbar").replaceChildren();

  // opts.index 等于张数时是收尾页，翻页引擎一挂上就停在那里
  const ready = () => {
    deck.focus({ preventScroll: true });
    turn.begin();
    if (!reduce) {
      ix = mountInteractions({ deck, pages, current: cardIdx, moving: () => Math.abs(turn.pos() - Math.round(turn.pos())) > 0.002 });
      tap = ix.tap;
      hintOnce();
    }
  };
  const play = !still && !state.entered; // 入场只在这一套第一次打开时演
  state.entered = true;
  requestAnimationFrame(() => {
    pages.forEach((p) => p.fr.fit());
    motion?.place();
    turn.relayout();
    // 缩放框的观察器会在这一帧末尾再量一次宽度、重写一次缩放；下一帧把各页的位置重量一遍，连接物的起点和终点才是准的
    requestAnimationFrame(() => turn.relayout());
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
      if (gone || cardIdx() > 0) return;
      const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
      const word = { draw: "抽一张", scratch: "刮一刮", shake: "摇一摇", fling: "左右甩动换章", parallax: fine ? "移动指针有视差" : "转动手机有视差", magnet: "小装饰会跟着躲", dent: "按下去有压痕", stamp: "点空白处盖章" };
      toast([f.ritual, ...(f.interactions || [])].map((k) => word[k]).filter(Boolean).join(" · "), { ms: 4800 });
    }, play ? 3200 : 1500);
  };
  actions.savePersona = savePersona; // 收尾页和整理台上的人格卡按钮也用这个带选项的面板
  return {
    el,
    cleanup: () => {
      delete actions.savePersona;
      gone = true;
      clearTimeout(hintT);
      tap = null;
      ix?.();
      turn.destroy();
      shell.destroy();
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
          ? button("分享年度人格卡 1080×1440", { variant: "primary", size: "lg", icon: "share", onClick: () => actions.savePersona?.() })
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
          if (c.layout === "persona") return actions.savePersona?.();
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
LAYOUTS.filter((l) => (LOCAL_LAYOUTS.includes(l) ? l === draft.layout : !LOCAL_LAYOUTS.includes(l))).map((l) => h("option", { value: l, selected: l === draft.layout ? "" : null, text: LAYOUT_LABEL[l] || l }))), h("span", { text: "版式" })),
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
