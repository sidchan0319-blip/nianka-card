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

// ---------- 来年三签的候选：一首单曲、一部电影、一款游戏 ----------
// k：听它、看它、玩它的人多半在追求什么。和问答的选项是同一套键：← 回放、CAPS LOCK 熟悉、PRTSC 留住、SPACE 朋友、ESC 独处、TAB 逛逛、SHIFT 换新、ENTER 行动。
// f：特征标签（和上面的 F 同一套）。g：题材和字眼。每一首都是真实发行过的单曲或专辑里的一首歌。
const S = (t, c, y, tier, g, f, k, why) => ({ t, c, y, tier, g, k, why, f });
export const SONGS = [
  S("海阔天空", "Beyond", 1993, 0, ["路", "海", "远方"], ["band", "rock", "shout", "mandarin", "grand"], ["SPACE", "ENTER"], "一开口就是大合唱，唱给还没放弃的人"),
  S("光辉岁月", "Beyond", 1990, 0, ["路"], ["band", "rock", "mandarin", "melody"], ["SPACE"], "副歌一响，一屋子人都能接上"),
  S("晴天", "周杰伦", 2003, 0, ["夏", "雨", "青春"], ["mandarin", "guitar", "youth", "melody"], ["PRTSC", "←"], "木吉他一响就回到放学的那个下午"),
  S("七里香", "周杰伦", 2004, 0, ["夏", "雨", "青春"], ["mandarin", "melody", "youth", "love"], ["PRTSC"], "把一个夏天写成了情歌"),
  S("稻香", "周杰伦", 2008, 0, ["家", "路", "青春"], ["mandarin", "guitar", "light", "youth"], ["CAPS LOCK", "ESC"], "唱的是回家和小时候，听着就慢下来"),
  S("成都", "赵雷", 2016, 0, ["城市", "路", "夜"], ["folk", "guitar", "mandarin", "road", "city"], ["TAB", "PRTSC"], "一座城市、一条走过的路，唱得很慢"),
  S("南山南", "马頔", 2014, 1, ["山", "孤独"], ["folk", "guitar", "mandarin", "lonely", "ballad"], ["ESC", "PRTSC"], "一个人抱着吉他唱完的民谣"),
  S("董小姐", "宋冬野", 2013, 1, ["孤独", "路"], ["folk", "guitar", "mandarin", "lonely"], ["ESC"], "低声唱的一首民谣，适合夜里一个人听"),
  S("理想三旬", "陈鸿宇", 2016, 2, ["路", "孤独"], ["folk", "guitar", "mandarin", "lonely", "road"], ["ESC", "TAB"], "唱给还在路上的人，声音很低"),
  S("平凡之路", "朴树", 2014, 0, ["路", "远方", "海"], ["mandarin", "rock", "road", "drive"], ["TAB"], "一首关于走了很远的路的歌"),
  S("那些花儿", "朴树", 1999, 1, ["花", "青春"], ["folk", "guitar", "mandarin", "youth", "ballad"], ["PRTSC"], "唱的是散了的那些人"),
  S("夜空中最亮的星", "逃跑计划", 2011, 0, ["夜", "星"], ["band", "rock", "light", "chorus", "shout"], ["SPACE", "←"], "副歌是全场一起喊的那种"),
  S("小情歌", "苏打绿", 2006, 1, ["青春", "爱"], ["band", "mandarin", "ballad", "melody", "light"], ["CAPS LOCK", "PRTSC"], "一首很软的小情歌，听多少遍都不腻"),
  S("突然好想你", "五月天", 2008, 0, ["夜", "城市"], ["band", "mandarin", "ballad", "loud"], ["PRTSC", "SPACE"], "唱的是忽然想起一个人的那一刻"),
  S("倔强", "五月天", 2004, 1, ["路"], ["band", "rock", "mandarin", "shout"], ["ENTER", "SPACE"], "一句「我不怕」，唱到嗓子哑"),
  S("蓝莲花", "许巍", 2002, 0, ["路", "远方", "花"], ["mandarin", "rock", "light", "road", "drive"], ["TAB", "ENTER"], "唱的是出发，开车在路上听最合适"),
  S("曾经的你", "许巍", 2004, 1, ["路", "远方"], ["mandarin", "rock", "road", "youth"], ["TAB", "PRTSC"], "写给曾经说走就走的自己"),
  S("你要跳舞吗", "新裤子", 2016, 1, ["夜", "城市"], ["band", "rock", "eighties", "synth", "light"], ["SPACE", "SHIFT"], "合成器一响就想站起来跳"),
  S("山海", "草东没有派对", 2016, 1, ["山", "海"], ["band", "indie", "shout", "lonely"], ["ESC", "SHIFT"], "喊着唱出来的青年焦虑"),
  S("光年之外", "邓紫棋", 2016, 0, ["星", "远方", "夜"], ["mandarin", "pop", "grand", "love", "ballad"], ["←"], "副歌高得要踮脚，值得倒回去再听一遍"),
  S("后来", "刘若英", 1999, 0, ["青春", "爱"], ["mandarin", "ballad", "love", "ktv"], ["PRTSC"], "唱的是后来才懂的事"),
  S("匆匆那年", "王菲", 2014, 1, ["青春", "爱"], ["mandarin", "ballad", "love"], ["PRTSC"], "声音很轻，唱的是回不去的那年"),
  S("红豆", "王菲", 1998, 0, ["爱", "冬"], ["mandarin", "ballad", "love", "restrained"], ["PRTSC", "ESC"], "慢慢唱完的一首情歌，适合安静的时候"),
  S("漠河舞厅", "柳爽", 2020, 1, ["夜", "雪", "孤独"], ["mandarin", "folk", "lonely", "night", "retro"], ["PRTSC", "ESC"], "一个人在舞厅想念另一个人的故事"),
  S("这世界那么多人", "莫文蔚", 2021, 1, ["爱"], ["mandarin", "ballad", "love", "restrained"], ["PRTSC", "ESC"], "唱得很克制，结尾才放开"),
  S("孤勇者", "陈奕迅", 2021, 0, ["夜", "城市"], ["mandarin", "pop", "shout", "loud"], ["ENTER", "SHIFT"], "唱给不被看见却在坚持的人"),
  S("十年", "陈奕迅", 2003, 0, ["爱", "城市"], ["mandarin", "ballad", "love", "ktv"], ["PRTSC"], "KTV 里总有人点的一首"),
  S("贝加尔湖畔", "李健", 2011, 1, ["湖", "冬", "风"], ["folk", "guitar", "mandarin", "quiet", "ballad"], ["ESC", "TAB"], "唱的是一个很远很安静的湖"),
  S("爱人错过", "告五人", 2019, 0, ["城市", "爱"], ["band", "mandarin", "indie", "pop", "melody"], ["←"], "副歌一响就忍不住跟着哼"),
  S("Bohemian Rhapsody", "Queen", 1975, 0, ["夜"], ["band", "rock", "grand", "concept", "artpop"], ["SHIFT", "←"], "六分钟换了好几种唱法，每一段都想倒回去听"),
  S("Imagine", "John Lennon", 1971, 0, ["梦"], ["pop", "poetry", "restrained", "quiet"], ["ESC", "PRTSC"], "一架钢琴唱完，唱的是想象中的和平"),
  S("Hallelujah", "Jeff Buckley", 1994, 1, ["夜", "冬"], ["folk", "guitar", "whisper", "quiet", "poetry"], ["ESC"], "一把吉他、一个人的声音，唱到最后几乎在耳语"),
  S("Hotel California", "Eagles", 1976, 0, ["路", "夜", "沙漠"], ["band", "rock", "road", "guitar"], ["TAB", "←"], "开着车走夜路时的那首歌，吉他独奏值得倒回去"),
  S("Landslide", "Fleetwood Mac", 1975, 1, ["山", "雪", "风"], ["folk", "guitar", "quiet", "female"], ["ESC", "PRTSC"], "唱的是时间过去、人变了"),
  S("Fast Car", "Tracy Chapman", 1988, 1, ["车", "路", "城市"], ["folk", "guitar", "female", "road", "quiet"], ["TAB", "ENTER"], "唱的是开车离开一个地方，去过别的生活"),
  S("Dreams", "Fleetwood Mac", 1977, 1, ["夜", "雨"], ["band", "light", "female", "retro"], ["CAPS LOCK", "←"], "循环起来不腻的一首"),
  S("Wish You Were Here", "Pink Floyd", 1975, 1, ["海"], ["band", "guitar", "quiet", "restrained"], ["PRTSC", "ESC"], "唱给不在身边的那个人"),
  S("Nightswimming", "R.E.M.", 1992, 2, ["夜", "水", "月亮"], ["quiet", "night", "restrained"], ["ESC"], "夜里一个人去游泳的那首歌，只有钢琴"),
  S("Into My Arms", "Nick Cave & The Bad Seeds", 1997, 2, ["冬", "夜"], ["quiet", "restrained", "love", "male"], ["ESC", "PRTSC"], "唱得很低很稳，像在耳边说话"),
  S("The Night We Met", "Lord Huron", 2015, 1, ["夜", "孤独", "路"], ["folk", "guitar", "night", "lonely"], ["PRTSC", "ESC"], "唱的是回到遇见那个人的那一夜"),
  S("Skinny Love", "Bon Iver", 2007, 1, ["冬", "孤独"], ["folk", "guitar", "whisper", "lonely", "male"], ["ESC"], "一个人在木屋里录的，声音是喊出来的也是压着的"),
  S("Holocene", "Bon Iver", 2011, 2, ["冬", "路", "远方"], ["folk", "whisper", "quiet", "broad"], ["ESC", "TAB"], "像走在一片很空旷的雪地里"),
  S("Bloom", "The Paper Kites", 2013, 2, ["花", "夜"], ["folk", "whisper", "quiet", "light"], ["ESC", "CAPS LOCK"], "前奏一响就安静下来"),
  S("Space Song", "Beach House", 2015, 2, ["夜", "星", "海"], ["synth", "ambient", "quiet", "night"], ["ESC", "←"], "像漂在太空里，低音一响人就松了"),
  S("Intro", "The xx", 2009, 1, ["夜", "城市"], ["synth", "quiet", "restrained"], ["ESC", "TAB"], "两分多钟，没有一句多余的词"),
  S("Apocalypse", "Cigarettes After Sex", 2017, 1, ["夜", "孤独"], ["whisper", "quiet", "lonely", "restrained"], ["ESC"], "整首都像在耳边叹气"),
  S("Vienna", "Billy Joel", 1977, 1, ["城市", "路"], ["pop", "melody", "light", "restrained"], ["CAPS LOCK", "ESC"], "唱的是不用急着长大"),
  S("Stand by Me", "Ben E. King", 1961, 0, ["夜", "路"], ["soul", "male", "light", "retro"], ["SPACE", "CAPS LOCK"], "四个人声、一条低音线，听了几十年还在放"),
  S("What a Wonderful World", "Louis Armstrong", 1967, 0, ["花", "树", "天空"], ["trumpet", "quiet", "retro", "male"], ["PRTSC"], "沙哑的嗓子唱绿树和红花"),
  S("Fly Me to the Moon", "Frank Sinatra", 1964, 1, ["月", "星", "夜"], ["trumpet", "light", "retro"], ["SPACE", "←"], "老派又轻快，适合倒杯酒慢慢听"),
  S("La Vie en rose", "Édith Piaf", 1947, 1, ["花", "爱"], ["quiet", "female", "retro", "love"], ["PRTSC", "SPACE"], "一句「玫瑰色的人生」唱了七十多年"),
  S("Blue Monday", "New Order", 1983, 1, ["城市", "夜"], ["synth", "eighties", "drive", "fast"], ["SHIFT", "ENTER"], "机器一样的鼓点，一响就想动"),
  S("Take on Me", "a-ha", 1985, 0, ["夜", "城市"], ["synth", "eighties", "fast", "light", "male"], ["SHIFT", "SPACE"], "高音一飙上去就笑了的那种"),
  S("Billie Jean", "Michael Jackson", 1983, 0, ["夜", "城市", "街"], ["pop", "eighties", "drive", "fast"], ["ENTER", "SHIFT"], "贝斯线一响，脚就跟着走"),
  S("Purple Rain", "Prince", 1984, 1, ["雨", "夜"], ["rock", "eighties", "grand", "guitar"], ["←", "PRTSC"], "最后一段吉他独奏很长，舍不得关"),
  S("Dancing Queen", "ABBA", 1976, 0, ["夜"], ["pop", "light", "grand", "retro"], ["SPACE", "←"], "一响起来就有人开始跳"),
  S("Mr. Blue Sky", "Electric Light Orchestra", 1977, 2, ["路"], ["pop", "light", "grand", "retro"], ["SPACE", "ENTER"], "一开头就像推开门看见大晴天"),
  S("Here Comes the Sun", "The Beatles", 1969, 1, ["春"], ["guitar", "light", "folk", "pop"], ["CAPS LOCK", "PRTSC"], "冬天过去以后最想听的一首"),
  S("Let It Be", "The Beatles", 1970, 0, ["夜", "母亲"], ["ballad", "quiet", "poetry"], ["ESC", "PRTSC"], "唱的是「让它去」，钢琴很慢"),
  S("Blackbird", "The Beatles", 1968, 1, ["夜", "鸟"], ["guitar", "folk", "quiet", "male"], ["ESC"], "只有一把吉他和一个声音"),
  S("Yesterday", "The Beatles", 1965, 0, ["夜"], ["ballad", "quiet", "poetry", "male"], ["PRTSC"], "被翻唱最多的一首，唱的是回不去的昨天"),
  S("Fix You", "Coldplay", 2005, 0, ["夜", "路"], ["band", "rock", "grand", "drive"], ["←", "SPACE"], "后半段一起唱的时候最动人"),
  S("Yellow", "Coldplay", 2000, 0, ["夜", "星", "海"], ["band", "guitar", "rock", "ballad"], ["SPACE", "PRTSC"], "吉他一响就想起星空下的某个人"),
  S("Creep", "Radiohead", 1992, 0, ["孤独"], ["band", "guitar", "lonely", "male"], ["ESC", "SHIFT"], "唱的是觉得自己不够好"),
  S("No Surprises", "Radiohead", 1997, 1, ["安静", "焦虑"], ["band", "quiet", "restrained", "anxious"], ["ESC"], "像摇篮曲，唱的却是想逃离"),
  S("Zombie", "The Cranberries", 1994, 0, ["夜"], ["band", "rock", "shout", "female"], ["SHIFT", "ENTER"], "用喊的唱完的一首反战歌"),
  S("Linger", "The Cranberries", 1992, 1, ["爱", "夏"], ["band", "ballad", "quiet", "female"], ["PRTSC"], "轻轻唱的，唱的是放不下"),
  S("Time", "Pink Floyd", 1973, 1, ["路", "远方"], ["band", "drive", "grand", "instru"], ["PRTSC", "←"], "前奏的钟声一响，就知道是它"),
  S("Viva la Vida", "Coldplay", 2008, 0, ["路"], ["band", "pop", "grand", "chorus"], ["SPACE", "←"], "弦乐和大合唱，一听就记住副歌"),
  S("Somebody That I Used to Know", "Gotye feat. Kimbra", 2011, 1, ["爱", "城市"], ["pop", "restrained", "light", "indie"], ["PRTSC"], "两个人一人一句，唱的是分开以后"),
  S("Ho Hey", "The Lumineers", 2012, 1, ["路", "爱"], ["folk", "shout", "light", "band"], ["SPACE", "ENTER"], "一声「Ho」一声「Hey」，一群人跟着喊"),
  S("Stubborn Love", "The Lumineers", 2012, 2, ["路", "爱"], ["folk", "band", "road", "drive"], ["TAB", "ENTER"], "唱的是明知不好也不肯放手"),
  S("I Will Wait", "Mumford & Sons", 2012, 1, ["路", "爱"], ["band", "folk", "drive", "shout"], ["ENTER", "SPACE"], "班卓琴一响就往前赶"),
  S("Little Talks", "Of Monsters and Men", 2011, 1, ["海", "夜"], ["band", "indie", "shout", "light"], ["SPACE", "SHIFT"], "一男一女对着喊，热闹得像篝火"),
  S("Riptide", "Vance Joy", 2013, 1, ["海", "路"], ["folk", "guitar", "light", "male"], ["TAB", "←"], "简单到只剩几个和弦，却总想再听一遍"),
  S("Put Your Records On", "Corinne Bailey Rae", 2006, 1, ["夏"], ["soul", "female", "light", "guitar"], ["CAPS LOCK", "ESC"], "唱的是「把唱片放上，放松点」"),
  S("Lemon", "米津玄師", 2018, 1, ["夜"], ["pop", "ballad", "melody", "restrained"], ["PRTSC", "←"], "唱的是失去以后还留着的味道"),
  S("打上花火", "DAOKO×米津玄師", 2017, 1, ["夜", "花", "夏"], ["pop", "synth", "light", "fast"], ["SPACE", "PRTSC"], "烟火升起来的那几秒，副歌也跟着炸开"),
  S("前前前世", "RADWIMPS", 2016, 1, ["夜", "路"], ["band", "rock", "fast", "shout"], ["ENTER", "SHIFT"], "一开口就提速，唱的是「终于找到你」"),
  S("Pretender", "Official髭男dism", 2019, 1, ["城市", "爱"], ["band", "pop", "ballad", "melody"], ["SHIFT", "←"], "副歌一到就翻上去，钢琴和假声一起"),
  S("夜に駆ける", "YOASOBI", 2019, 1, ["夜", "城市"], ["synth", "pop", "fast", "night"], ["ENTER", "SHIFT"], "节奏一路往上，唱的是朝夜里跑"),
];
// 单曲的特征标签并进 F 的查找表：今年记录里出现这些歌，同样算「见过」
Object.assign(FK.music, Object.fromEntries(SONGS.map((s) => [norm(s.t), s.f])));

// 名录里电影和游戏对应的那颗键（和 SONGS 的 k 同义）
export const KEYS_OF = {
  film: {
    "完美的日子": ["CAPS LOCK", "ESC"], "海街日记": ["SPACE", "PRTSC"], "驾驶我的车": ["ESC", "PRTSC"], "刺客聂隐娘": ["PRTSC", "ESC"], "山河故人": ["PRTSC", "TAB"],
    "花样年华": ["PRTSC", "ESC"], "爱乐之城": ["SPACE", "←"], "寻梦环游记": ["SPACE", "PRTSC"], "沙丘": ["TAB"], "让子弹飞": ["SPACE"], "流浪地球": ["TAB"],
    "午夜巴黎": ["TAB"], "迷失东京": ["ESC", "←"], "七宗罪": ["SHIFT"], "看不见的客人": ["SHIFT"], "控方证人": ["SHIFT"], "杀人回忆": ["SHIFT"], "沉默的羔羊": ["SHIFT"],
    "七武士": ["ENTER"], "罗马": ["PRTSC"], "辛德勒的名单": ["PRTSC"], "大佛普拉斯": ["TAB"], "蝴蝶梦": ["SHIFT"], "群鸟": ["SHIFT"], "夺魂索": ["SHIFT"], "西北偏北": ["TAB"],
  },
  game: {
    "风之旅人": ["TAB", "ESC"], "旺达与巨像": ["ESC", "TAB"], "星露谷物语": ["CAPS LOCK", "SPACE"], "塞尔达传说：王国之泪": ["TAB", "SHIFT"], "艾尔登法环": ["ENTER", "ESC"],
    "黑神话：悟空": ["ENTER", "SHIFT"], "博德之门 3": ["SPACE", "TAB"], "双影奇境": ["SPACE"], "只狼：影逝二度": ["ENTER", "ESC"], "极乐迪斯科": ["TAB", "SHIFT"],
    "双人成行": ["SPACE"], "哈迪斯": ["←", "ENTER"],
  },
};
// 电影候选再补一批（都是真实上映过的电影），每一部都标了对应的那颗键
for (const [t, c, y, tier, g, f, k, why] of [
  ["怦然心动", "罗伯·莱纳", 2010, 0, ["青春", "爱", "树"], ["romance", "growth", "literature"], ["PRTSC"], "一棵树、两个孩子，一封没说出口的喜欢"],
  ["千与千寻", "宫崎骏", 2001, 0, ["海", "家"], ["animation", "fancy", "growth", "family"], ["TAB", "ENTER"], "闯进一座给神洗澡的小镇，一路把自己的名字找回来"],
  ["龙猫", "宫崎骏", 1988, 1, ["家", "森林", "夏"], ["animation", "family", "nature", "heal"], ["CAPS LOCK", "ESC"], "乡下的一整个夏天，等一辆猫巴士"],
  ["肖申克的救赎", "弗兰克·德拉邦特", 1994, 0, ["希望", "朋友"], ["hope", "friend", "realism", "literature"], ["ENTER", "PRTSC"], "一把小锤子，凿了十九年"],
  ["阿甘正传", "罗伯特·泽米吉斯", 1994, 0, ["路", "跑"], ["road", "hope", "growth", "history"], ["TAB", "ENTER"], "一个人跑过了美国三十年的路"],
  ["当幸福来敲门", "加布里尔·穆奇诺", 2006, 1, ["城市", "打工"], ["realism", "dream", "family", "city"], ["ENTER", "SPACE"], "带着孩子睡过厕所，第二天照样穿上西装"],
  ["泰坦尼克号", "詹姆斯·卡梅隆", 1997, 0, ["海", "爱", "船"], ["romance", "epic", "love", "disaster"], ["SPACE", "←"], "船沉了，主题曲唱了快三十年"],
  ["星际穿越", "克里斯托弗·诺兰", 2014, 0, ["太空", "家", "时间"], ["scifi", "space", "epic", "family"], ["TAB", "PRTSC"], "穿过虫洞，回头是一只父亲的表"],
  ["盗梦空间", "克里斯托弗·诺兰", 2010, 0, ["梦", "城市"], ["scifi", "concept", "action", "dream"], ["SHIFT", "ENTER"], "梦里再做梦，陀螺最后停没停你自己想"],
  ["楚门的世界", "彼得·威尔", 1998, 1, ["海", "家"], ["concept", "dream", "realism", "scifi"], ["SHIFT", "ENTER"], "一个人的一生是一场直播，他划船撞到了天边"],
  ["疯狂动物城", "拜伦·霍华德", 2016, 0, ["城市", "动物"], ["animation", "comedy", "crime", "growth"], ["SPACE", "TAB"], "一只兔子进城当警察，和一只狐狸搭档"],
  ["满江红", "张艺谋", 2023, 1, ["刀"], ["mandarin", "suspense", "twist", "martial"], ["SHIFT", "SPACE"], "一座大院里，一夜之间连翻好几次"],
  ["长安三万里", "谢君伟", 2023, 1, ["诗", "路"], ["animation", "mandarin", "literature", "history"], ["PRTSC", "TAB"], "高适眼里的李白，和四十八首唐诗"],
  ["奥本海默", "克里斯托弗·诺兰", 2023, 1, ["战争", "历史"], ["history", "realism", "pressure", "literature"], ["ENTER", "PRTSC"], "三个小时，一颗炸弹怎么造出来、又怎么放不下"],
  ["流浪地球2", "郭帆", 2023, 1, ["太空", "家", "远方"], ["scifi", "space", "epic", "mandarin"], ["TAB", "SPACE"], "把月亮推走之前，先讲人怎么活下来"],
  ["哪吒之魔童闹海", "饺子", 2025, 0, ["海", "神话"], ["animation", "mandarin", "fancy", "mythology"], ["ENTER", "SHIFT"], "「我命由我不由天」的下一章"],
  ["热辣滚烫", "贾玲", 2024, 1, ["拳", "城市"], ["mandarin", "growth", "realism", "action"], ["ENTER", "SHIFT"], "一个人练了一年拳，只为赢自己一次"],
  ["飞驰人生", "韩寒", 2019, 1, ["车", "路"], ["mandarin", "comedy", "road", "dream"], ["ENTER", "TAB"], "过气车手回到赛场，巴音布鲁克没有海"],
  ["海蒂和爷爷", "阿兰·葛斯彭纳", 2015, 2, ["山", "家"], ["heal", "family", "nature", "growth"], ["ESC", "CAPS LOCK"], "阿尔卑斯山上的一个孩子和一个倔老头"],
  ["小森林 冬春篇", "森淳一", 2015, 2, ["田", "雪", "春"], ["heal", "slow", "nature", "realism"], ["CAPS LOCK", "ESC"], "一个女孩回到山里，按着季节种地做饭"],
  ["白日梦想家", "本·斯蒂勒", 2013, 1, ["路", "远方", "雪"], ["dream", "road", "nature", "heal"], ["TAB", "ENTER"], "一个不敢出门的人，飞去冰岛找一张底片"],
  ["帕丁顿熊2", "保罗·金", 2017, 1, ["家", "城市"], ["heal", "family", "comedy", "fancy"], ["SPACE", "PRTSC"], "一只熊想给姑姑买一份生日礼物"],
  ["布达佩斯大饭店", "韦斯·安德森", 2014, 1, ["雪", "山"], ["concept", "comedy", "history", "fancy"], ["TAB", "PRTSC"], "粉红色的饭店、一块蛋糕和一首诗"],
  ["绿皮书", "彼得·法雷里", 2018, 0, ["路", "钢琴"], ["road", "friend", "realism", "history"], ["TAB", "SPACE"], "一辆车一路往南，两个人从雇主成了朋友"],
  ["摔跤吧！爸爸", "涅提·蒂瓦里", 2016, 0, ["家"], ["family", "growth", "realism", "action"], ["ENTER", "SPACE"], "父亲把两个女儿练成了世界冠军"],
  ["寄生虫", "奉俊昊", 2019, 0, ["家", "雨"], ["dark", "realism", "twist", "pressure"], ["SHIFT", "PRTSC"], "半地下室的一家人，一步步住进别人的家"],
  ["婚姻故事", "诺亚·鲍姆巴赫", 2019, 2, ["城市", "家"], ["realism", "romance", "pressure"], ["PRTSC", "ESC"], "一场离婚，把两个人最好和最坏的样子都留了下来"],
  ["爱在黎明破晓前", "理查德·林克莱特", 1995, 1, ["夜", "城市", "路"], ["romance", "city", "road", "ambiguous"], ["SPACE", "TAB"], "一整夜在维也纳走路、说话"],
  ["菊次郎的夏天", "北野武", 1999, 1, ["夏", "路", "海"], ["heal", "comedy", "road", "growth"], ["TAB", "SPACE"], "一个混混大叔陪一个孩子去找妈妈"],
  ["入殓师", "泷田洋二郎", 2008, 1, ["冬", "雪"], ["heal", "realism", "slow", "literature"], ["PRTSC", "ESC"], "给逝者化妆的人，慢慢懂得告别"],
]) {
  CATALOG.film.push({ t, c, y, tier, g, why });
  FK.film[norm(t)] = f;
  KEYS_OF.film[t] = k;
}
// 剧集：不顶替「一部电影」
export const SERIES = new Set(["请回答 1988", "漫长的季节"]);
// 游戏候选再补几款，都是真实发行过的
for (const [t, c, y, tier, g, f, k, why] of [
  ["塞尔达传说：旷野之息", "任天堂", 2017, 0, ["原野", "远方", "路"], ["open", "adventure", "freedom", "quiet"], ["TAB", "ESC"], "整片原野都能爬，很多风景在地图边上"],
  ["空洞骑士", "Team Cherry", 2017, 1, ["夜", "孤独", "昆虫"], ["indie", "souls", "alone", "dark"], ["ENTER", "ESC"], "一个人在地底一层层往下找路，打败了就想再来一次"],
  ["蔚蓝", "Matt Makes Games", 2018, 1, ["山", "雪", "孤独"], ["indie", "journey", "alone", "drive"], ["ENTER"], "一座山一段人生，死几百次也要爬到顶"],
  ["集合啦！动物森友会", "任天堂", 2020, 0, ["春", "日常", "朋友"], ["cozy", "farming", "friend", "heal"], ["CAPS LOCK", "SPACE"], "每天上岛浇浇水、和朋友互相串门"],
  ["传送门 2", "Valve", 2011, 0, ["实验室"], ["puzzle", "coop", "concept", "sci"], ["SHIFT", "SPACE"], "拿着一把传送枪想解法，双人模式更要两个人一起想"],
  ["文明 VI", "Firaxis Games", 2016, 1, ["历史", "世界"], ["turn", "history", "sandbox", "realistic"], ["CAPS LOCK", "ENTER"], "再一回合就天亮了，一局能玩一整晚"],
  ["对马岛之魂", "Sucker Punch", 2020, 1, ["秋", "风", "武士"], ["samurai", "open", "art", "journey"], ["TAB", "PRTSC"], "跟着风走，一路上都是可以停下来看的地方"],
  ["Unpacking", "Witch Beam", 2021, 2, ["家", "日常", "搬家"], ["cozy", "puzzle", "indie", "quiet"], ["CAPS LOCK", "PRTSC"], "把箱子一件件拆开摆好，像把一段日子重新安顿"],
]) {
  CATALOG.game.push({ t, c, y, tier, g, why });
  FK.game[norm(t)] = f;
  KEYS_OF.game[t] = k;
}
// 跨类推荐时说清「具体相似在哪儿」：每一类、每一种追求一句话，只给带这颗键的候选用
export const SIM = {
  music: { "←": "副歌值得倒回去再听一遍", "CAPS LOCK": "是那种听熟了就一直放着的歌", PRTSC: "一听就把某段日子带回来", SPACE: "适合和朋友一起放声跟唱", ESC: "适合一个人戴着耳机听", TAB: "听着像在路上，往哪走都行", SHIFT: "和今年的歌单不太一样，可以先试一遍", ENTER: "前奏一响就想跟着动起来" },
  film: { "←": "有值得倒回去再看的那几分钟", "CAPS LOCK": "是吃饭时会顺手放的那种", PRTSC: "看完会把某个画面记很久", SPACE: "适合和朋友一起看、看完有的聊", ESC: "一个人安安静静看正合适", TAB: "像跟着主角走了一趟远处", SHIFT: "和今年常看的路子不一样", ENTER: "从头到尾都不让人走神" },
  game: { "←": "同一关值得反复重来", "CAPS LOCK": "每天来一会儿、慢慢攒的那种", PRTSC: "走到哪都想停下来截一张", SPACE: "本来就是给人一起玩的", ESC: "一个人慢慢玩、不打扰别人", TAB: "地图大，走到哪算哪", SHIFT: "和今年玩过的类型都不一样", ENTER: "上手就想一口气打通" },
};
// 候选的键：单曲写在每一条里，电影和游戏在 KEYS_OF
export const keysOf = (kind, e) => (kind === "music" ? e.k : KEYS_OF[kind]?.[e.t]) || [];
// 哪些能进三签：音乐只用单曲，电影里去掉剧集
export const pickable = (kind) => (kind === "music" ? SONGS : kind === "film" ? CATALOG.film.filter((e) => !SERIES.has(e.t)) : CATALOG[kind] || []);
