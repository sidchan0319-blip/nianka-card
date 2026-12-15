// 生成示例用的 6 张「App 年度报告」截图（全部为虚构人物与虚构数据，不含任何真实 App 的界面）。
// 运行：PW=/path/to/playwright/index.mjs node scripts/make-sample.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "assets", "sample");
const { chromium } = await import(process.env.PW || "playwright");

const base = `
*{box-sizing:border-box;margin:0;padding:0}
body{width:390px;height:844px;font-family:-apple-system,"PingFang SC","Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased}
.page{width:390px;height:844px;position:relative;overflow:hidden;padding:64px 26px 40px;display:flex;flex-direction:column}
.brand{font-size:12px;letter-spacing:.14em;opacity:.6}
.h{font-size:30px;font-weight:700;line-height:1.25;margin-top:14px}
.num{font-family:Anton,Impact,sans-serif;line-height:.9;letter-spacing:-.01em}
.unit{font-size:18px;font-weight:600;margin-left:6px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:28px}
.tile{border-radius:18px;padding:18px 16px;background:rgba(255,255,255,.06)}
.tile b{display:block;font-size:30px;font-weight:700;font-style:normal}
.tile span{display:block;font-size:12px;opacity:.6;margin-top:6px}
.row{display:flex;align-items:center;gap:14px;padding:13px 0}
.row+.row{border-top:1px solid rgba(127,127,127,.18)}
.rank{font-family:Anton,Impact,sans-serif;width:26px;font-size:20px}
.cover{width:44px;height:44px;border-radius:10px;flex:none}
.meta{flex:1;min-width:0}.meta b{display:block;font-size:16px}.meta span{display:block;font-size:12px;opacity:.55;margin-top:3px}
.cnt{font-size:13px;font-variant-numeric:tabular-nums;opacity:.8}
.bars{display:flex;align-items:flex-end;gap:7px;height:210px;margin-top:34px}
.bar{flex:1;border-radius:6px 6px 3px 3px;background:rgba(255,255,255,.14);position:relative}
.bar.hot{background:var(--hot)}
.bar i{position:absolute;left:50%;top:-22px;transform:translateX(-50%);font-style:normal;font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums}
.months{display:flex;gap:7px;margin-top:10px}.months span{flex:1;text-align:center;font-size:10px;opacity:.5}
.foot{margin-top:auto;font-size:12px;line-height:1.6;opacity:.5}
`;

const pages = {
  "s-music-1": { bg: "#1B1311", fg: "#F6EEE6", hot: "#E0452F", css: "", html: `
    <div class="page" style="background:#1B1311;color:#F6EEE6">
      <div class="brand">声浪音乐 · 2026 年度听歌报告</div>
      <div class="h">这一年，你戴着耳机</div>
      <div class="num" style="font-size:132px;margin-top:18px">9,842<span class="unit">分钟</span></div>
      <div class="tiles">
        <div class="tile"><b>1,026</b><span>首听过的歌</span></div>
        <div class="tile"><b>312</b><span>天听过歌的日子</span></div>
      </div>
      <div class="tile" style="margin-top:12px;display:flex;align-items:center;gap:14px">
        <div class="cover" style="background:linear-gradient(135deg,#E0452F,#7A1B10)"></div>
        <div class="meta"><b>万能青年旅店</b><span>年度歌手 · 1,218 分钟</span></div>
      </div>
      <div class="foot">统计周期：2026.01.01 – 2026.12.15（11 月中旬前的播放记录已全部计入）</div>
    </div>` },
  "s-music-2": { bg: "#1B1311", fg: "#F6EEE6", hot: "#E0452F", html: `
    <div class="page" style="background:#1B1311;color:#F6EEE6">
      <div class="brand">声浪音乐 · 年度听歌报告</div>
      <div class="h">1,026 首歌里，<br>你反复回到这几首</div>
      <div style="margin-top:26px">
        ${[["秦皇岛","万能青年旅店",183,"#E0452F","#3A0E08"],["New Boy","朴树",141,"#2E8B6E","#0E2A22"],["山海","草东没有派对",122,"#2F3A52","#0D1119"],["Running Up That Hill","Kate Bush",98,"#C9A24B","#3A2E0E"],["夜空中最亮的星","逃跑计划",87,"#6B5BD2","#1A153A"]]
          .map(([t,a,n,c1,c2],i)=>`<div class="row"><div class="rank">${i+1}</div><div class="cover" style="background:linear-gradient(135deg,${c1},${c2})"></div><div class="meta"><b>《${t}》</b><span>${a}</span></div><div class="cnt">${n} 次</div></div>`).join("")}
      </div>
      <div class="foot">播放次数按单曲统计，不含每日推荐中跳过的片段</div>
    </div>` },
  "s-music-3": { bg: "#1B1311", fg: "#F6EEE6", hot: "#E0452F", html: `
    <div class="page" style="background:#1B1311;color:#F6EEE6;--hot:#E0452F">
      <div class="brand">声浪音乐 · 2026 年度听歌报告</div>
      <div class="h">你的 2026，<br>每个月都有背景音</div>
      <div class="bars">${[520,610,580,702,660,735,690,808,742,905,1420,1470].map((v,i)=>`<div class="bar ${i===10?'hot':''}" style="height:${Math.round(v/1470*170)}px">${i===10?'<i>1,420</i>':''}</div>`).join("")}</div>
      <div class="months">${[...Array(12)].map((_,i)=>`<span>${i+1}</span>`).join("")}</div>
      <div class="foot">11 月是你听得最多的一个月。12 月数据截至 12 月 15 日。</div>
    </div>` },
  "s-travel": { bg: "#F4F0E6", fg: "#16233A", hot: "#E2582B", html: `
    <div class="page" style="background:#F4F0E6;color:#16233A">
      <div class="brand">足迹地图 · 2026 年度出行报告</div>
      <div class="h">这一年，你去了</div>
      <div class="num" style="font-size:132px;margin-top:18px">4<span class="unit">座城市</span></div>
      <div class="tiles">
        <div class="tile" style="background:#fff"><b>3</b><span>趟航班</span></div>
        <div class="tile" style="background:#fff"><b>2,412</b><span>公里自驾</span></div>
      </div>
      <div style="margin-top:22px">
        ${[["04.18","大理","住了 4 天"],["08.09","西宁","租车 6 天"],["10.17","青岛","周末往返"],["12.19","东京","第一次出国"]]
          .map(([d,c,n])=>`<div class="row" style="border-color:rgba(22,35,58,.12)"><div class="rank" style="font-family:'IBM Plex Mono',monospace;font-size:13px;font-weight:500">${d}</div><div class="meta"><b>${c}</b><span>${n}</span></div></div>`).join("")}
      </div>
      <div class="foot">出行城市按停留超过 24 小时统计，中转城市不计入<br><span id="phone">行程同步自旅行订单 · 预留手机号 13812345678</span></div>
    </div>` },
  "s-run": { bg: "#0F1310", fg: "#EFF3E9", hot: "#C8FF3E", html: `
    <div class="page" style="background:#0F1310;color:#EFF3E9;--hot:#C8FF3E">
      <div class="brand">跑步年报 2026</div>
      <div class="h">双脚替你记的账</div>
      <div class="num" style="font-size:124px;margin-top:18px">386.2<span class="unit">公里</span></div>
      <div class="tiles">
        <div class="tile"><b>92</b><span>次跑步</span></div>
        <div class="tile"><b>21.1</b><span>公里 · 最长一次</span></div>
      </div>
      <div class="bars" style="height:96px;margin-top:26px">${[18,22,31,35,38,12,26,9,41,86,30,38].map((v,i)=>`<div class="bar ${i===9?'hot':''}" style="height:${Math.round(v/86*84)}px"></div>`).join("")}</div>
      <div class="foot">最长一次：10 月 18 日，青岛，21.0975 公里</div>
    </div>` },
  "s-read": { bg: "#F2E9D8", fg: "#2B2318", hot: "#B5542D", html: `
    <div class="page" style="background:#F2E9D8;color:#2B2318">
      <div class="brand" style="font-family:'Songti SC',serif">慢读 · 2026 年度阅读报告</div>
      <div class="h" style="font-family:'Songti SC',serif;font-weight:700">读完一本，<br>再读下一本</div>
      <div class="num" style="font-family:'Instrument Serif',Georgia,serif;font-size:128px;margin-top:18px">17<span class="unit" style="font-family:'Songti SC',serif">本</span></div>
      <div class="tiles">
        <div class="tile" style="background:#fff"><b>326</b><span>小时阅读</span></div>
        <div class="tile" style="background:#fff"><b>4.5</b><span>小时 · 最长一天（6 月 12 日）</span></div>
      </div>
      <div class="tile" style="margin-top:12px;background:#fff;font-family:'Songti SC',serif"><b style="font-size:18px">《我在北京送快递》</b><span>年度之书 · 读了 3 遍</span></div>
      <div class="tile" style="margin-top:12px;background:#fff;font-family:'Songti SC',serif"><b style="font-size:18px">《希区柯克与特吕弗对话录》</b><span>弗朗索瓦·特吕弗 · 翻得最多的一本，读了 2 遍</span></div>
      <div class="foot">阅读时长按 App 内阅读记录统计，不含纸书</div>
    </div>` },
  "s-film": { bg: "#101418", fg: "#EEE9DF", hot: "#D9A441", html: `
    <div class="page" style="background:#101418;color:#EEE9DF">
      <div class="brand">光影 · 2026 年度观影</div>
      <div class="h">今年的 31 部，<br>一半是夜里看的</div>
      <div class="num" style="font-size:128px;margin-top:18px;color:#D9A441">31<span class="unit">部</span></div>
      <div class="tiles">
        <div class="tile"><b>96</b><span>小时 · 累计观影</span></div>
        <div class="tile"><b>11</b><span>月 · 看得最多（7 部）</span></div>
      </div>
      <div class="row"><span class="rank">01</span><div class="meta"><b>年度导演 · 希区柯克</b><span>4 部 · 《后窗》《迷魂记》《惊魂记》各看了两遍</span></div><span class="cnt"></span></div>
      <div class="row"><span class="rank">02</span><div class="meta"><b>《后窗》</b><span>希区柯克 · 1954</span></div><span class="cnt">2 遍</span></div>
      <div class="row"><span class="rank">03</span><div class="meta"><b>《迷魂记》</b><span>希区柯克 · 1958</span></div><span class="cnt">2 遍</span></div>
      <div class="row"><span class="rank">04</span><div class="meta"><b>《惊魂记》</b><span>希区柯克 · 1960</span></div><span class="cnt">2 遍</span></div>
      <div class="row"><span class="rank">05</span><div class="meta"><b>《四百击》</b><span>弗朗索瓦·特吕弗 · 1959</span></div><span class="cnt">1 遍</span></div>
      <div class="foot">统计范围：1 月 1 日至 12 月 15 日，不含短剧集</div>
    </div>` },
};

await mkdir(out, { recursive: true });
// 把项目里的字体以 data URL 注入，截图里的数字才和贺卡用同一套字形
const faces = [
  ["Anton", "normal", 400, "Anton-400.woff2"],
  ["Instrument Serif", "normal", 400, "InstrumentSerif-400.woff2"],
  ["IBM Plex Mono", "normal", 500, "IBMPlexMono-500.woff2"],
];
const fontCss = (
  await Promise.all(
    faces.map(async ([family, style, weight, file]) => {
      const b64 = (await readFile(join(root, "assets", "fonts", file))).toString("base64");
      return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
    }),
  )
).join("");

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
const page = await ctx.newPage();
for (const [name, p] of Object.entries(pages)) {
  if (process.env.ONLY && name !== process.env.ONLY) continue;
  await page.setContent(`<style>${fontCss}${base}${p.css || ""}</style>${p.html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 84 });
  // 记录示例里那串假手机号的位置，供「自动遮挡敏感信息」的演示使用
  if (name === "s-travel") {
    const r = await page.evaluate(() => {
      const b = document.getElementById("phone").getBoundingClientRect();
      return { x: b.left / 390, y: b.top / 844, w: b.width / 390, h: b.height / 844 };
    });
    await writeFile(join(out, "regions.json"), JSON.stringify({ "s-travel": [{ ...r, type: "手机号" }] }, null, 2));
  }
  console.log("wrote", name);
}
await browser.close();
