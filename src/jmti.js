// JMTI 键帽人格的数据：由脚本从参考站「JMTI-大白话版.html」里按程序取出来（名称、短评、故事、配色、计分规则都是原样）。
// 这个文件不要手改；要更新就重新跑提取脚本。键帽图片在 assets/jmti/，用到时才加载。
export const TIERS = {
  "basic": "基础人格",
  "combo": "组合键人格",
  "rare": "稀有人格",
  "secret": "隐藏人格"
};
export const TIER_ORDER = ["basic", "combo", "rare", "secret"];
// 8 颗基础键：[名称, 短评, 故事, 主色, 底色]
export const BASE = {
  "TAB": {
    "name": "顺路逛逛派",
    "blurb": "本来只想吃个饭，顺便看了个展。",
    "story": "出门前只想找家店吃饭。查着查着，你又发现附近有个展，旁边还有条没逛过的小街。朋友问几点回家，你说不好。\n你说「顺路看看」，一般都得多留两小时。",
    "color": "#ff653b",
    "color2": "#ffe1c1"
  },
  "ESC": {
    "name": "独处充电派",
    "blurb": "刚才笑得最大声，现在想一个人待着。",
    "story": "聚会时你聊得最欢。散场后，朋友说顺路送你，你却想自己走回去。耳机戴了一路，一首歌也没放。\n跟朋友玩得很开心，自己回家那段路也很开心。",
    "color": "#74b5f8",
    "color2": "#d5ecff"
  },
  "PRTSC": {
    "name": "人间截图师",
    "blurb": "这句太好笑了，我得截个图。",
    "story": "朋友说了句特别好笑的话，你赶紧截了张图。过了几个月再翻到，连他当时说话的语气，你都能学出来。\n你手机里的截图，只有你知道笑点在哪儿。",
    "color": "#f99dbe",
    "color2": "#ffe1ed"
  },
  "←": {
    "name": "快乐回放员",
    "blurb": "往回拖五秒，就爱听这一句。",
    "story": "听到最喜欢的那句，你会往回拖一点。拖过头了没关系，少听半个字可不行。别人问这首歌听腻了没，你又放了一遍。\n你连最喜欢的那句从第几秒开始都记得。",
    "color": "#b4d949",
    "color2": "#e5f6a4"
  },
  "CAPS LOCK": {
    "name": "老样子派",
    "blurb": "还没开口，老板就知道我要点什么。",
    "story": "新菜单你也会看。可听到老板问「还是老样子？」，你就笑着点头。今天做了太多决定，晚饭这件事能省就省。\n有人记得你爱吃什么，忙一天也挺开心。",
    "color": "#f7bd32",
    "color2": "#fff0a9"
  },
  "SPACE": {
    "name": "一喊就到派",
    "blurb": "说好要早睡，朋友一喊就上线。",
    "story": "本来都躺下了，群里有人问「还差一个，来吗？」你回了句「就一局」。一小时后，催大家再玩一局的也是你。\n明天也能玩，可明天不一定能凑齐这帮人。",
    "color": "#ad9aed",
    "color2": "#ebe2ff"
  },
  "SHIFT": {
    "name": "换个试试派",
    "blurb": "每天都一样？今天换条路回家。",
    "story": "最近每天都差不多，你有点腻了。今天提前一站下车，走了条没走过的路。多花了十分钟，还找到了明天想吃的早餐。\n日子过腻了，你就先改一件小事。",
    "color": "#52d4b7",
    "color2": "#c6f6e8"
  },
  "ENTER": {
    "name": "说干就干派",
    "blurb": "先报了名，再开始紧张。",
    "story": "群里说了半年的「改天聚聚」，你发了一句「这周六，谁来？」大家都说你干脆。其实发完消息，你也怕没人回。\n你怕自己改主意，所以先点了发送。",
    "color": "#ff7451",
    "color2": "#ffd7b3"
  }
};
// 另外 8 款：4 组合、2 稀有、2 隐藏
export const EXTRA = {
  "CTRL+V": {
    "tier": "combo",
    "name": "快乐粘贴员",
    "blurb": "上个周末，能再过一遍吗？",
    "story": "你又约朋友去上次那家店，还订了同一张桌子。吃完饭，朋友问去哪儿，你俩同时指了指上回散步的那条路。\n你想再来一次的，是那天从早到晚的好心情。",
    "color": "#ff704e",
    "color2": "#ffdbbe",
    "why": "有两题，你都想把喜欢的事再来一遍。",
    "trait": "喜欢的事，你愿意照着上次的样子再来一遍。"
  },
  "ALT+TAB": {
    "tier": "combo",
    "name": "周末策划师",
    "blurb": "午饭想十秒，周末计划写三页。",
    "story": "工作日点外卖，你连菜单都懒得翻。到了周五晚上，你能把十几家店的评论看完，连下雨去哪儿都想好了。\n平时能省事就省事，出去玩可一点都不嫌麻烦。",
    "color": "#f99540",
    "color2": "#ffe39c",
    "why": "两次图省事，还有一次想去逛逛。",
    "trait": "平时按习惯来，出去玩就想多试几样。"
  },
  "SHIFT+TAB": {
    "tier": "combo",
    "name": "收藏夹行动派",
    "blurb": "收藏了半年，今天真去了。",
    "story": "你收藏了一家陶艺店，隔几个月就翻出来看一眼。某天又刷到它，你直接约了周六的课。回家路上，你又约了下周的。\n别人以为你是临时起意，其实你想了很久。",
    "color": "#48d5aa",
    "color2": "#bef6d9",
    "why": "既想换个做法，又想试试没做过的事。",
    "trait": "想换个过法时，你先翻了翻以前想做的事。"
  },
  "WIN+D": {
    "tier": "combo",
    "name": "出门透气派",
    "blurb": "活儿还没干完，晚霞可不等人。",
    "story": "电脑上还开着十几个窗口。你往窗外看了一眼，天边一片粉红。刚还在说「今天没空」，转眼就换好鞋下楼了。\n你也怕活儿干不完，可你更怕整天都没出过门。",
    "color": "#91caff",
    "color2": "#d4e2ff",
    "why": "一题想歇会儿，一题想马上出发。",
    "trait": "想歇一会儿，你干脆就出门了。"
  },
  "F5": {
    "tier": "rare",
    "name": "异地老顾客",
    "blurb": "换了座城，还是点老样子。",
    "story": "出发前，你列了好几家当地人推荐的小店。下了车，第一眼看到常去的那家奶茶店，你还是拐了进去。连糖和冰都跟平时一样。\n地方越陌生，你越想先来一口熟悉的。",
    "color": "#ffb319",
    "color2": "#ffed96",
    "why": "两次想重温喜欢的事，一次想试点新的。",
    "trait": "你爱去新地方，也舍不得那几样老爱好。"
  },
  "HOME": {
    "tier": "rare",
    "name": "千里见面派",
    "blurb": "说是去旅游，其实是想你了。",
    "story": "朋友问你那座城市哪里好玩，你想了半天，只记得某个人家楼下的面馆。那天面都吃完了，你俩又坐着聊了一个小时。\n有些地方，你愿意再去，只因为有个人在那儿。",
    "color": "#ff8260",
    "color2": "#ffd6bc",
    "why": "两次想留住回忆，一次想找朋友玩。",
    "trait": "你最想回去的地方，往往有你想见的人。"
  },
  "CTRL+S": {
    "tier": "secret",
    "name": "人生存档狂",
    "blurb": "连拍九张，一张都舍不得删。",
    "story": "手机提醒你有九张相似照片。第一张有人还没站好，第五张大家在憋笑，最后一张全笑倒了。你看了半天，点了取消。\n少了中间那几张，谁还记得当时为什么笑？",
    "color": "#ff7eb9",
    "color2": "#ffe0ef",
    "why": "三次都想留住当时的感受。",
    "trait": "别人挑一张最好看的，你想把每一张都存下来。"
  },
  "ALT+F4": {
    "tier": "secret",
    "name": "一键下线员",
    "blurb": "都忙完了，今晚谁也别找我。",
    "story": "你发了句「都弄好了」，对方回了个「好」。等了一会儿，手机没再响。你这才放心把热了两次的晚饭端上桌。\n你最爱听的三个字，可能是「没事了」。",
    "color": "#72e9e4",
    "color2": "#c3f8ee",
    "why": "两次照习惯来，一次想清静一会儿。",
    "trait": "早点把事忙完，晚上就能安心关掉消息。"
  }
};
export const ORDER = [
  "TAB",
  "ESC",
  "PRTSC",
  "←",
  "CAPS LOCK",
  "SPACE",
  "SHIFT",
  "ENTER",
  "CTRL+V",
  "ALT+TAB",
  "SHIFT+TAB",
  "WIN+D",
  "F5",
  "HOME",
  "CTRL+S",
  "ALT+F4"
]; // 图鉴顺序：8 基础、4 组合、2 稀有、2 隐藏
// 键名 → 图片文件名（不带扩展名）
export const ART = {
  "ALT": "alt",
  "CAPS LOCK": "caps-lock",
  "CTRL": "ctrl",
  "D": "d",
  "ENTER": "enter",
  "ESC": "esc",
  "F4": "f4",
  "F5": "f5",
  "HOME": "home",
  "←": "left",
  "PRTSC": "prtsc",
  "S": "s",
  "SHIFT": "shift",
  "SPACE": "space",
  "TAB": "tab",
  "V": "v",
  "WIN": "win"
};
// 摆位抄原站：单键居中；组合键左键偏左略低头、右键偏右略抬头。数字是 900 宽画布上的 [中心x, 中心y, 边长, 旋转弧度]
export const PLACE = { single: [450, 474, 551, 0], left: [252, 491, 484, -0.085], right: [651, 478, 493, 0.075] };
export const info = (code) => (BASE[code] ? { code, tier: "basic", ...BASE[code] } : (EXTRA[code] ? { code, ...EXTRA[code] } : null));
export const artOf = (code) => (code ? code.split("+") : []);
export const keyName = (code) => (code ? code.split("+").join(" + ") : "");
// 原站的规则：最多看三票，先认组合，认不出就取最多的那一票（同票时先出现的在前）
export function resolve(votes = []) {
  const e = votes.slice(0, 3);
  if (!e.length) return null;
  const t = (n) => e.filter((o) => o === n).length;
  if (t("PRTSC") === 3) return "CTRL+S";
  if (t("CAPS LOCK") === 2 && t("ESC")) return "ALT+F4";
  if (t("←") === 2 && t("TAB")) return "F5";
  if (t("PRTSC") === 2 && t("SPACE")) return "HOME";
  if (t("←") >= 2) return "CTRL+V";
  if (t("CAPS LOCK") === 2 && t("TAB")) return "ALT+TAB";
  if (t("SHIFT") && t("TAB")) return "SHIFT+TAB";
  if (t("ESC") && t("ENTER")) return "WIN+D";
  let best = null, n = 0;
  for (const k of e) { const c = t(k); if (c > n) { best = k; n = c; } }
  return best;
}
