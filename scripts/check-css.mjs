// 检查两份样式表里的类名是否撞车。
// 贺卡样式（cards.css）是独立的一套设计系统，站点外壳（styles.css）如果用到同名类，会把贺卡的排版一起改掉。
// 用法：node scripts/check-css.mjs   —— 有冲突时退出码为 1，并把冲突的类名和出处打印出来。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");

function classes(file) {
  const css = fs.readFileSync(path.join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const found = new Map();
  for (const chunk of css.split("}")) {
    // 一段规则 = 选择器 + { 声明 }。选择器前面可能还挂着 @media 之类的条件，只取最后一个 { 之后的部分。
    const head = chunk.slice(0, chunk.lastIndexOf("{"));
    const sel = head.slice(head.lastIndexOf("{") + 1);
    if (!sel.trim()) continue;
    for (const m of sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      // 数值如 .5 不是类名
      if (/^[\d.]/.test(m[1])) continue;
      if (!found.has(m[1])) found.set(m[1], 0);
      found.set(m[1], found.get(m[1]) + 1);
    }
  }
  return found;
}

const card = classes("cards.css");
const shell = classes("styles.css");
// 贺卡自己独占、外壳有意借用的名字
// cards.css 用 .deck .card 作为「翻卡模式」的动效钩子，外壳的翻卡容器与贺卡本体就是这两个类，属于有意共用
const allowed = new Set(["card", "deck"]);
const clash = [...card.keys()].filter((c) => shell.has(c) && !allowed.has(c));

if (clash.length) {
  console.error(`类名冲突（cards.css 与 styles.css 同时定义了）：${clash.map((c) => `.${c}`).join("  ")}`);
  process.exit(1);
}
console.log(`类名检查通过：cards.css ${card.size} 个类，styles.css ${shell.size} 个类，没有重叠。`);
