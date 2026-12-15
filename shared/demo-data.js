// 演示模式专用数据：人物与全部数字均为虚构，只用于没有配置 GLM API Key 时走通流程。
// 前端（加载示例素材）和后端（演示模式的「识别结果」）共用这一份，保证两边口径一致。

export const SAMPLE_NOTE =
  "8 月第一次一个人自驾跑了青甘环线，照片里的公路和雪山都是。10 月 18 日在青岛跑了人生第一个半马。相册里那张湖，是 4 月在大理洱海拍的。";

// order 即上传顺序，识别结果靠 index 对应
export const SAMPLE_IMAGES = [
  { file: "s-music-1.jpg", name: "声浪音乐-年度报告-总览.jpg", kind: "report" },
  { file: "s-music-2.jpg", name: "声浪音乐-年度歌曲.jpg", kind: "report" },
  { file: "s-music-3.jpg", name: "声浪音乐-按月听歌.jpg", kind: "report" },
  { file: "s-travel.jpg", name: "足迹地图-年度出行.jpg", kind: "report" },
  { file: "s-run.jpg", name: "跑步年报-2026.jpg", kind: "report" },
  { file: "s-read.jpg", name: "慢读-年度阅读.jpg", kind: "report" },
  { file: "p-erhai.jpg", name: "IMG_0412.jpg", kind: "photo" },
  { file: "p-road.jpg", name: "IMG_0873.jpg", kind: "photo" },
  { file: "p-range.jpg", name: "IMG_0881.jpg", kind: "photo" },
  { file: "p-valley.jpg", name: "IMG_0890.jpg", kind: "photo" },
  { file: "p-run.jpg", name: "IMG_1018.jpg", kind: "photo" },
  { file: "p-sea.jpg", name: "IMG_1019.jpg", kind: "photo" },
  { file: "p-tokyo.jpg", name: "IMG_1221.jpg", kind: "photo" },
  { file: "p-live.jpg", name: "IMG_1121.jpg", kind: "photo" },
  { file: "p-shoes.jpg", name: "IMG_0266.jpg", kind: "photo" },
  { file: "p-books.jpg", name: "IMG_0530.jpg", kind: "photo" },
  { file: "s-film.jpg", name: "光影-年度观影.jpg", kind: "report" },
];

const LISTEN_MONTHS = [520, 610, 580, 702, 660, 735, 690, 808, 742, 905, 1420, 1470];
const RUN_MONTHS = [18, 22, 31, 35, 38, 12, 26, 9, 41, 86, 30, 38];
const READ_MONTHS = [22, 25, 28, 30, 31, 46, 24, 18, 29, 27, 24, 22];

export const DEMO_RECOGNITION = [
  {
    index: 0, type: "app_report", platform: "声浪音乐", category: "音乐", period: "2026.01.01 – 12.15（12 月未满）",
    facts: [
      { label: "总播放时长", value: 9842, unit: "分钟", raw: "9,842 分钟" },
      { label: "听过的歌", value: 1026, unit: "首", raw: "1,026" },
      { label: "听过歌的日子", value: 312, unit: "天", raw: "312 天" },
      { label: "年度歌手", value: "万能青年旅店", raw: "万能青年旅店" },
      { label: "年度歌手播放时长", value: 1218, unit: "分钟", raw: "1,218 分钟" },
    ],
    summary: "听歌年度报告的首页：总时长 9,842 分钟，听过 1,026 首歌，年度歌手万能青年旅店。",
  },
  {
    index: 1, type: "app_report", platform: "声浪音乐", category: "音乐", period: "2026 年度（页面未注明截止日）",
    facts: [
      { label: "歌曲", value: "《秦皇岛》万能青年旅店", raw: "183 次" }, { label: "播放次数", value: 183, unit: "次" },
      { label: "歌曲", value: "《New Boy》朴树", raw: "141 次" }, { label: "播放次数", value: 141, unit: "次" },
      { label: "歌曲", value: "《山海》草东没有派对", raw: "122 次" }, { label: "播放次数", value: 122, unit: "次" },
      { label: "歌曲", value: "Running Up That Hill · Kate Bush", raw: "98 次" }, { label: "播放次数", value: 98, unit: "次" },
      { label: "歌曲", value: "《夜空中最亮的星》逃跑计划", raw: "87 次" }, { label: "播放次数", value: 87, unit: "次" },
    ],
    topSongs: [
      { title: "秦皇岛", artist: "万能青年旅店", plays: 183 },
      { title: "New Boy", artist: "朴树", plays: 141 },
      { title: "山海", artist: "草东没有派对", plays: 122 },
      { title: "Running Up That Hill", artist: "Kate Bush", plays: 98 },
      { title: "夜空中最亮的星", artist: "逃跑计划", plays: 87 },
    ],
    summary: "播放次数前五的歌曲，第一是《秦皇岛》183 次。",
  },
  {
    index: 2, type: "app_report", platform: "声浪音乐", category: "音乐", period: "截至 12 月 15 日（12 月不完整）",
    facts: [{ label: "11 月播放时长", value: 1420, unit: "分钟", raw: "1,420" }],
    months: LISTEN_MONTHS.map((v, i) => ({ m: i + 1, value: v, unit: "分钟" })),
    summary: "按月播放时长柱状图，11 月最高 1,420 分钟。",
  },
  {
    index: 3, type: "app_report", platform: "足迹地图", category: "出行", period: "2026 年度",
    facts: [
      { label: "城市", value: 4, unit: "座", raw: "4 座城市" }, { label: "航班", value: 3, unit: "趟", raw: "3 趟航班" },
      { label: "自驾", value: 2412, unit: "公里", raw: "2,412 公里自驾" },
    ],
    trips: [
      { date: "04.18", city: "大理", note: "住了 4 天" }, { date: "08.09", city: "西宁", note: "租车 6 天" },
      { date: "10.17", city: "青岛", note: "周末往返" }, { date: "12.19", city: "东京", note: "第一次出国" },
    ],
    summary: "4 座城市：大理、西宁、青岛、东京；3 趟航班，2,412 公里自驾。城市按停留超过 24 小时统计。",
    sensitiveRegions: [{ x: 0.0667, y: 0.9311, w: 0.6661, h: 0.0201, type: "手机号" }],
  },
  {
    index: 4, type: "app_report", platform: "跑步年报", category: "运动", period: "2026 年度",
    facts: [
      { label: "总距离", value: 386.2, unit: "公里", raw: "386.2 公里" }, { label: "次数", value: 92, unit: "次", raw: "92 次" },
      { label: "最长一次", value: 21.1, unit: "公里", raw: "21.1 公里 · 10 月 18 日 青岛" },
    ],
    months: RUN_MONTHS.map((v, i) => ({ m: i + 1, value: v, unit: "公里" })),
    summary: "全年跑步 386.2 公里、92 次；最长一次 10 月 18 日在青岛，21.0975 公里。",
  },
  {
    index: 5, type: "app_report", platform: "慢读", category: "阅读", period: "2026 年度",
    facts: [
      { label: "读完", value: 17, unit: "本", raw: "17 本" }, { label: "阅读时长", value: 326, unit: "小时", raw: "326 小时" },
      { label: "最长一天", value: 4.5, unit: "小时", raw: "4.5 小时（6 月 12 日）" },
      { label: "年度之书", value: "《我在北京送快递》", raw: "读了 3 遍" },
    ],
    months: READ_MONTHS.map((v, i) => ({ m: i + 1, value: v, unit: "小时" })),
    summary: "读完 17 本，326 小时；年度之书《我在北京送快递》。不含纸书。",
  },
  { index: 6, type: "photo", category: "旅行", subject: "清晨的湖面与木栈道", period: "未知", summary: "湖景照片，画面安静，适合做整幅背景。" },
  { index: 7, type: "photo", category: "旅行", subject: "笔直的公路穿过红色山壁", period: "未知", summary: "公路照片。" },
  { index: 8, type: "photo", category: "旅行", subject: "雪山山脉", period: "未知", summary: "雪山照片。" },
  { index: 9, type: "photo", category: "旅行", subject: "山谷日出与雾", period: "未知", summary: "山谷日出。" },
  { index: 10, type: "photo", category: "运动", subject: "日落时跑步的人群剪影", period: "未知", summary: "跑步剪影，适合做整幅背景。" },
  { index: 11, type: "photo", category: "旅行", subject: "清晨的海边与浪", period: "未知", summary: "海边日出。" },
  { index: 12, type: "photo", category: "旅行", subject: "夜晚的霓虹街道", period: "未知", summary: "城市夜景，适合做整幅背景。" },
  { index: 13, type: "photo", category: "音乐", subject: "演唱会人群剪影与灯光", period: "未知", summary: "现场演出照片。" },
  { index: 14, type: "photo", category: "生活", subject: "楼梯上的一双跑鞋", period: "未知", summary: "跑鞋特写。" },
  { index: 15, type: "photo", category: "阅读", subject: "摊开的书页特写", period: "未知", summary: "书页特写。" },
  {
    index: 16, type: "app_report", platform: "光影", category: "影视", period: "2026.01.01 – 12.15",
    facts: [
      { label: "看过", value: 31, unit: "部", raw: "31 部" }, { label: "累计观影", value: 96, unit: "小时", raw: "96 小时" },
      { label: "年度导演", value: "希区柯克", raw: "希区柯克 · 4 部" },
    ],
    items: [
      { label: "后窗", sub: "希区柯克", value: 2 }, { label: "迷魂记", sub: "希区柯克", value: 2 }, { label: "惊魂记", sub: "希区柯克", value: 2 },
    ],
    summary: "看过 31 部电影，96 小时；年度导演希区柯克，《后窗》《迷魂记》《惊魂记》各看了两遍。",
  },
];

export const DEMO_ANALYSIS = {
  highlights: [
    { id: "h1", category: "音乐", title: "全年听了 9,842 分钟", keyInfo: "9,842 分钟 · 1,026 首 · 312 天", rawData: "9,842 分钟；1,026 首；312 天；年度歌手万能青年旅店 1,218 分钟", sourceImages: [0], copy: "这一年，你有 9,842 分钟戴着耳机。", standalone: true, issues: ["统计周期只到 12 月 15 日，年底两周未计入"] },
    { id: "h2", category: "音乐", title: "年度歌曲与年度歌手", keyInfo: "《秦皇岛》183 次 · 万能青年旅店 1,218 分钟", rawData: "Top5：秦皇岛 183、New Boy 141、山海 122、Running Up That Hill 98、夜空中最亮的星 87", sourceImages: [1, 0], copy: "1,026 首歌里，有 183 次，是同一首。", standalone: true, issues: [] },
    { id: "h3", category: "音乐", title: "11 月听得最多", keyInfo: "11 月 1,420 分钟", rawData: "12 个月播放时长，11 月 1,420 分钟最高", sourceImages: [2], copy: "11 月，你听得最多。", standalone: true, issues: ["12 月数据只到 15 日，不是完整月份"] },
    { id: "h4", category: "出行", title: "去了 4 座城市", keyInfo: "大理 · 西宁 · 青岛 · 东京；3 趟航班，2,412 公里自驾", rawData: "04.18 大理 / 08.09 西宁（租车 6 天）/ 10.17 青岛 / 12.19 东京", sourceImages: [3], copy: "4 座城市，3 趟航班，一次自驾。", standalone: true, issues: ["城市按停留超过 24 小时统计，中转城市没有算进去"] },
    { id: "h5", category: "出行", title: "4 月的大理", keyInfo: "洱海边，住了 4 天", rawData: "出行报告 04.18 大理；湖景照片；你补充的「那张湖是 4 月在洱海拍的」", sourceImages: [3, 6], copy: "今年的第一次远行。", standalone: true, issues: [] },
    { id: "h6", category: "出行", title: "8 月一个人自驾青甘环线", keyInfo: "2,412 公里，租车 6 天", rawData: "出行报告 08.09 西宁租车；公路、雪山、山谷三张照片；你补充的「第一次一个人自驾」", sourceImages: [3, 7, 8, 9], copy: "2,412 公里，第一次一个人自驾。", standalone: true, issues: [] },
    { id: "h7", category: "运动", title: "跑了 386.2 公里", keyInfo: "92 次 · 平均 4.2 公里 · 最长 21.1 公里", rawData: "386.2 公里 / 92 次 / 最长一次 10 月 18 日 青岛 21.0975 公里", sourceImages: [4], copy: "92 次，386.2 公里。平均每次 4.2 公里。", standalone: true, issues: [] },
    { id: "h8", category: "运动", title: "青岛半程马拉松", keyInfo: "10 月 18 日 · 21.0975 公里", rawData: "跑步年报最长一次；跑步剪影照片；你补充的「人生第一个半马」", sourceImages: [4, 10], copy: "人生第一个半马，在海边跑完。", standalone: true, issues: ["完赛成绩截图里没有，卡片上不写配速和用时"] },
    { id: "h9", category: "阅读", title: "读完 17 本书", keyInfo: "326 小时 · 年度之书《我在北京送快递》", rawData: "17 本 / 326 小时 / 最长一天 6 月 12 日 4.5 小时", sourceImages: [5], copy: "17 本，326 小时。", standalone: true, issues: ["阅读时长不含纸书"] },
    { id: "h10", category: "音乐", title: "第一次去现场", keyInfo: "11 月 · 演唱会照片", rawData: "演唱会人群照片；同月听歌 1,420 分钟为全年最高", sourceImages: [13, 2], copy: "11 月，你第一次去了现场。", standalone: true, issues: ["照片没有拍摄日期，「11 月」来自它与月度听歌的重合，请你确认"] },
    { id: "h11", category: "出行", title: "12 月的东京", keyInfo: "第一次出国", rawData: "出行报告 12.19 东京「第一次出国」；夜景照片", sourceImages: [3, 12], copy: "第一次一个人出国。", standalone: true, issues: [] },
    { id: "h12", category: "影视", title: "看了三部希区柯克", keyInfo: "《后窗》《迷魂记》《惊魂记》 · 各两遍", rawData: "光影年报：看过 31 部、96 小时；年度导演希区柯克；《后窗》《迷魂记》《惊魂记》各 2 遍", sourceImages: [16], copy: "31 部里，有 3 部是同一个导演。", standalone: false, issues: ["「各看两遍」来自片单旁边的次数，统计到 12 月 15 日"] },
  ],
  connections: [
    { id: "c1", title: "6 月，你把路上的时间给了书桌", evidence: ["h7", "h9"], detail: "跑步 12 公里，全年最低；阅读 46 小时，全年最高。", caution: "只是时间上的重合，不一定是因果。" },
    { id: "c2", title: "11 月，耳机里的时间最多", evidence: ["h3", "h10"], detail: "1,420 分钟。同月，你第一次去了现场。", caution: "只是时间上的重合，不一定是因果。" },
  ],
  warnings: ["听歌数据统计到 12 月 15 日，12 月不是完整月份", "有两张照片读不到拍摄时间，没有放进时间轴"],
  photoLinks: { 6: "h5", 7: "h6", 8: "h6", 9: "h6", 10: "h8", 11: "h8", 12: "h11", 13: "h10", 14: "h7", 15: "h9" },
};

const P = {
  cream: { paper: "#F3EEE4", ink: "#1B1A18", accent: "#D8402C" },
  ink: { paper: "#15161A", ink: "#F4F1EA", accent: "#D9FF43" },
  red: { paper: "#F4EFE4", ink: "#171717", accent: "#D8402C" },
  navy: { paper: "#122338", ink: "#F2EDE2", accent: "#FF6A3D" },
  sand: { paper: "#E9E2D3", ink: "#201D1A", accent: "#C8552B" },
  sport: { paper: "#F2F3EE", ink: "#101210", accent: "#6F8F1F" },
  night: { paper: "#14161C", ink: "#F3F1EC", accent: "#FF4F3B" },
  moss: { paper: "#F4F1EA", ink: "#17161A", accent: "#1F7A5C" },
  tan: { paper: "#F2E9D8", ink: "#2B2318", accent: "#B5542D" },
  coal: { paper: "#1B1A18", ink: "#F2EDE2", accent: "#E4B94E" },
};


export const DEMO_PLAN = {
  theme: { title: "一个人，也走了很远。", lines: ["一个人，", "也走了很远。"] },
  // source 写的是亮点 id，和真实链路一致；图片序号只出现在 photoIdx
  cards: [
    { id: "c1", layout: "cover", chapter: "开场", palette: P.cream, eyebrow: "给自己的年度贺卡", to: "2027 的我", from: "2026 的我", lines: ["一个人，", "也走了很远。"], body: "每个 App 都记得你的一部分。\n拼起来，是这样的 2026。", source: [] },
    { id: "c2", layout: "stat", chapter: "生活切片", tone: "ink", palette: P.ink, align: "left", motif: "rules", eyebrow: "01 — 听歌", number: 9842, unit: "分钟", title: "这一年，你有 9,842 分钟\n戴着耳机。", body: "1,026 首歌，312 天。", source: ["h1"], sourceLabel: "你的 2026 年度听歌报告" },
    { id: "c3", layout: "ranking", chapter: "生活切片", palette: P.red, eyebrow: "02 — 年度歌曲", title: "1,026 首歌里，\n有 183 次，是同一首。", items: [{ label: "秦皇岛", sub: "万能青年旅店", value: 183 }, { label: "New Boy", sub: "朴树", value: 141 }, { label: "山海", sub: "草东没有派对", value: 122 }, { label: "Running Up That Hill", sub: "Kate Bush", value: 98 }, { label: "夜空中最亮的星", sub: "逃跑计划", value: 87 }], unit: "次", body: "播放次数不含跳过的片段。", source: ["h2"], sourceLabel: "你的 2026 年度听歌报告" },
    { id: "c4", layout: "timeline", chapter: "生活切片", palette: { paper: "#EFEAE0", ink: "#1C1B19", accent: "#D8402C" }, eyebrow: "03 — 按月听歌", title: "11 月，\n你听得最多。", months: LISTEN_MONTHS.map((v, i) => ({ m: i + 1, value: v })), unit: "分钟", hot: 11, note: "1,420 分钟 · 第一次去现场", body: "12 月的数据只到 15 日。", source: ["h3"], sourceLabel: "你的 2026 年度听歌报告" },
    { id: "c5", layout: "route", chapter: "生活切片", palette: P.navy, eyebrow: "04 — 出行", title: "4 座城市，\n3 趟航班，一次自驾。", home: { name: "杭州", lat: 30.27, lng: 120.15 }, places: [{ name: "大理", lat: 25.6, lng: 100.27, tag: "04.18" }, { name: "西宁", lat: 36.62, lng: 101.78, tag: "08.09" }, { name: "青岛", lat: 36.07, lng: 120.38, tag: "10.17" }, { name: "东京", lat: 35.68, lng: 139.69, tag: "12.19" }], body: "城市按停留超过 24 小时统计。", source: ["h4"], sourceLabel: "你的 2026 年度出行报告" },
    { id: "c6", layout: "photo", chapter: "生活切片", palette: { paper: "#F6F2E8", ink: "#1C1B19", accent: "#D8402C" }, photoIdx: [6], chip: "04.18 · 大理 · 洱海", title: "今年的第一次远行。", body: "住了 4 天。", source: ["h5"], sourceLabel: "你的相册 · 4 月" },
    { id: "c7", layout: "collage", chapter: "生活切片", palette: P.sand, eyebrow: "08.09 – 08.14 · 青甘环线", title: "2,412 公里，\n第一次一个人自驾。", body: "租了 6 天车。", photoIdx: [7, 8, 9], source: ["h6"], sourceLabel: "你的相册 · 8 月" },
    { id: "c8", layout: "stat", chapter: "生活切片", palette: P.sport, align: "left", motif: "track", eyebrow: "05 — 跑步", number: "386.2", decimals: 1, unit: "公里", title: "92 次。\n平均每次 4.2 公里。", body: "最长一次 21.1 公里，在青岛。", source: ["h7"], sourceLabel: "你的 2026 跑步年报" },
    { id: "c9", layout: "photo", chapter: "高光", palette: { paper: "#F6F2E8", ink: "#1C1B19", accent: "#1F7A5C" }, photoIdx: [10], chip: "10.18 · 青岛 · 21.0975 km", title: "人生第一个半马，\n在海边跑完。", source: ["h8"], sourceLabel: "你的相册 · 10 月" },
    { id: "c10", layout: "photo", chapter: "生活切片", palette: P.night, photoIdx: [12], chip: "12.19 · 东京", title: "第一次一个人出国。", body: "今年的第 4 座城市。", source: ["h11"], sourceLabel: "你的相册 · 12 月" },
    { id: "c11", layout: "split", chapter: "隐藏发现", palette: P.moss, eyebrow: "发现 — 这一年的两次重合", blocks: [{ k: "巧合 01", title: "6 月，你把路上的时间\n给了书桌。", body: "跑步 12 公里，全年最低。\n阅读 46 小时，全年最高。" }, { k: "巧合 02", title: "11 月，耳机里的时间最多。", body: "1,420 分钟。\n同月，你第一次去了现场。" }], body: "只是时间上的重合，不一定是因果。", source: ["h3", "h7", "h9", "h10"], sourceLabel: "跑步年报 · 阅读报告 · 听歌报告" },
    { id: "c12", layout: "editorial", chapter: "生活切片", palette: P.tan, eyebrow: "06 — 阅读", photoIdx: [15], title: "17 本，326 小时。", body: "年度之书《我在北京送快递》，读了 3 遍。", aside: "最长的一天是 6 月 12 日，4.5 小时。", source: ["h9"], sourceLabel: "你的 2026 年度阅读报告" },
    { id: "c13", layout: "tiles", chapter: "高光", palette: P.coal, eyebrow: "年度图鉴", title: "如果 2026 只留四样。", tiles: [{ k: "年度主题曲", v: "《秦皇岛》" }, { k: "年度坐标", v: "青岛 36.07°N" }, { k: "年度关键词", v: "一个人 · 在路上" }, { k: "年度代表物", v: "跑鞋", photoIdx: 14 }], source: ["h2", "h4", "h7"], sourceLabel: "从你上传的 16 张截图和照片里挑出" },
    { id: "c14", layout: "quote", chapter: "收尾", palette: { paper: "#EFE9DC", ink: "#1C1B19", accent: "#D8402C" }, eyebrow: "写给自己", lines: ["上半年看湖，", "下半年看海。", "一个人，", "也走了很远。"], body: "2026，你去了 4 座城市，跑了 386 公里，读完 17 本书。", source: ["h4", "h7", "h9"], sourceLabel: "" },
    { id: "c15", layout: "identity", chapter: "收尾", palette: P.cream, eyebrow: "2026 年度身份", lines: ["一个人，", "也走了很远。"], stats: [{ v: "9,842", u: "分钟", k: "戴着耳机" }, { v: "4", u: "座城市", k: "最远到东京" }, { v: "386.2", u: "公里", k: "跑步" }, { v: "17", u: "本", k: "读完" }], keywords: ["同一把声音", "一本读几遍", "一个人上路"], body: "一个耳机里放着万能青年旅店、一本书翻来覆去读、一个人也照样上路的人。", source: ["h1", "h4", "h7", "h9"], sourceLabel: "" },
  ],
};

// 演示模式的「猜你喜欢」：按示例里读出的偏好，推荐今年没出现过的创作者的真实作品。理由先写偏好，再写这部作品接在哪里；basis 是依据的亮点 id。
export const DEMO_RECOMMENDATION = {
  音乐: [
    { title: "八匹马", creator: "惘闻", year: 2014, reason: "因为你今年偏爱星、山、海的字眼，给你《八匹马》。一张几乎没有人声的器乐专辑，一首就是一段长途。", basis: ["h2"] },
    { title: "山河水", creator: "窦唯", year: 1998, reason: "因为你今年耳机里放着万能青年旅店，给你《山河水》。人声漂在山水和市井声上面，整张很静。", basis: ["h1"] },
    { title: "县城记", creator: "五条人", year: 2009, reason: "因为你今年偏爱山、海的字眼，给你《县城记》。用海丰话唱小城的路、海和人事，像在路上听人聊天。", basis: ["h2"] },
  ],
  出行: [
    { title: "禅与摩托车维修艺术", creator: "罗伯特·波西格", year: 1974, reason: "因为你今年习惯一个人出门，给你《禅与摩托车维修艺术》。父子俩骑摩托横穿美国，一路都在想怎样把日子过好。", basis: ["h6"] },
    { title: "失落的卫星", creator: "刘子超", year: 2020, reason: "因为你今年的路线多往西走，给你《失落的卫星》。一个人在中亚走了很久，写那些没有游客的城。", basis: ["h4"] },
    { title: "完美的日子", creator: "维姆·文德斯", year: 2023, reason: "因为你今年习惯一个人出门，给你《完美的日子》。一个人在东京把每天过成同一种样子，看完会很想慢下来。", basis: ["h11"] },
  ],
  运动: [
    { title: "天生就会跑", creator: "克里斯托弗·麦克杜格尔", year: 2009, reason: "因为你今年跑步跟着季节涨落，给你《天生就会跑》。跟着墨西哥山里最能跑的一族人，重新想人为什么跑步。", basis: ["h7"] },
    { title: "长跑者的寂寞", creator: "托尼·理查德森", year: 1962, reason: "因为你今年有跑步的习惯，给你《长跑者的寂寞》。一个少年在晨跑里把一辈子想了一遍。", basis: ["h7"] },
    { title: "京都马拉松", creator: "每年 2 月", year: null, reason: "因为你今年跑过了第一个半马，给你京都马拉松。二月绕着古寺和河岸跑，不少人拿它当第一场全马。", basis: ["h8"] },
  ],
  阅读: [
    { title: "扫地出门", creator: "马修·德斯蒙德", year: 2018, reason: "因为你今年偏爱写普通人的非虚构，给你《扫地出门》。它写房子，也写被房子赶出去的人。", basis: ["h9"] },
    { title: "过渡劳动", creator: "孙萍", year: 2024, reason: "因为你今年把一本劳动者的书读了又读，给你《过渡劳动》。一个学者跟着外卖骑手做了很久调查，写平台怎样派单。", basis: ["h9"] },
    { title: "岂不怀归：三和青年调查", creator: "田丰 · 林凯玄", year: 2020, reason: "因为你今年读的多是普通人的日子，给你《岂不怀归》。两个社会学者写深圳三和靠日结过活的年轻人。", basis: ["h9"] },
  ],
};

// 演示模式下的「换一张」：不调模型，按固定顺序换一套配色 / 底纹 / 对齐，只用来演示这个交互本身。
const ALT = [
  { paper: "#15161A", ink: "#F4F1EA", accent: "#D9FF43" },
  { paper: "#F4EFE4", ink: "#171717", accent: "#0F6B58" },
  { paper: "#122338", ink: "#F2EDE2", accent: "#FF6A3D" },
  { paper: "#E9E2D3", ink: "#201D1A", accent: "#C8552B" },
  { paper: "#F2F3EE", ink: "#101210", accent: "#6F8F1F" },
  { paper: "#1B1A18", ink: "#F2EDE2", accent: "#E4B94E" },
  { paper: "#F2E9D8", ink: "#2B2318", accent: "#B5542D" },
  { paper: "#F4F1EA", ink: "#17161A", accent: "#1F7A5C" },
];
const MOTIFS = { stat: ["rules", "track", "dots", "grid", "repeat"], quote: ["none", "stamp", "dots", "grid"], ranking: ["none", "dots"], timeline: ["none", "grid"], split: ["none", "dots"], route: ["none", "grid"], cover: ["none"], photo: ["none"], collage: ["none"], editorial: ["none"], tiles: ["none"], identity: ["none"] };
export function DEMO_VARIANTS(prev, n) {
  const list = MOTIFS[prev?.layout] || ["none"];
  return { palette: ALT[(n + 1) % ALT.length], motif: list[n % list.length], align: n % 2 ? "center" : "left", variant: n + 1 };
}
