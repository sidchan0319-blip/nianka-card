// 年报的外壳：深蓝星图、挂在画面上方同一轴心的纸扇（一章一页）、入场（书桌左上角的纸叠一张张飞向镜头，底下换成星图）、换章转扇。
// 只用 CSS 透视、分层纸片和 WAAPI，纸片数量固定。系统开了「减弱动态效果」或机器吃力时，不演，直接呈现清晰的终态。
import { h, prefersReducedMotion } from "./util.js";
import { seeded } from "./motion.js";
import { state } from "./store.js";

const GOLD = "#D9A441";
const STEP = 9; // 纸扇每转一格的角度
const pad2 = (n) => String(n).padStart(2, "0");

// 机器吃不吃力：核心少、内存小，或者系统自己说动画偏慢
export const lowPerf = () =>
  typeof navigator !== "undefined" &&
  ((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (typeof matchMedia === "function" && matchMedia("(update: slow)").matches));
const still = () => prefersReducedMotion() || lowPerf();

// 星图：细金圆轨、刻度、按种子撒的星。两张一模一样，一张预先虚化，换章时只是两张之间换透明度
function starChart(seed, id) {
  const r = seeded((seed ^ 0x5eed) >>> 0);
  const cx = 800, cy = 400;
  const stars = Array.from({ length: 170 }, () => h("svg:circle", { cx: (r() * 1600).toFixed(1), cy: (r() * 1000).toFixed(1), r: (0.5 + r() * 1.6).toFixed(2), fill: "#F3EEE4", opacity: (0.2 + r() * 0.65).toFixed(2) }));
  const orbits = [170, 330, 500, 680, 880].map((rad, i) => h("svg:circle", { cx, cy, r: rad, fill: "none", stroke: GOLD, "stroke-width": i === 2 ? 1.1 : 0.6, opacity: i === 2 ? 0.5 : 0.26 }));
  const ticks = Array.from({ length: 72 }, (_, k) => {
    const a = (k / 72) * Math.PI * 2, big = k % 6 === 0, r0 = 500, r1 = 500 + (big ? 16 : 8);
    return h("svg:line", { x1: (cx + Math.cos(a) * r0).toFixed(1), y1: (cy + Math.sin(a) * r0).toFixed(1), x2: (cx + Math.cos(a) * r1).toFixed(1), y2: (cy + Math.sin(a) * r1).toFixed(1), stroke: GOLD, "stroke-width": big ? 1.2 : 0.7, opacity: big ? 0.6 : 0.34 });
  });
  const rays = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2 + 0.13;
    return h("svg:line", { x1: cx, y1: cy, x2: (cx + Math.cos(a) * 160).toFixed(1), y2: (cy + Math.sin(a) * 160).toFixed(1), stroke: GOLD, "stroke-width": 0.5, opacity: 0.22 });
  });
  return h(
    "svg:svg",
    { viewBox: "0 0 1600 1000", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" },
    h("svg:defs", null, h("svg:radialGradient", { id: `sh-sky-${id}`, cx: "50%", cy: "40%", r: "72%" }, h("svg:stop", { offset: "0", "stop-color": "#172B5E" }), h("svg:stop", { offset: "1", "stop-color": "#070D1F" }))),
    h("svg:rect", { width: 1600, height: 1000, fill: `url(#sh-sky-${id})` }),
    orbits,
    ticks,
    rays,
    stars,
  );
}

// 纸扇：chapters 是 [{ name, first }]，一章一页。第 i 章在前面时，整把扇子转过去，让那一页落到轴心正下方
export function mountShell({ el, chapters, onJump }) {
  const seed = Number(state.seed) || 1;
  const n = Math.max(1, chapters.length);
  const step = typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches ? 7 : STEP; // 手机屏窄，扇子张得小一点
  const angle = (i) => (i - (n - 1) / 2) * step;
  const soft = h("div", { class: "sh-bg soft" }, starChart(seed, "b"));
  const sharp = h("div", { class: "sh-bg sharp" }, starChart(seed, "a"));
  const sheets = chapters.map((ch, i) =>
    h(
      "button",
      { type: "button", class: "sh-sheet", style: { "--a": `${angle(i)}deg`, zIndex: String(i + 1) }, "data-ch": String(i), "aria-label": `翻到「${ch.name}」`, tabindex: "-1", onclick: () => onJump(i) },
      h("i", { class: "sh-tab", text: pad2(i + 1) }),
      h("span", { class: "sh-name", text: ch.name || "" }),
    ),
  );
  const rot = h("div", { class: "sh-fan-rot" }, ...sheets);
  const fan = h("div", { class: "sh-fan", role: "navigation", "aria-label": "章节" }, rot);
  el.classList.add("sh");
  el.prepend(soft, sharp);
  el.append(fan);
  const api = {
    angle,
    sheets,
    fan,
    // 第 i 章在前面
    set(i) {
      api.mark(i);
      api.rotate(-angle(i));
    },
    // 哪一章的纸在前面
    mark(i) {
      sheets.forEach((s, k) => {
        s.classList.toggle("is-front", k === i);
        s.style.zIndex = k === i ? "99" : String(k + 1);
      });
    },
    // 整把扇子转到这个角度。翻页引擎一帧一帧地叫它，这时不走路上的过渡，转到哪就是哪
    rotate(deg) {
      rot.style.transform = `rotate(${deg}deg)`;
    },
    // 纸扇恢复清晰（换章的整段路上都清晰），停下之后星图虚化层再回来
    focus(on) {
      el.classList.toggle("sh-focus", Boolean(on));
    },
    blur(on) {
      el.classList.toggle("sh-blur", on);
    },
    // 翻页引擎接管纸扇：它每帧给角度，过渡关掉
    live(on) {
      fan.classList.toggle("is-live", Boolean(on));
    },
    destroy() {
      soft.remove();
      sharp.remove();
      fan.remove();
      el.classList.remove("sh", "sh-focus", "sh-blur", "is-intro");
    },
  };
  return api;
}

// 入场：菜单退场、桌面压暗，左上角的纸叠逐张松开，近大远小，沿不同弧线掠过镜头；
// 最近的一张盖住画面时，底下换成星图，纸页围着上方同一个轴心扇形排开，淡粉的索引页转到前面。全程约 1.5 秒，可跳过。
export function playIntro({ el, shell, onDone }) {
  let overlay = null;
  const finish = () => {
    overlay?.remove();
    el.classList.remove("is-intro");
    onDone?.();
  };
  if (still()) return finish();
  const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight;
  overlay = h("div", { class: "sh-intro", "aria-hidden": "true" }, h("div", { class: "sh-desk" }));
  const skip = h("button", { type: "button", class: "sh-skip", text: "跳过" });
  overlay.append(skip);
  el.append(overlay);
  el.classList.add("is-intro");
  shell.blur(false);
  const anims = [], timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
    removeEventListener("keydown", end);
    overlay.removeEventListener("pointerdown", end);
    finish();
  };
  skip.addEventListener("click", end);
  overlay.addEventListener("pointerdown", end);
  addEventListener("keydown", end);

  const N = 6, T = 730; // T：最近的一张盖住画面的时刻
  const sx = Math.max(18, W * 0.06), sy = Math.max(14, H * 0.1);
  const flights = Array.from({ length: N }, (_, i) => {
    // 还没轮到它飞之前，先歪歪扭扭地叠在左上角
    const f = h("i", { class: "sh-fly", style: { zIndex: String(i + 1), "--tilt": `${[-2.4, 1.6, -1, 2.6, -0.6, 1.2][i]}deg`, "--dx": `${[0, 2, -1, 1, 0, -2][i]}px`, "--dy": `${[0, 1, 2, 3, 4, 5][i]}px` } });
    overlay.append(f);
    return f;
  });
  flights.forEach((f, i) => {
    const k = i - (N - 1) / 2;
    const s = 12 + i * 2.6; // 近大远小：越靠后越大
    const a = f.animate(
      [
        { transform: `translate(0px, 0px) rotate(${(k * -2.4).toFixed(1)}deg) scale(1)`, opacity: 1, offset: 0 },
        { transform: `translate(${((W * 0.52 - sx) * 0.42 + k * 46).toFixed(1)}px, ${((H * 0.56 - sy) * 0.4 + k * 10).toFixed(1)}px) rotate(${(k * 8).toFixed(1)}deg) scale(${(1 + (s - 1) * 0.42).toFixed(2)})`, opacity: 1, offset: 0.5 },
        { transform: `translate(${(W * 0.52 - sx + k * 70).toFixed(1)}px, ${(H * 0.56 - sy + k * 22).toFixed(1)}px) rotate(${(k * 21).toFixed(1)}deg) scale(${s})`, opacity: 1, offset: 0.74 },
        { transform: `translate(${(W * 0.52 - sx + k * 110).toFixed(1)}px, ${(H * 0.6 - sy + k * 36).toFixed(1)}px) rotate(${(k * 30).toFixed(1)}deg) scale(${(s * 1.18).toFixed(2)})`, opacity: 0, offset: 1 },
      ],
      { duration: 640, delay: i * 72, easing: "cubic-bezier(.32,.62,.3,1)", fill: "forwards" },
    );
    anims.push(a);
  });
  // 最近的一张盖住画面：底下换成星图（不是淡入，是盖住的那一瞬换掉）
  later(() => overlay.classList.add("is-chart"), T);
  // 纸页围着上方同一轴心扇形排开，淡粉索引页转到前面
  later(() => {
    shell.sheets.forEach((s, i) => {
      anims.push(
        s.animate(
          [
            { transform: `rotate(${shell.angle(i)}deg) translateY(-34px) scale(.62)`, opacity: 0, offset: 0 },
            { transform: `rotate(${shell.angle(i)}deg) translateY(0px) scale(1)`, opacity: i === 0 ? 1 : 0.92, offset: 1 },
          ],
          { duration: 480, delay: i * 42, easing: "cubic-bezier(.2,.9,.28,1.12)", fill: "both" },
        ),
      );
    });
    const front = shell.sheets[0];
    anims.push(front.animate([{ transform: "rotate(0deg) rotateY(-78deg)" }, { transform: "rotate(0deg) rotateY(0deg)" }], { duration: 340, delay: 300, easing: "cubic-bezier(.2,.9,.28,1.1)", fill: "both" }));
  }, T + 60);
  later(() => shell.blur(true), T + 430);
  later(end, T + 770);
  return end;
}
