// 末位签卡「猜你喜欢」：按今年归纳出的偏好，推荐今年记录里没出现过、你大概率不知道的真实作品。
// 仪式、候选顺序、本轮开启的互动项，都由这一次生成的种子决定；同一次生成里不变。
// 后端接口没有变，所以推荐名录写在前端。每一条推荐都以你今年的一条偏好作依据（basis 是亮点 id）。
import { state } from "./store.js";
import { h } from "./util.js";
import { seeded, pick, shuffle, rollSeed } from "./motion.js";
import { tastes } from "./profile.js";
import { DEMO_RECOMMENDATION } from "../shared/demo-data.js";

// 推荐名录：每一项都是真实存在的作品。今年记录里出现过的作品和创作者，一律不进候选。
// g 是这部作品的题材和字眼，用来和今年归纳出的偏好对上（贴合度）；tier 是陌生程度（0 很多人都知道，1 听说过，2 多半没碰过）；
// near 的几项只是顺着同一支乐队、同一个作者、去过的地方往外推一步，排在最后；why 写这部作品为什么接得上。
const CATALOG = {
  music: [
    { t: "八匹马", c: "惘闻", y: 2014, tier: 2, g: ["器乐", "路", "山", "海", "夜", "乐队", "远方"], why: "一张几乎没有人声的器乐专辑，一首就是一段长途" },
    { t: "山河水", c: "窦唯", y: 1998, tier: 1, g: ["山", "河", "安静", "器乐", "风"], why: "人声漂在山水和市井声上面，整张很静" },
    { t: "县城记", c: "五条人", y: 2009, tier: 2, g: ["海", "日常", "乐队", "小城"], why: "用海丰话唱小城的路、海和人事" },
    { t: "Pink Moon", c: "Nick Drake", y: 1972, tier: 1, g: ["夜", "一个人", "孤独", "安静", "月亮"], why: "深夜一个人录的民谣，只有木吉他和很低的人声" },
    { t: "Spirit of Eden", c: "Talk Talk", y: 1988, tier: 2, g: ["器乐", "夜", "海", "安静"], why: "整张像潮水，安静很久之后忽然涌起来" },
    { t: "Carrie & Lowell", c: "Sufjan Stevens", y: 2015, tier: 2, g: ["一个人", "母亲", "孤独", "安静", "冬"], why: "写给去世的母亲，声音轻得像耳语" },
    { t: "Unknown Pleasures", c: "Joy Division", y: 1979, tier: 1, g: ["孤独", "夜", "城市", "乐队"], why: "在很冷的城市里录出的第一张，鼓点一直往前赶" },
    { t: "Funeral", c: "Arcade Fire", y: 2004, tier: 2, g: ["家", "冬", "乐队", "街"], why: "一张关于家和小镇冬天的专辑，越听越响" },
    { t: "Boxer", c: "The National", y: 2007, tier: 1, g: ["城市", "夜", "上班", "乐队"], why: "唱成年人在城市里的日子，鼓点像走路" },
    { t: "范特西", c: "周杰伦", y: 2001, tier: 0, g: ["华语", "说唱", "青春"], why: "华语流行里绕不过的一张，一张里换了好几种曲风" },
    { t: "1989", c: "Taylor Swift", y: 2014, tier: 0, g: ["流行", "城市", "夜"], why: "她转向流行的那一张，几乎每首都在写城市里的夜晚" },
    { t: "U87", c: "陈奕迅", y: 2005, tier: 0, g: ["华语", "夜", "城市"], why: "《夕阳无限好》就收在这张里" },
    { t: "OK Computer", c: "Radiohead", y: 1997, tier: 1, g: ["乐队", "城市", "上班", "焦虑"], why: "把上班和城市里的焦虑写成了歌" },
    { t: "Blonde", c: "Frank Ocean", y: 2016, tier: 1, g: ["夜", "海", "一个人", "安静"], why: "一张适合夜里一个人听的专辑，很多段像自言自语" },
    { t: "冀西南林路行", c: "万能青年旅店", y: 2020, near: 1, tier: 1, g: ["路", "山", "乐队", "河北"], why: "把太行山里的路和乐队的声音拉得更长" },
    { t: "瓦合", c: "草东没有派对", y: 2023, near: 1, tier: 1, g: ["乐队", "一个人", "孤独", "城市"], why: "隔了七年再出来，唱的还是过不去的日常" },
    { t: "猎户星座", c: "朴树", y: 2017, near: 1, tier: 1, g: ["夜", "星", "路", "风"], why: "中年之后写的一张，歌里还是路上的风" },
    { t: "Hounds of Love", c: "Kate Bush", y: 1985, near: 1, tier: 1, g: ["山", "夜", "海", "器乐"], why: "上半张是单曲，下半张连成一组关于水和夜的组曲" },
  ],
  film: [
    { t: "完美的日子", c: "维姆·文德斯", y: 2023, tier: 2, g: ["一个人", "日常", "树", "城市", "安静"], why: "一个人把每天过成同一种样子，看完会很想慢下来" },
    { t: "海街日记", c: "是枝裕和", y: 2015, tier: 2, g: ["海", "家", "日常", "夏"], why: "四姐妹在一栋老房子里的四季，梅酒和海边" },
    { t: "驾驶我的车", c: "滨口龙介", y: 2021, tier: 2, g: ["路", "一个人", "孤独", "冬", "城市"], why: "一个人开着车，在排练里慢慢把悲伤说完" },
    { t: "刺客聂隐娘", c: "侯孝贤", y: 2015, tier: 2, g: ["山", "风", "安静", "远方"], why: "大量长镜头里的风、纱和山，几乎不催你" },
    { t: "山河故人", c: "贾樟柯", y: 2015, tier: 2, g: ["山", "河", "路", "离开", "家"], why: "三个年代，从山西小城一路走远" },
    { t: "花样年华", c: "王家卫", y: 2000, tier: 0, g: ["城市", "夜", "一个人", "孤独"], why: "两个人在窄楼道和雨夜里，什么都没说出口" },
    { t: "爱乐之城", c: "达米恩·查泽雷", y: 2016, tier: 0, g: ["城市", "夜"], why: "一首歌唱完一座城市的傍晚" },
    { t: "寻梦环游记", c: "皮克斯", y: 2017, tier: 0, g: ["母亲", "父亲", "家人"], why: "一部关于记得家里人的动画片" },
    { t: "请回答 1988", c: "申元浩", y: 2015, tier: 0, g: ["朋友", "邻居", "日常", "冬"], why: "一条巷子里的几家人，冬天看着最暖" },
    { t: "漫长的季节", c: "辛爽", y: 2023, tier: 1, g: ["秋", "日常", "工厂", "离开"], why: "东北小城里一桩旧案，三个中年人各自过不去" },
    { t: "沙丘", c: "丹尼斯·维伦纽瓦", y: 2021, tier: 0, g: ["沙漠", "远方", "原野"], why: "把一整片沙漠拍得像另一种海" },
    { t: "让子弹飞", c: "姜文", y: 2010, tier: 0, g: ["华语"], why: "台词一句接一句，节奏很快" },
    { t: "流浪地球", c: "郭帆", y: 2019, tier: 0, g: ["华语", "远方", "家"], why: "带着地球去远方的国产科幻" },
    { t: "午夜巴黎", c: "伍迪·艾伦", y: 2011, near: 1, on: "巴黎", p: "在巴黎的街上逛过", tier: 0, g: ["城市", "夜", "街"], why: "整夜都在巴黎的街上，一路走回不同的年代" },
    { t: "迷失东京", c: "索菲亚·科波拉", y: 2003, near: 1, on: "东京", p: "在东京的夜里走过", tier: 0, g: ["城市", "夜", "一个人", "失眠"], why: "两个睡不着的人在东京的深夜遇见" },
  ],
  game: [
    { t: "风之旅人", c: "thatgamecompany", y: 2012, tier: 2, g: ["沙漠", "路", "远方", "安静", "一个人"], why: "一路往地平线尽头的山走，两个小时，没有一句台词" },
    { t: "旺达与巨像", c: "Team Ico", y: 2005, tier: 2, g: ["原野", "一个人", "远方", "安静"], why: "一个人骑马穿过荒原，去找一座座巨像" },
    { t: "星露谷物语", c: "ConcernedApe", y: 2016, tier: 1, g: ["日常", "春天", "朋友", "安静"], why: "种地、钓鱼、和镇上的人慢慢熟起来" },
    { t: "塞尔达传说：王国之泪", c: "任天堂", y: 2023, tier: 0, g: ["原野", "远方", "路", "山"], why: "整片原野都可以走，很多风景在地图边上" },
    { t: "艾尔登法环", c: "FromSoftware", y: 2022, tier: 0, g: ["原野", "远方", "孤独"], why: "一个人在很大的原野里找路" },
    { t: "黑神话：悟空", c: "游戏科学", y: 2024, tier: 0, g: ["山", "路", "华语"], why: "沿着西游记的路，一路打过去" },
    { t: "博德之门 3", c: "拉瑞安工作室", y: 2023, tier: 0, g: ["朋友", "远方"], why: "一支队伍一路走远，每个人都有自己的事" },
    { t: "双影奇境", c: "Hazelight", y: 2025, tier: 1, g: ["朋友", "路"], why: "两个人一起走完的一段路，必须合作" },
    { t: "只狼：影逝二度", c: "FromSoftware", y: 2019, tier: 0, g: ["一个人", "原野", "秋"], why: "一个人在芦苇和枫叶里跟人过招" },
  ],
  read: [
    { t: "扫地出门", c: "马修·德斯蒙德", y: 2018, tier: 1, g: ["城市", "街", "打工", "日常"], why: "写房子，也写被房子赶出去的人" },
    { t: "过渡劳动", c: "孙萍", y: 2024, tier: 2, g: ["打工", "上班", "城市", "日常"], why: "一个学者跟着外卖骑手做了很久调查，写平台怎样派单" },
    { t: "岂不怀归：三和青年调查", c: "田丰 · 林凯玄", y: 2020, tier: 2, g: ["打工", "城市", "日常", "街"], why: "两个社会学者写深圳三和靠日结过活的年轻人" },
    { t: "毫无意义的工作", c: "大卫·格雷伯", y: 2018, tier: 1, g: ["上班", "打工", "公司"], why: "把没意义的活写透了，读完会想自己每天在忙什么" },
    { t: "瓦尔登湖", c: "梭罗", y: 1854, tier: 1, g: ["湖", "安静", "一个人", "日常"], why: "一个人在湖边住了两年，把每一天记下来" },
    { t: "一个人的朝圣", c: "蕾秋·乔伊斯", y: 2012, tier: 1, g: ["一个人", "路", "远方", "家"], why: "一个人走了很远去见老同事，走着走着想起一辈子" },
    { t: "夜航西飞", c: "柏瑞尔·马卡姆", y: 1942, tier: 2, g: ["夜", "天空", "一个人", "远方"], why: "一个女人在非洲当飞行员的年代记" },
    { t: "冬牧场", c: "李娟", y: 2012, tier: 2, g: ["冬", "雪", "原野", "日常", "安静"], why: "跟着哈萨克一家在冬窝子过冬，写得很慢" },
    { t: "我的阿勒泰", c: "李娟", y: 2010, tier: 2, g: ["山", "原野", "风", "日常"], why: "在北疆的牧场和小卖部之间过日子，写得很轻" },
    { t: "置身事内", c: "兰小欢", y: 2021, tier: 0, g: ["城市", "上班"], why: "讲地方政府怎样花钱、怎样做事，例子都是身边的事" },
    { t: "命运", c: "蔡崇达", y: 2022, tier: 1, g: ["海", "家", "母亲", "小城"], why: "一个人回望海边小镇上一家几代人的日子" },
    { t: "我的二本学生", c: "黄灯", y: 2020, tier: 1, g: ["打工", "上班", "日常", "年轻人"], why: "一位老师写自己教过的普通大学生，毕业以后去了哪里" },
    { t: "把自己作为方法", c: "项飙 · 吴琦", y: 2020, tier: 1, g: ["日常", "城市", "上班"], why: "两个人聊出来的书，聊普通人怎样看自己的位置" },
    { t: "额尔古纳河右岸", c: "迟子建", y: 2005, tier: 1, g: ["山", "河", "雪", "风", "原野"], why: "鄂温克人的一年四季，都在山、河和驯鹿之间" },
    { t: "克拉拉与太阳", c: "石黑一雄", y: 2021, tier: 1, g: ["孤独", "阳光", "一个人", "安静"], why: "从一个机器人的眼睛看人，很安静也很孤独" },
    { t: "活着", c: "余华", y: 1993, tier: 0, g: ["家", "日常", "土地"], why: "一个人和一头牛，把一辈子讲完" },
    { t: "百年孤独", c: "加西亚·马尔克斯", y: 1967, tier: 0, g: ["孤独", "家", "雨"], why: "一家人几代人的孤独，写成了一个小镇" },
    { t: "许三观卖血记", c: "余华", y: 1995, near: 1, tier: 1, g: ["家", "日常", "父亲"], why: "一个父亲靠着卖血撑起一个家" },
    { t: "球状闪电", c: "刘慈欣", y: 2004, near: 1, tier: 1, g: ["夜", "天空", "远方"], why: "从一个少年看见球状闪电的那个生日晚上写起" },
    { t: "挪威的森林", c: "村上春树", y: 1987, near: 1, tier: 1, g: ["孤独", "夜", "一个人", "秋"], why: "年轻人之间的孤独和想念，适合安静的晚上读" },
  ],
  sport: [
    { t: "天生就会跑", c: "克里斯托弗·麦克杜格尔", y: 2009, tier: 2, g: ["跑步", "山", "原野", "远方"], why: "跟着墨西哥山里最能跑的一族人，重新想人为什么跑步" },
    { t: "长跑者的寂寞", c: "托尼·理查德森", y: 1962, tier: 2, g: ["跑步", "孤独", "一个人"], why: "一个少年在晨跑里把一辈子想了一遍" },
    { t: "京都马拉松", c: "每年 2 月", y: null, nq: 1, tier: 2, g: ["跑步", "冬", "城市", "远方"], why: "二月绕着古寺和河岸跑，不少人拿它当第一场全马" },
    { t: "我，刀枪不入", c: "大卫·戈金斯", y: 2018, tier: 2, g: ["跑步", "一个人", "极限"], why: "一个把自己逼到极限的跑者，写自己怎样熬" },
    { t: "当我谈跑步时我谈些什么", c: "村上春树", y: 2007, tier: 1, g: ["跑步", "孤独", "日常", "一个人"], why: "一个作家写了三十年跑步，写的都是跑步时想到的事" },
    { t: "鞋狗", c: "菲尔·奈特", y: 2016, tier: 1, g: ["跑步", "创业"], why: "耐克创始人回忆创业，从卖跑鞋开始" },
    { t: "徒手攀岩", c: "金国威 · 瓦沙瑞莉", y: 2018, tier: 1, g: ["山", "一个人", "极限", "远方"], why: "一个人不挂绳子爬上酋长岩" },
    { t: "最后的舞步", c: "ESPN", y: 2020, tier: 0, g: ["篮球"], why: "乔丹和公牛最后一个赛季的纪录片" },
    { t: "柏林马拉松", c: "每年 9 月", y: null, nq: 1, near: 1, on: "马拉松", p: "跑过半马", tier: 1, g: ["跑步", "城市", "远方"], why: "九月天凉、赛道很平，适合跑第一场全马" },
  ],
  travel: [
    { t: "禅与摩托车维修艺术", c: "罗伯特·波西格", y: 1974, tier: 1, g: ["路", "山", "一个人", "远方", "孤独"], why: "父子俩骑摩托横穿美国，一路都在想怎样把日子过好" },
    { t: "失落的卫星", c: "刘子超", y: 2020, tier: 2, g: ["远方", "山", "路", "一个人", "河"], why: "一个人在中亚走了很久，写那些没有游客的城" },
    { t: "巴塔哥尼亚高原上", c: "布鲁斯·查特文", y: 1977, tier: 2, g: ["远方", "路", "孤独", "高原"], why: "从一片荒原走到另一片，边走边打听别人的故事" },
    { t: "在路上", c: "杰克·凯鲁亚克", y: 1957, tier: 1, g: ["路", "远方", "夜", "朋友"], why: "一代人开着车在美国来回走的那本书" },
    { t: "看不见的城市", c: "伊塔洛·卡尔维诺", y: 1972, tier: 1, g: ["城市", "想象"], why: "马可·波罗向忽必烈描述一座座并不存在的城" },
    { t: "撒哈拉的故事", c: "三毛", y: 1976, tier: 1, g: ["沙漠", "远方", "日常", "一个人"], why: "把家安到沙漠里的日子，写得像就住在隔壁" },
    { t: "爱在黎明破晓前", c: "理查德·林克莱特", y: 1995, tier: 1, g: ["夜", "路", "陌生人", "城市"], why: "两个人在一座城市里走了一整夜，只说话" },
  ],
  health: [
    { t: "我们为什么要睡觉", c: "马修·沃克", y: 2017, tier: 1, g: ["睡觉", "夜"], why: "把睡觉这件事讲清楚的一本，看完会想早点睡" },
    { t: "睡眠革命", c: "尼克·利特尔黑尔斯", y: 2016, tier: 1, g: ["睡觉", "日常"], why: "按九十分钟一觉来安排作息" },
    { t: "运动改造大脑", c: "约翰·瑞迪", y: 2008, tier: 1, g: ["跑步", "健身", "走路"], why: "讲运动怎样改变情绪和注意力" },
  ],
  spend: [
    { t: "金钱心理学", c: "摩根·豪泽尔", y: 2020, tier: 1, g: ["花钱", "日常"], why: "讲人和钱的关系，道理都在日常里" },
    { t: "工作、消费主义和新穷人", c: "齐格蒙特·鲍曼", y: 2007, tier: 1, g: ["花钱", "上班", "打工"], why: "讲「买了才算过得好」这件事是怎么来的" },
    { t: "纳瓦尔宝典", c: "埃里克·乔根森", y: 2020, tier: 1, g: ["花钱", "上班"], why: "一个人谈钱、工作和判断力的合集" },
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
// 签卡上每行的小标签：这一类往哪边走
const SUFFIX = { music: "下一张", film: "下一部", game: "下一款", read: "下一本", sport: "再远一点", travel: "下一站", health: "多懂一点", spend: "换个角度" };
// 归纳不出偏好时，理由里只写一句这一类的习惯
const FALLBACK = { music: "耳机一直没摘", film: "一直有片在看", game: "手上有游戏在打", read: "一直有书在读", sport: "一直在动", travel: "一直在路上", health: "在意睡得好不好", spend: "在意钱花在哪" };

const RITUALS = ["draw", "scratch", "shake"];
const PAPERS = [
  { paper: "#F3EEE4", ink: "#1B1A18" },
  { paper: "#F4EFE4", ink: "#171717" },
  { paper: "#15161A", ink: "#F4F1EA" },
  { paper: "#E9E2D3", ink: "#201D1A" },
];

const textOf = (hl) => norm([hl.title, hl.keyInfo, hl.rawData, hl.copy].join(" "));

// 今年记录里出现过的作品和创作者：作品名、歌手、乐队、作者、平台名，归一化后都收进来
function known(a) {
  const titles = new Set(), creators = new Set();
  const add = (set, s) => {
    const n = norm(s);
    if (n.length >= 2 && n.length <= 30) set.add(n);
  };
  const quoted = (s) => {
    for (const m of String(s ?? "").matchAll(/《([^》]{1,30})》/g)) add(titles, m[1]);
  };
  for (const it of a.items || []) {
    if (!it) continue;
    add(creators, it.platform);
    for (const s of it.topSongs || []) [add(titles, s.title), add(creators, s.artist)];
    for (const s of it.books || []) [add(titles, s.title), add(creators, s.author)];
    quoted(`${it.summary || ""} ${it.subject || ""}`);
    for (const f of it.facts || []) {
      quoted([f?.label, f?.value, f?.raw].filter(Boolean).join(" "));
      const v = String(f?.value ?? "").trim();
      if (/歌手|艺人|乐队|演唱|作者|作家|导演/.test(String(f?.label ?? ""))) add(creators, v);
      const m = /^《[^》]+》\s*[·\-—]?\s*(.+)$/.exec(v);
      if (m) add(creators, m[1]);
    }
    for (const x of it.items || []) {
      quoted(x?.label);
      if (x?.sub) [add(titles, x.label), add(creators, x.sub)];
    }
  }
  for (const hl of a.highlights || []) if (hl) quoted([hl.title, hl.keyInfo, hl.rawData, hl.copy].join(" "));
  for (const c of a.connections || []) quoted(`${c?.title || ""} ${c?.detail || ""}`);
  // 名录里同一个人的另一部只要今年出现过，本人也算见过：他的别的作品同样不推
  for (const list of Object.values(CATALOG)) for (const e of list) if (titles.has(norm(e.t))) for (const c of String(e.c).split(/\s*[·•、&/]\s*/)) add(creators, c);
  return { titles, creators };
}
// 「项飙 · 吴琦」「Kate Bush」这种名字，整体或者其中一段在今年的记录里出现过，都算见过
const creatorSeen = (c, seen, whole) => seen.creators.has(norm(c)) || String(c).split(/\s*[·•、&/]\s*|\s+和\s+|\s+与\s+/).map(norm).some((p) => p.length >= 2 && whole.includes(p));

// 每一类推荐借哪几条偏好来说理由，第一个是主心骨：音乐看偏爱的气质，书看绕回去的那本，出行看是不是一个人上路，运动看节奏
const FIT = { music: ["mood", "voice"], film: ["mood", "again"], game: ["mood"], read: ["again", "mood"], sport: ["rhythm", "solo"], travel: ["solo", "mood"], health: ["rhythm"], spend: ["rhythm"] };

// 真实链路：候选先过排除，再按「贴合度 × 陌生度」排，取前三。
// 贴合度：借得到的偏好里，有几个字眼出现在这部作品的题材里；陌生度：它离你今年的记录有多远（顺着你已有的往外推的那几项最近）
function fromCatalog(key, { mine, all, whole, seen, tastes, r }) {
  const list = CATALOG[key];
  if (!list) return [];
  const live = list.filter((e) => !seen.titles.has(norm(e.t)) && !whole.includes(norm(e.t)) && !(e.nq || creatorSeen(e.c, seen, whole)));
  const idsOf = (rows) => rows.map((x) => x.id);
  const scored = live.map((e) => {
    const g = e.g || [];
    const fit = tastes
      .filter((t) => FIT[key].includes(t.key))
      .map((t) => ({ t, words: t.tags.filter((w) => g.includes(w)), lead: FIT[key][0] === t.key }))
      .filter((x) => x.words.length)
      .sort((x, y) => y.words.length + 0.5 * Number(y.lead) - (x.words.length + 0.5 * Number(x.lead)))[0];
    const push = Boolean(e.near && whole.includes(norm(e.on))); // 今年去过它顺着推的那个地方
    let basis = push ? idsOf(mine.filter((x) => textOf(x).includes(norm(e.on)))) : [];
    if (!basis.length && !push && fit) basis = idsOf(all.filter((x) => fit.t.evidence.includes(x.id))); // 偏好可能是别的类别读出来的，依据就写那条亮点
    if (!basis.length) basis = mine.length ? [pick(Math.floor(r() * 1e9), mine).id] : idsOf(all.slice(0, 1));
    const full = fit ? (fit.t.key === "mood" ? `偏爱${fit.words.slice(0, 2).join("、")}的字眼` : fit.t.pref) : FALLBACK[key];
    const work = e.nq ? e.t : `《${e.t.split(/[：:]/)[0]}》`; // 理由里只写主书名，副标题在下面一行看得见
    // 四组以上时理由只显示一行（约 28 个汉字宽）：第一句放不下，偏好就换成更短的说法，落点那半句不丢
    const wide = (t) => [...t].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0);
    const short = !push && wide(`因为你今年${full}，给你${work}。`) > 28;
    const pref = push ? e.p : short ? (fit?.t.key === "mood" ? `偏爱${fit.words[0]}的字眼` : fit?.t.prefS || FALLBACK[key]) : full;
    return {
      title: e.t, creator: e.c, year: e.y ?? null, pref, basis,
      reason: `因为你今年${pref}，给你${work}。${e.why}。`,
      score: (0.2 + 0.8 * Math.min(1, (fit?.words.length || 0) / 2)) * (e.near ? 0.2 : [0.5, 0.75, 1][e.tier ?? 1]),
    };
  });
  // 同一组里三条尽量别拿同一条偏好当理由：前面用过的偏好，后面的分数打个折
  const ranked = shuffle(scored, r).sort((x, y) => y.score - x.score);
  const picks = [], times = new Map();
  while (picks.length < 3 && picks.length < ranked.length) {
    let best = null, bestScore = -1;
    for (const c of ranked) {
      if (picks.includes(c)) continue;
      const s = c.score * Math.pow(0.85, times.get(c.pref) || 0);
      if (s > bestScore) [best, bestScore] = [c, s];
    }
    picks.push(best);
    times.set(best.pref, (times.get(best.pref) || 0) + 1);
  }
  return picks.map(({ score, pref, ...e }) => e);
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

  const all = (Array.isArray(a.highlights) ? a.highlights : []).filter((x) => x && x.include !== false && x.id);
  const whole = norm(JSON.stringify(a.highlights || []) + JSON.stringify(a.items || []) + JSON.stringify(a.connections || []) + JSON.stringify(a.timeline || []));
  const seen = known(a);
  const likes = tastes(a);
  const used = new Set(), done = new Set(), groups = [];
  const kindOf = (x) => String(x.category || "其他").slice(0, 12);
  for (const hl of hls) {
    const kind = kindOf(hl), key = keyOf(kind);
    if (!key || done.has(key)) continue; // 名录里没有的类别不推荐；几个叫法指向同一份名录的只出一组
    done.add(key);
    const mine = all.filter((x) => keyOf(kindOf(x)) === key);
    const pool = plan?.demo
      ? (DEMO_RECOMMENDATION[kind] || []).filter((e) => e.basis.every((id) => mine.some((x) => x.id === id)) && !seen.titles.has(norm(e.title)) && !creatorSeen(e.creator, seen, whole))
      : fromCatalog(key, { mine, all, whole, seen, tastes: likes, r });
    // 同一部作品不在两组里出现两次；一组最多三条
    const candidates = pool.filter((e) => !used.has(norm(e.title))).slice(0, 3);
    if (!candidates.length) continue; // 这个类别没有合适的推荐，就明确留空
    candidates.forEach((e) => used.add(norm(e.title)));
    groups.push({ kind: `${kind} · ${SUFFIX[key]}`, candidates, current: Math.floor(r() * candidates.length) });
  }

  const accents = [...new Set(cards.map((c) => c.palette?.accent).filter((x) => /^#[0-9a-f]{6}$/i.test(x || "")))];
  const no = cards.reduce((m, c) => Math.max(m, Number(/^c(\d+)$/.exec(c.id || "")?.[1]) || 0), 0) + 1;
  return {
    id: keep?.id || `c${no}`,
    layout: "fortune",
    chapter: "往前一步",
    eyebrow: "猜你喜欢",
    title: "这些，你还没遇见过。",
    seed,
    ritual,
    signature,
    interactions,
    groups,
    motif: ["dots", "grid", "rules"][Math.floor(seeded(seed ^ 0x77)() * 3)],
    palette: { ...PAPERS[Math.floor(seeded(seed ^ 0x2f6e)() * PAPERS.length)], accent: accents.length ? pick(seed ^ 0x33, accents) : "#D8402C" },
    source: hls.map((x) => x.id),
    sourceLabel: likes.length ? `你今年的 ${likes.length} 条偏好，往外走了一步` : "你今年的记录，往外走了一步",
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
