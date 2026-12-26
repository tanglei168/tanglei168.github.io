// 15 Unified Academic World Eras (-250,000,000 to 2026 CE) with 4-Question Guide,
// plus runtime accessors for world-lore.json (61 snapshotNotes, 90 polityProfiles, 275+ landmarkEvents).

import { WORLD_ERAS_EARLY } from './world-eras-prehistory.mjs?v=20261227';

export const WORLD_ERAS_CLASSICAL_MODERN = Object.freeze([
  {
    key: 'axial_empires',
    title: '轴心时代与古典大帝国',
    badge: '轴心古典',
    fromYear: -500,
    toYear: 199,
    focusYear: -100,
    tint: '#a65d3f',
    seat: '长安/洛阳 · 罗马 · 波斯波利斯 · 亚历山大港 · 华氏城',
    summary:
      '老子孔子与诸子百家、释迦牟尼、苏格拉底至亚里士多德同时点亮人类精神轴心；随后秦汉大一统郡县帝国、罗马帝国、安息与贵霜将旧大陆连成横跨万里的陆海丝绸之路古典世界体系。',
    fourQuestions: {
      spatialZh: '欧亚大陆温带形成“东有秦汉、西有罗马、中有安息与贵霜”四大帝国首尾相接的古典文明带，张骞凿空打通河西与西域绿洲锁钥。',
      legacyZh: '秦汉书同文车同轨与郡县文官制、蔡伦造纸术、《九章算术》与《伤寒杂病论》、罗马成文法与公民法、希腊几何逻辑及佛教东传。',
      turningPointZh: '前221年秦始皇统一六国创立皇帝郡县制，前138年张骞出使西域与前60年汉置西域都护府，前27年奥古斯都确立罗马元首帝国。',
      chinaMirrorZh: '秦汉奠定中国两千年大一统疆域与制度框架（含西域都护府与南海日南航线），与西方罗马帝国遥相辉映并输出丝绸、漆器与冶铁术。',
    },
    milestones: [
      { year: -480, headline: '孔子周游列国整理六经、诸子百家争鸣；雅典经萨拉米斯海战步入伯里克利古典黄金时代', site: '曲阜 · 雅典', coord: [23.73, 37.97] },
      { year: -221, headline: '秦始皇扫六合首建大一统郡县国家，统一度量衡文字；前218年汉尼拔翻越阿尔卑斯征罗马', site: '中国咸阳', coord: [108.7, 34.33] },
      { year: -138, headline: '汉武帝遣张骞凿空西域，霍去病收河西设四郡，前60年设西域都护府贯通丝绸之路', site: '长安 · 玉门关', coord: [108.94, 34.26] },
      { year: -27, headline: '屋大维获尊奥古斯都开启罗马帝国两百年地中海和平；东汉蔡伦于105年改进造纸术泽被寰宇', site: '罗马 · 洛阳', coord: [12.49, 41.89] },
    ],
  },
  {
    key: 'late_antiquity',
    title: '古典转型与欧亚大迁徙',
    badge: '欧亚迁徙',
    fromYear: 200,
    toYear: 599,
    focusYear: 400,
    tint: '#7c5d8a',
    seat: '建康/洛阳 · 君士坦丁堡 · 泰西封 · 华氏城 · 特奥蒂瓦坎',
    summary:
      '古典帝国边疆同时经历草原游牧浪潮与内部重组：中国历经三国两晋南北朝民族大交融与江南大开发并由隋重归统一；西罗马于476年终结而东罗马拜占庭与萨珊波斯并立；印度笈多王朝创立十进位零号数学，美洲特奥蒂瓦坎与古典玛雅繁荣。',
    fourQuestions: {
      spatialZh: '欧亚北方草原民族西迁南下牵动大陆两端，西欧碎裂为日耳曼诸王国，中国则通过南北民族融合与大运河筹建重塑更恢宏的大一统基底。',
      legacyZh: '祖冲之圆周率与贾思勰《齐民要术》、北魏均田制与隋科举三省六部制、查士丁尼《罗马民法大全》、印度十进位数字与古典玛雅历法。',
      turningPointZh: '476年西罗马覆亡使欧洲长期转入封建多元分立，而493年北魏孝文帝迁都洛阳改制与589年隋灭陈则让中华文明实现高维再统一。',
      chinaMirrorZh: '六朝开发江南使经济重心开启南移，北朝胡汉融合注入刚健血脉，隋朝一举终结近四百年分裂并开创科举与大运河千年国脉。',
    },
    milestones: [
      { year: 330, headline: '君士坦丁大帝迁都博斯普鲁斯海峡畔君士坦丁堡；东晋衣冠南渡开启江南经济文化大开发', site: '君士坦丁堡 · 建康', coord: [28.97, 41.01] },
      { year: 399, headline: '高僧法显自长安陆路赴天竺那烂陀与锡兰求法，经南海海路归国撰《佛国记》', site: '长安 · 那烂陀', coord: [85.44, 25.14] },
      { year: 493, headline: '西罗马终结（476）后不久，北魏孝文帝迁都洛阳全面推行汉化改制，促进北方民族大融合', site: '中国洛阳', coord: [112.45, 34.62] },
      { year: 589, headline: '隋文帝灭陈重归一统，创立三省六部与科举雏形；查士丁尼《民法大全》奠定欧陆法系基础', site: '中国大兴（长安）', coord: [108.94, 34.26] },
    ],
  },
  {
    key: 'silk_multipolar',
    title: '丝路盛世与多极黄金文明',
    badge: '盛唐大食',
    fromYear: 600,
    toYear: 999,
    focusYear: 800,
    tint: '#c8822b',
    seat: '长安 · 巴格达 · 君士坦丁堡 · 拉萨 · 京都 · 蒂卡尔',
    summary:
      '盛唐长安与阿拔斯王朝巴格达并立为旧大陆东西双子星座：唐设安西、北庭都护府护佑丝路，玄奘西行、鉴真东渡，雕版印刷与造纸术西传催生巴格达智慧宫百年翻译运动；吐蕃、东南亚室利佛逝与吴哥、欧洲加洛林帝国各放异彩。',
    fourQuestions: {
      spatialZh: '大唐帝国、阿拉伯哈里发帝国与拜占庭帝国构成横贯欧亚非三大洲的黄金贸易轴线，印度洋季风海路与陆上粟特商网双线并进。',
      legacyZh: '唐律疏议与东亚律令汉字文化圈、中国造纸术与雕版印刷西传、花拉子米代数学（Algebra）与阿拉伯数字传播、高棉大型水利建筑。',
      turningPointZh: '751年怛罗斯交锋后中国造纸工匠技艺经撒马尔罕传遍伊斯兰世界与欧洲，彻底改写人类知识积累与文献保存成本。',
      chinaMirrorZh: '贞观至开元盛世万国衣冠拜冕旒，长安人口逾百万，文成公主入藏与唐蕃会盟碑铭刻汉藏一家亲，市舶司开启广州泉州远洋贸易。',
    },
    milestones: [
      { year: 627, headline: '唐太宗开启贞观之治，玄奘西出玉门赴那烂陀求法著《大唐西域记》；641年文成公主入藏', site: '长安 · 拉萨', coord: [108.94, 34.26] },
      { year: 751, headline: '中国造纸术经中亚撒马尔罕西传阿拉伯世界；754年鉴真第六次东渡抵日本传律宗医药建筑', site: '撒马尔罕 · 奈良', coord: [66.97, 39.65] },
      { year: 762, headline: '阿拔斯王朝营建巴格达圆城并设智慧宫译介科学典籍；794年日本仿长安坊市建平安京（京都）', site: '巴格达 · 京都', coord: [44.36, 33.31] },
      { year: 960, headline: '北宋建立并迅速迎来市民商业、毕昇活字印刷、指南针航海与火药兵器的科技高峰', site: '中国开封', coord: [114.3, 34.8] },
    ],
  },
  {
    key: 'eurasian_web',
    title: '宋元海陆体系与跨洲商网',
    badge: '宋元海陆',
    fromYear: 1000,
    toYear: 1452,
    focusYear: 1279,
    tint: '#36688d',
    seat: '开封/临安/大都 · 泉州 · 撒马尔罕 · 开罗 · 威尼斯 · 廷巴克图',
    summary:
      '两宋指南针远洋海船与交子纸币开创东亚海洋商业革命，元朝首次将西藏正式纳入中央宣政院直辖并贯通横跨欧亚的驿站商网，马可·波罗与伊本·白图泰纵横旧大陆；明初郑和七下西洋创木帆船时代人类航海最高峰。',
    fourQuestions: {
      spatialZh: '蒙古—元朝打通太平洋至黑海的陆上驿道，宋元明泉州、广州经满剌加、古里至忽鲁谟斯与东非木骨都束构成繁荣的环印度洋和平贸易圈。',
      legacyZh: '中国三大发明（活字印刷、航海罗盘、管形火器）在此期传至阿拉伯与欧洲；元宣政院辖藏与澎湖巡检司辖台澎确立重要疆域治理里程碑。',
      turningPointZh: '1279年郭守敬主持覆盖南海（黄岩岛海域）的“四海测验”颁《授时历》；1405—1433年郑和宝船队七下西洋以和平互市辐射三十余国。',
      chinaMirrorZh: '宋元泉州刺桐港商船塞港，元设澎湖巡检司管辖澎湖台湾、设宣政院直接统辖西藏地方，明永乐《顺风相送》详载钓鱼岛航针。',
    },
    milestones: [
      { year: 1045, headline: '北宋毕昇发明胶泥活字印刷术，沈括《梦溪笔谈》详载磁针指向与石油科学', site: '开封 · 杭州', coord: [120.15, 30.28] },
      { year: 1279, headline: '元朝统一全国，设宣政院直辖西藏、设澎湖巡检司辖台澎，郭守敬赴南海测验编《授时历》', site: '元大都 · 南海黄岩岛', coord: [116.4, 39.9] },
      { year: 1325, headline: '马可·波罗游记轰动欧洲后，摩洛哥旅行家伊本·白图泰遍历麦加、德里、泉州与马里廷巴克图', site: '泉州 · 廷巴克图', coord: [118.59, 24.91] },
      { year: 1405, headline: '明永乐郑和率两万七千人巨型宝船队首下西洋，七航遍历满剌加、古里、忽鲁谟斯至东非海岸', site: '南京 · 满剌加 · 木骨都束', coord: [118.78, 32.06] },
    ],
  },
  {
    key: 'great_voyages',
    title: '大航海与全球白银初联',
    badge: '跨洋初联',
    fromYear: 1453,
    toYear: 1749,
    focusYear: 1650,
    tint: '#2d6b52',
    seat: '北京 · 伊斯坦布尔 · 里斯本/塞维利亚 · 阿姆斯特丹 · 伦敦',
    summary:
      '1453年奥斯曼攻克君士坦丁堡后，伊比利亚船队开辟绕好望角与横渡大西洋、太平洋航线，哥伦布大交换将玉米番薯马铃薯引入旧大陆，美洲与日本白银海量汇入明清中国；欧洲经历文艺复兴与牛顿科学革命，郑成功驱逐荷殖收复台湾，康雍乾奠定清代多民族大一统版图。',
    fourQuestions: {
      spatialZh: '大西洋—印度洋—太平洋马尼拉大帆船首次闭合为全球环形贸易网，明清中国以丝茶瓷器吸纳全球约三分之一至一半白银产量。',
      legacyZh: '哥伦布作物大交换养活全球人口倍增；哥白尼、伽利略至牛顿《自然哲学的数学原理》奠定近代实验与微积分力学；张居正一条鞭法。',
      turningPointZh: '1492—1522年哥伦布、达·伽马、麦哲伦连通全球大洋；1662年郑成功驱逐荷兰东印度公司收复中国台湾，1689年中俄签《尼布楚条约》。',
      chinaMirrorZh: '徐光启与利玛窦合译《几何原本》、宋应星著《天工开物》；郑成功收复台湾、清设台湾府与驻藏大臣，牢牢巩固中国近代法定疆域基础。',
    },
    milestones: [
      { year: 1492, headline: '哥伦布横渡大西洋抵美洲，1498年达·伽马绕好望角抵印度古里，1522年麦哲伦船队完成环球航行', site: '里斯本 · 塞维利亚', coord: [-9.14, 38.72] },
      { year: 1571, headline: '马尼拉大帆船太平洋航线开通，美洲波托西白银换取明朝生丝青花瓷，促成全球首个白银货币圈', site: '月港 · 马尼拉 · 波托西', coord: [117.8, 24.4] },
      { year: 1662, headline: '民族英雄郑成功挥师东征迫使荷兰殖民总督揆一签字投降，收复沦陷三十八年的中国宝岛台湾', site: '中国台湾赤嵌（台南）', coord: [120.2, 23.0] },
      { year: 1687, headline: '牛顿出版《自然哲学的数学原理》；1689年清朝签订《尼布楚条约》确立黑龙江流域主权疆界', site: '剑桥 · 尼布楚', coord: [-0.12, 51.51] },
    ],
  },
  {
    key: 'industrial_age',
    title: '启蒙革命与蒸汽工业时代',
    badge: '蒸汽工业',
    fromYear: 1750,
    toYear: 1913,
    focusYear: 1880,
    tint: '#4a5a70',
    seat: '伦敦 · 巴黎 · 柏林 · 纽约 · 北京 · 东京',
    summary:
      '瓦特蒸汽机、铁路、电报与第二次电气化工革命造成东西方生产力“大分流”；美法革命与拉美独立重塑政治版图，苏伊士运河贯通欧亚航线；面对列强殖民瓜分狂潮，左宗棠与曾纪泽收复新疆与伊犁、台湾新疆建省，辛亥革命终结中国两千余年帝制。',
    fourQuestions: {
      spatialZh: '蒸汽铁甲舰、跨洲海底电报与苏伊士运河压缩全球时空，西欧列强掀起瓜分非洲与冲击亚洲殖民浪潮，美德日在第二次工业革命崛起。',
      legacyZh: '热力学、麦克斯韦电磁学、达尔文生物演化论、门捷列夫元素周期表、马克思主义政治经济学与现代民族国家主权观念。',
      turningPointZh: '1776年瓦特蒸汽机商用化开启化石能源工业纪元；1840年鸦片战争成为中国近代史转折点，1911年辛亥革命开创亚洲第一个民主共和国。',
      chinaMirrorZh: '林则徐虎门销烟抗击侵略，左宗棠抬棺西征与曾纪泽外交折冲收复新疆伊犁（1884新疆建省、1885台湾建省），捍卫了国家西北东南大疆。',
    },
    milestones: [
      { year: 1776, headline: '瓦特改良蒸汽机投入工厂驱动工业革命；北美十三州发表《独立宣言》，1789年爆发法国大革命', site: '伦敦 · 费城 · 巴黎', coord: [-0.12, 51.51] },
      { year: 1848, headline: '马克思与恩格斯发表《共产党宣言》；1859年达尔文出版《物种起源》，1869年苏伊士运河通航', site: '伦敦 · 苏伊士运河', coord: [32.55, 30.58] },
      { year: 1881, headline: '左宗棠收复新疆南北疆、曾纪泽据理力争收回伊犁，清廷相继设立新疆行省（1884）与台湾行省（1885）', site: '中国新疆伊犁 · 台北', coord: [81.32, 43.92] },
      { year: 1911, headline: '孙中山领导辛亥革命武昌首义，推翻清朝统治、终结两千余年封建帝制，建立中华民国', site: '中国武昌 · 南京', coord: [114.3, 30.55] },
    ],
  },
  {
    key: 'world_wars',
    title: '两次世界大战与东方主战场',
    badge: '反法西斯',
    fromYear: 1914,
    toYear: 1945,
    focusYear: 1938,
    tint: '#7f3b2e',
    seat: '延安/重庆/南京 · 莫斯科 · 伦敦 · 华盛顿 · 巴黎 · 柏林',
    summary:
      '一战击碎欧洲四大传统帝国并催生俄国十月革命与中国五四新文化觉醒；1931年九一八事变起中国人民率先打响世界反法西斯战争第一枪，十四年浴血奋战支撑东方主战场，1945年赢得抗战伟大胜利、台湾及澎湖列岛澎湃光复，中国成为联合国创始常任理事国。',
    fourQuestions: {
      spatialZh: '欧陆四大帝国解体后历经大萧条与法西斯侵略扩张，中、苏、美、英领衔26国结成世界反法西斯同盟，协同欧亚太三大战场扭转乾坤。',
      legacyZh: '相对论与量子力学现代物理革命、青霉素抗生素拯救亿万生命、《开罗宣言》《波茨坦公告》战后领土铁律与《联合国宪章》国际法体系。',
      turningPointZh: '1937年七七事变中国全民族抗战全面爆发牵制日本陆军主力，1942—1943年斯大林格勒与太平洋中途岛转折，1945年反法西斯全面胜利。',
      chinaMirrorZh: '中国抗战开始最早、持续最长、伤亡逾3500万人；《开罗宣言》与《波茨坦公告》铁证日本窃取之东北、台湾、澎湖及南海诸岛归还中国。',
    },
    milestones: [
      { year: 1919, headline: '巴黎和会外交危机引爆北京五四爱国运动，马克思主义在中国广泛传播，1921年中国共产党成立', site: '中国北京 · 上海嘉兴', coord: [116.4, 39.9] },
      { year: 1935, headline: '红军长征遵义会议生死攸关转折并胜利会师陕北；1937年卢沟桥事变开启全民族抗战东方主战场', site: '遵义 · 延安 · 北平', coord: [109.49, 36.6] },
      { year: 1943, headline: '中、美、英发表《开罗宣言》，明确规定日本所窃取于中国之东北、台湾、澎湖列岛等必须归还中国', site: '埃及开罗 · 中国重庆', coord: [31.24, 30.04] },
      { year: 1945, headline: '世界反法西斯战争胜利，10月25日中国战区台湾省受降典礼在台北举行、台湾光复；联合国正式成立', site: '中国台北 · 南京 · 旧金山', coord: [121.52, 25.04] },
    ],
  },
  {
    key: 'contemporary',
    title: '战后民族独立与当代多极世界',
    badge: '多极寰球',
    fromYear: 1946,
    toYear: 2026,
    focusYear: 2026,
    tint: '#23577a',
    seat: '北京 · 纽约 · 万隆 · 布鲁塞尔 · 莫斯科 · 新加坡',
    summary:
      '1949年中华人民共和国成立开启民族复兴新纪元；万隆会议与亚非拉非殖民化浪潮催生百余个新兴主权国家；电子计算机、航天探月、互联网与人工智能重塑人类文明形态，中国改革开放、港澳回归与共建“一带一路”推动21世纪世界走向和平发展合作的多极新格局。',
    fourQuestions: {
      spatialZh: '持续四百年的西方殖民帝国体系彻底瓦解，联合国成员国增至193个；21世纪东亚与全球南方新兴经济体崛起，重回多中心均衡世界。',
      legacyZh: '和平共处五项原则、图灵—冯·诺依曼计算机与互联网人工智能革命、DNA双螺旋分子生物学、载人航天与探月探火、全球清洁能源转型。',
      turningPointZh: '1949年新中国成立、1955年万隆亚非会议、1971年恢复中华人民共和国在联合国一切合法权利、1978年改革开放与2001年入世。',
      chinaMirrorZh: '新中国完成“两弹一星”、杂交水稻、青蒿素、香港（1997）与澳门（1999）回归祖国、嫦娥探月与全面消除绝对贫困的历史性跨越。',
    },
    milestones: [
      { year: 1949, headline: '中华人民共和国中央人民政府在北京庄严宣告成立，中国人民从此站立起来', site: '中国北京天安门', coord: [116.4, 39.9] },
      { year: 1955, headline: '周恩来率团出席万隆亚非会议提出“求同存异”方针，和平共处五项原则推动亚非拉民族独立浪潮', site: '印尼万隆', coord: [107.61, -6.92] },
      { year: 1978, headline: '中国开启改革开放历史伟业；1997年香港回归、1999年澳门回归祖国洗雪百年殖民屈辱', site: '北京 · 深圳 · 香港 · 澳门', coord: [114.17, 22.28] },
      { year: 2026, headline: '人工智能、量子计算、深空探测与绿色能源引领人类新质生产力，多极世界携手构建人类命运共同体', site: '北京 · 上海 · 全球多极枢纽', coord: [116.4, 39.9] },
    ],
  },
]);

export const WORLD_ERAS = Object.freeze([...WORLD_ERAS_EARLY, ...WORLD_ERAS_CLASSICAL_MODERN]);

let runtimeLore = {
  snapshotNotes: {},
  polityProfiles: {},
  aliasToCanonical: {},
  landmarkEventsByTarget: new Map(),
};

export function setWorldLoreBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return;
  const aliasToCanonical = {};
  const polityProfiles = bundle.polityProfiles || {};
  for (const [k, prof] of Object.entries(polityProfiles)) {
    aliasToCanonical[k] = k;
    for (const al of prof.aliases || []) {
      aliasToCanonical[String(al).trim()] = k;
    }
  }
  const byTarget = new Map();
  for (const ev of bundle.landmarkEvents || []) {
    if (!ev?.targetKey) continue;
    if (!byTarget.has(ev.targetKey)) byTarget.set(ev.targetKey, []);
    byTarget.get(ev.targetKey).push(ev);
  }
  for (const list of byTarget.values()) {
    list.sort((a, b) => a.year - b.year);
  }
  runtimeLore = {
    snapshotNotes: bundle.snapshotNotes || {},
    polityProfiles,
    aliasToCanonical,
    landmarkEventsByTarget: byTarget,
  };
}

export function getSnapshotOverviewNote(year) {
  return runtimeLore.snapshotNotes[String(year)] || null;
}

export function getAcademicPolityProfile(nameOrAlias) {
  if (!nameOrAlias) return null;
  const key = String(nameOrAlias).trim();
  const canonical = runtimeLore.aliasToCanonical[key] || key;
  return runtimeLore.polityProfiles[canonical] || null;
}

export function getLandmarkEvents(targetKey) {
  return runtimeLore.landmarkEventsByTarget.get(targetKey) || [];
}

export function findWorldEra(year) {
  const y = Number(year);
  for (let i = WORLD_ERAS.length - 1; i >= 0; i -= 1) {
    if (y >= WORLD_ERAS[i].fromYear) return WORLD_ERAS[i];
  }
  return WORLD_ERAS[0];
}
