// 推荐名录与「今年见过什么」：纯数据加纯函数，浏览器和 Node 里都能用，问答（src/qa.js）和签卡（src/fortune.js）共用这一份。
// 名录里每一项都是真实存在的作品；今年记录里出现过的作品和创作者一律不进候选。

// 推荐名录：每一项都是真实存在的作品。今年记录里出现过的作品和创作者，一律不进候选。
// g 是这部作品的题材和字眼，用来和今年归纳出的偏好对上（贴合度）；tier 是陌生程度（0 很多人都知道，1 听说过，2 多半没碰过）；
// near 的几项只是顺着同一支乐队、同一个作者、去过的地方往外推一步，排在最后；why 写这部作品为什么接得上。
export const CATALOG = {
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
export const keyOf = (kind) => (ALIAS.find(([k]) => kind === k) || ALIAS.find(([k]) => kind.includes(k)) || [])[1] || "";
export const norm = (s) => String(s ?? "").replace(/[\s《》“”"'·]/g, "").toLowerCase();

export const textOf = (hl) => norm([hl.title, hl.keyInfo, hl.rawData, hl.copy].join(" "));

// 今年记录里出现过的作品和创作者：作品名、歌手、乐队、作者、平台名，归一化后都收进来
export function known(a) {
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

// ---------- 特征标签 ----------
// 标签只写作品自己的事实：黑白就是黑白，长镜头就是长镜头，不因为导演是谁去推。
// F 里的键是作品名，查找时和记录里的名字一样归一化。名录里的作品做推荐候选；名录外的（今年记录里常出现的）只用来读标签。
// 推荐候选的补充：每一条都是真实存在的作品
for (const [kind, rows] of Object.entries({
  film: [
    { t: "七宗罪", c: "大卫·芬奇", y: 1995, tier: 0, g: ["城市", "雨", "罪"], why: "两个人追一桩按七宗罪设计的连环案，结尾压得人喘不过气" },
    { t: "看不见的客人", c: "奥里奥尔·保罗", y: 2016, tier: 0, g: ["城市", "密室"], why: "一场车祸之后的层层对质，每揭开一层都和上一层说的不一样" },
    { t: "控方证人", c: "比利·怀尔德", y: 1957, tier: 1, g: ["法庭", "城市"], why: "一桩杀人案的法庭戏，最后十分钟连翻两次" },
    { t: "杀人回忆", c: "奉俊昊", y: 2003, tier: 1, g: ["雨", "田野", "小城"], why: "一桩没破的连环案，越查越觉得谁都可疑" },
    { t: "沉默的羔羊", c: "乔纳森·戴米", y: 1991, tier: 0, g: ["城市", "罪"], why: "实习生和食人博士的几次对话，每场都让人不敢眨眼" },
    { t: "七武士", c: "黑泽明", y: 1954, tier: 1, g: ["村", "雨", "刀"], why: "七个武士守一个村子，三个多小时不觉得长" },
    { t: "罗马", c: "阿方索·卡隆", y: 2018, tier: 1, g: ["家", "城市", "海"], why: "一个女佣眼里的一户人家和一座城，黑白拍得像回忆" },
    { t: "辛德勒的名单", c: "史蒂文·斯皮尔伯格", y: 1993, tier: 0, g: ["战争", "历史", "人性"], why: "黑白里只有一件红衣，三个小时都忘不掉" },
    { t: "大佛普拉斯", c: "黄信尧", y: 2017, tier: 2, g: ["打工", "城市", "车"], why: "两个底层的人偷看老板的行车记录仪，旁白一路在调侃" },
    { t: "蝴蝶梦", c: "阿尔弗雷德·希区柯克", y: 1940, tier: 1, g: ["海", "家", "夜"], why: "新婚的妻子住进亡妻留下的影子里" },
    { t: "群鸟", c: "阿尔弗雷德·希区柯克", y: 1963, tier: 1, g: ["海", "鸟", "小镇"], why: "鸟一群群扑向小镇，从头到尾没人解释为什么" },
    { t: "夺魂索", c: "阿尔弗雷德·希区柯克", y: 1948, tier: 2, g: ["城市", "夜"], why: "长镜头的先声，一整场戏都藏在一个箱子里" },
    { t: "西北偏北", c: "阿尔弗雷德·希区柯克", y: 1959, tier: 1, g: ["路", "城市", "原野"], why: "被认错人的广告商一路被追，玉米地那场戏是后来所有追逐的样板" },
  ],
  music: [
    { t: "Horses", c: "Patti Smith", y: 1975, tier: 1, g: ["城市", "夜", "路"], why: "把诗念成摇滚的先声，一张专辑打开了一整代人" },
    { t: "Illmatic", c: "Nas", y: 1994, tier: 1, g: ["城市", "街", "夜"], why: "一张专辑写完一个街区的少年时代，说唱的教科书" },
    { t: "Back to Black", c: "Amy Winehouse", y: 2006, tier: 1, g: ["夜", "城市", "失恋"], why: "老唱片的味道，唱的全是心碎，越听越上头" },
  ],
  game: [
    { t: "极乐迪斯科", c: "ZA/UM", y: 2019, tier: 2, g: ["城市", "街", "侦探"], why: "一个大段文字的侦探角色扮演，每一句对白都能读出性格" },
    { t: "双人成行", c: "Hazelight", y: 2021, tier: 1, g: ["朋友", "家"], why: "两个人必须合作才能走下去，每一关换一种玩法" },
    { t: "哈迪斯", c: "Supergiant Games", y: 2020, tier: 1, g: ["夜", "路"], why: "每次重来都不一样，失败了也想马上再来一局" },
  ],
})) if (CATALOG[kind]) CATALOG[kind].push(...rows);

const F = {
  music: {
    "八匹马": ["instru", "postrock", "band", "quiet", "broad"],
    "山河水": ["instru", "ambient", "quiet", "experimental"],
    "县城记": ["folk", "band", "dialect", "street"],
    "Pink Moon": ["folk", "quiet", "lonely", "male", "guitar"],
    "Spirit of Eden": ["instru", "postrock", "ambient", "experimental", "surge"],
    "Carrie & Lowell": ["folk", "quiet", "lonely", "kin", "whisper"],
    "Unknown Pleasures": ["postpunk", "band", "cold", "drive"],
    "Funeral": ["indie", "band", "loud", "chorus", "grand"],
    "Boxer": ["indie", "band", "male", "city", "restrained"],
    "范特西": ["mandarin", "hiphop", "fast", "youth", "melody"],
    "1989": ["pop", "synth", "melody", "city", "light"],
    "U87": ["mandarin", "male", "ballad", "ktv"],
    "OK Computer": ["altrock", "band", "anxious", "experimental", "concept"],
    "Blonde": ["rnb", "ambient", "night", "whisper", "experimental"],
    "冀西南林路行": ["rock", "band", "instru", "broad", "mandarin"],
    "瓦合": ["indie", "band", "shout", "lonely", "mandarin"],
    "猎户星座": ["folk", "male", "road", "broad", "mandarin"],
    "Hounds of Love": ["artpop", "concept", "female", "surge", "night"],
    Horses: ["rock", "female", "poetry", "experimental"],
    Illmatic: ["hiphop", "fast", "city", "street"],
    "Back to Black": ["female", "soul", "retro", "night"],
    // 今年记录里常出现的
    秦皇岛: ["rock", "band", "instru", "trumpet", "city", "broad"],
    NewBoy: ["folk", "youth", "mandarin"],
    山海: ["indie", "band", "shout", "lonely", "mandarin"],
    RunningUpThatHill: ["artpop", "female", "synth", "eighties"],
    夜空中最亮的星: ["rock", "band", "mandarin", "youth", "chorus"],
    晴天: ["mandarin", "pop", "guitar", "youth"],
    成都: ["folk", "mandarin", "city"],
    平凡之路: ["folk", "mandarin", "road"],
    海阔天空: ["rock", "band", "mandarin", "chorus"],
    起风了: ["mandarin", "pop", "ballad"],
    稻香: ["mandarin", "pop", "guitar", "light"],
    告白气球: ["mandarin", "pop", "light", "love"],
    光年之外: ["mandarin", "pop", "grand"],
    富士山下: ["mandarin", "ballad", "night"],
  },
  film: {
    完美的日子: ["slow", "city", "heal", "alone"],
    海街日记: ["family", "heal", "slow", "nature"],
    驾驶我的车: ["alone", "literature", "slow"],
    刺客聂隐娘: ["longtake", "nature", "slow", "martial"],
    山河故人: ["realism", "era", "family"],
    花样年华: ["romance", "city", "slow", "ambiguous"],
    爱乐之城: ["romance", "musical", "city", "dream"],
    寻梦环游记: ["animation", "family", "musical", "heal"],
    "请回答 1988": ["family", "heal", "nostalgia", "slow"],
    漫长的季节: ["suspense", "realism", "era", "crime"],
    沙丘: ["scifi", "epic", "nature", "slow"],
    让子弹飞: ["humor", "fast", "action"],
    流浪地球: ["scifi", "epic", "home"],
    午夜巴黎: ["romance", "nostalgia", "city", "fancy"],
    迷失东京: ["alone", "city", "ambiguous", "slow"],
    七宗罪: ["suspense", "pressure", "crime", "dark"],
    看不见的客人: ["suspense", "twist", "fast", "locked"],
    控方证人: ["suspense", "twist", "court", "bw"],
    杀人回忆: ["suspense", "crime", "realism", "pressure"],
    沉默的羔羊: ["pressure", "crime", "suspense", "dark"],
    七武士: ["bw", "action", "epic", "martial"],
    罗马: ["bw", "family", "slow"],
    辛德勒的名单: ["bw", "war", "history"],
    大佛普拉斯: ["bw", "humor", "realism"],
    蝴蝶梦: ["suspense", "pressure", "bw", "gothic"],
    群鸟: ["suspense", "pressure", "disaster"],
    夺魂索: ["suspense", "longtake", "pressure", "locked"],
    西北偏北: ["suspense", "action", "fast"],
    // 今年记录里常出现的
    后窗: ["suspense", "longtake", "locked"],
    迷魂记: ["suspense", "pressure", "romance"],
    惊魂记: ["suspense", "pressure", "bw", "dark"],
    盗梦空间: ["scifi", "twist", "fast", "concept"],
    星际穿越: ["scifi", "family", "epic", "space"],
    楚门的世界: ["concept", "city", "dream"],
    肖申克的救赎: ["friend", "hope", "era"],
    千与千寻: ["animation", "fancy", "growth"],
    龙猫: ["animation", "family", "heal", "nature"],
    疯狂动物城: ["animation", "city", "comedy"],
    满江红: ["suspense", "mandarin", "twist", "fast"],
    长安三万里: ["animation", "mandarin", "history"],
  },
  game: {
    风之旅人: ["indie", "art", "quiet", "journey"],
    旺达与巨像: ["indie", "art", "alone", "journey"],
    星露谷物语: ["cozy", "farming", "heal", "pixel"],
    "塞尔达传说：王国之泪": ["open", "adventure", "freedom"],
    艾尔登法环: ["open", "souls", "darkfantasy", "alone"],
    "黑神话：悟空": ["action", "souls", "mythology"],
    "博德之门 3": ["rpg", "turn", "story", "party"],
    双影奇境: ["coop", "story", "creative"],
    只狼: ["action", "souls", "samurai"],
    极乐迪斯科: ["rpg", "text", "detective", "story"],
    双人成行: ["coop", "creative", "action"],
    哈迪斯: ["indie", "action", "fast", "roguelike"],
    // 今年记录里常出现的
    "巫师 3": ["open", "rpg", "story", "darkfantasy"],
    "赛博朋克 2077": ["open", "rpg", "scifi", "story"],
    女神异闻录5: ["rpg", "turn", "anime", "story"],
    潜水员戴夫: ["indie", "cozy", "ocean"],
    "天国：拯救 2": ["rpg", "realistic", "history"],
    "荒野大镖客：救赎 2": ["open", "story", "realistic"],
    "塞尔达传说：旷野之息": ["open", "adventure", "freedom"],
    原神: ["open", "rpg", "anime"],
    英雄联盟: ["pvp", "party"],
    王者荣耀: ["pvp", "party"],
    CS2: ["pvp", "action"],
    空洞骑士: ["indie", "souls", "art", "alone"],
  },
};
// 名录外的作品是谁做的：今年看过这个人的别的作品，这个人也算见过
const KB_CREATOR = {
  film: { 后窗: "阿尔弗雷德·希区柯克", 迷魂记: "阿尔弗雷德·希区柯克", 惊魂记: "阿尔弗雷德·希区柯克", 盗梦空间: "克里斯托弗·诺兰", 星际穿越: "克里斯托弗·诺兰", 楚门的世界: "彼得·威尔", 肖申克的救赎: "弗兰克·德拉邦特", 千与千寻: "宫崎骏", 龙猫: "宫崎骏", 疯狂动物城: "迪士尼", 满江红: "张艺谋", 长安三万里: "追光动画" },
  music: { 秦皇岛: "万能青年旅店", NewBoy: "朴树", 山海: "草东没有派对", RunningUpThatHill: "Kate Bush", 夜空中最亮的星: "逃跑计划", 晴天: "周杰伦", 成都: "赵雷", 平凡之路: "朴树", 海阔天空: "Beyond", 起风了: "买辣椒也用券", 稻香: "周杰伦", 告白气球: "周杰伦", 光年之外: "邓紫棋", 富士山下: "陈奕迅" },
  game: { "巫师 3": "CD Projekt Red", "赛博朋克 2077": "CD Projekt Red", 女神异闻录5: "Atlus", 潜水员戴夫: "Mintrocket", "天国：拯救 2": "Warhorse Studios", "荒野大镖客：救赎 2": "Rockstar Games", "塞尔达传说：旷野之息": "任天堂", 原神: "米哈游", 英雄联盟: "Riot Games", 王者荣耀: "腾讯", CS2: "Valve", 空洞骑士: "Team Cherry" },
};

// 标签怎么说：l 是选项和理由里的说法，p 是人格卡上的称号
export const TAGS = {
  music: {
    instru: ["没有人声的器乐", "没有人声也听得入迷"], postrock: ["后摇的长路", "一首十分钟起步"], band: ["乐队", "乐队常驻"], quiet: ["越安静越好", "把音量调到最小"],
    broad: ["一耳朵就到远方", "耳机里的远行者"], ambient: ["氛围", "住在混响里"], experimental: ["实验", "偏要听点怪的"], folk: ["民谣和木吉他", "木吉他党"], dialect: ["方言歌", "方言歌爱好者"],
    street: ["市井气", "专听街头巷尾"], lonely: ["孤独", "一个人也听得响亮"], male: ["男声", "低音男声党"], female: ["女声", "女声党"], kin: ["写给家人", "被亲情的歌击中"],
    whisper: ["耳语般的唱", "耳语唱法爱好者"], postpunk: ["后朋克", "冷冷的鼓点"], cold: ["冷", "越冷越好"], drive: ["一路往前赶的鼓点", "鼓点不能停"], indie: ["独立摇滚", "独立摇滚常客"],
    loud: ["热烈", "越大声越好"], chorus: ["大合唱", "副歌要一起唱"], grand: ["宏大的编排", "编曲越满越好"], city: ["城市", "通勤歌单"], restrained: ["克制", "克制的表达"],
    mandarin: ["华语", "华语歌常驻"], hiphop: ["说唱", "押韵爱好者"], fast: ["节奏快", "BPM 越高越好"], youth: ["青春", "青春纪念册"], melody: ["旋律", "旋律优先"], pop: ["流行", "流行不可耻"],
    synth: ["合成器", "合成器味儿"], light: ["轻快", "走路带风"], ballad: ["抒情慢歌", "慢歌唱到心里"], ktv: ["KTV 必点", "KTV 麦霸"], altrock: ["另类摇滚", "另类摇滚常客"],
    anxious: ["把焦虑唱出来", "焦虑有处安放"], concept: ["整张概念专辑", "专辑要整张听"], artpop: ["艺术流行", "艺术流行观众"], surge: ["从安静到轰鸣", "等着轰鸣那一刻"], night: ["夜晚", "夜猫子歌单"],
    rnb: ["R&B", "R&B 舒适区"], guitar: ["木吉他", "木吉他党"], shout: ["喊出来的歌", "要跟着喊的那种"], road: ["在路上", "路上必听"], rock: ["摇滚", "失真吉他爱好者"],
    trumpet: ["小号一响", "小号一响就起身"], eighties: ["80 年代", "80 年代合成器"], retro: ["复古", "老唱片的味道"], soul: ["灵魂乐", "灵魂乐爱好者"], poetry: ["把诗唱成歌", "诗与歌不分家"], love: ["写爱情的", "情歌爱好者"],
  },
  film: {
    suspense: ["悬念留到最后", "悬念猎手"], pressure: ["心理压迫感", "越压越上头"], bw: ["黑白光影", "黑白片常客"], longtake: ["长镜头", "一个镜头也不快进"], twist: ["反转", "就等一个反转"],
    slow: ["慢慢过的一天", "慢节奏选手"], heal: ["治愈", "被治愈型观众"], family: ["一家人的事", "家庭剧常客"], romance: ["爱情", "爱情片常客"], scifi: ["科幻", "想住进未来的人"],
    epic: ["史诗和大场面", "大场面爱好者"], humor: ["黑色幽默", "黑色幽默同好"], fast: ["节奏快", "不许拖沓"], realism: ["现实里的事", "爱看真事"], era: ["时代变迁", "时代剧观众"],
    city: ["都市夜晚", "都市夜行人"], alone: ["孤独", "孤独片常客"], animation: ["动画", "动画片没够"], musical: ["音乐和歌舞", "歌舞片爱好者"], crime: ["犯罪和侦探", "侦探片常客"],
    nature: ["自然和风景", "风景党"], nostalgia: ["怀旧", "怀旧党"], action: ["动作", "动作片爱好者"], war: ["战争", "战争片观众"], dark: ["黑暗", "越黑越好"], gothic: ["哥特老宅", "哥特爱好者"],
    disaster: ["灾难", "灾难片观众"], road: ["公路和远方", "公路片常客"], literature: ["文学改编", "原著党"], ambiguous: ["什么都没说出口", "暧昧留白爱好者"], dream: ["梦想", "追梦故事观众"],
    home: ["家园", "家园叙事爱好者"], comedy: ["好笑", "笑出声的那种"], history: ["历史", "历史片观众"], martial: ["武侠和刀剑", "刀剑爱好者"], fancy: ["奇幻", "奇幻世界住民"],
    growth: ["成长", "成长故事观众"], space: ["太空", "太空歌剧观众"], court: ["法庭", "法庭戏爱好者"], locked: ["密闭空间", "密室爱好者"], concept: ["一个点子撑到底", "高概念爱好者"],
    friend: ["朋友", "伙伴故事观众"], hope: ["希望", "相信会好的人"], mandarin: ["华语", "华语片常客"],
  },
  game: {
    open: ["开放世界", "地图边缘也要走一趟"], rpg: ["角色扮演", "剧情党"], souls: ["魂类高难", "受苦爱好者"], action: ["动作", "手速党"], cozy: ["治愈经营", "种田养生派"],
    indie: ["独立小品", "独立游戏淘金者"], coop: ["双人合作", "开黑搭子"], pvp: ["竞技对抗", "排位选手"], story: ["剧情", "走路都要看剧情"], puzzle: ["解谜", "解谜爱好者"],
    sandbox: ["沙盒自由", "沙盒造物主"], art: ["艺术感", "游戏美术党"], horror: ["恐怖惊悚", "越吓越要看"], turn: ["回合制", "回合制拥护者"], realistic: ["写实", "拟真爱好者"],
    history: ["历史", "历史考据党"], darkfantasy: ["黑暗奇幻", "黑暗奇幻爱好者"], scifi: ["科幻", "科幻游戏迷"], party: ["组队冒险", "组队冒险家"], journey: ["一段旅程", "两个小时的旅程"],
    pixel: ["像素", "像素爱好者"], roguelike: ["每次重来都不一样", "再来一局党"], farming: ["种田", "种田党"], samurai: ["武士和刀", "武士刀爱好者"], mythology: ["神话", "神话考古党"],
    anime: ["二次元", "二次元浓度高"], text: ["大段文字", "文字冒险党"], detective: ["侦探", "侦探游戏爱好者"], ocean: ["海洋", "潜水爱好者"], creative: ["脑洞", "脑洞越大越好"],
    adventure: ["探索和冒险", "探索爱好者"], freedom: ["自由", "想干嘛就干嘛"], heal: ["治愈", "养生玩家"], quiet: ["安静", "安静的游戏"], alone: ["一个人玩", "单人玩家"],
  },
};

const base = (s) => norm(s).split(/[：:（(\-—–]/)[0];
const FK = Object.fromEntries(Object.entries(F).map(([kind, map]) => [kind, Object.fromEntries(Object.entries(map).map(([t, tags]) => [norm(t), tags]))]));
const KC = Object.fromEntries(Object.entries(KB_CREATOR).map(([kind, map]) => [kind, Object.fromEntries(Object.entries(map).map(([t, c]) => [norm(t), c]))]));

// 这部作品有哪些特征标签。名字对不上时，只认一方是另一方的主标题（「巫师 3：狂猎」对「巫师 3」），短的太短就不认
export function tagsOf(kind, title) {
  const map = FK[kind];
  const k = norm(title), b = base(title);
  if (!map || b.length < 2) return null;
  if (map[k]) return map[k];
  if (map[b]) return map[b];
  const hit = Object.keys(map).find((key) => {
    const kb = key.split(/[：:（(\-—–]/)[0];
    return kb !== b && Math.min(kb.length, b.length) >= Math.max(2, Math.round(Math.max(kb.length, b.length) * 0.6)) && (kb.startsWith(b) || b.startsWith(kb));
  });
  return hit ? map[hit] : null;
}
export const kbCreator = (kind, title) => KC[kind]?.[base(title)] || KC[kind]?.[norm(title)] || "";

// 今年见过什么：作品名、创作者之外，今年看过名录外某个人的作品，这个人的别的作品也算见过
export function knownAll(a) {
  const seen = known(a);
  for (const kind of Object.keys(KC)) for (const t of seen.titles) {
    const c = KC[kind][t] || KC[kind][base(t)];
    if (c) seen.creators.add(norm(c));
  }
  return seen;
}
