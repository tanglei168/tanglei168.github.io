// Academic Mesozoic Dinosaur Catalog (230 Ma - 66 Ma):
// 5 Chinese National Treasures (IVPP /《中国古脊椎动物志》) + 7 Global Icons (PBDB).

import { GLOBAL_DINOSAURS } from './world-dino-global.mjs?v=20261243';
import { EAST_ASIA_DINOSAURS } from './world-dino-east-asia.mjs?v=20261243';
import { withTeaching } from './world-dino-teaching.mjs?v=20261243';

export const CHINA_TREASURE_DINOSAURS = Object.freeze(
  [
  {
    id: 'lufengosaurus',
    nameZh: '许氏禄丰龙',
    latinName: 'Lufengosaurus huenei',
    isChinaTreasure: true,
    clade: 'prosauropod',
    periodZh: '早侏罗世 · 约 1.95 亿年前',
    year: -195000000,
    snapshotYear: -220000000,
    minYear: -230000000,
    maxYear: -175000000,
    dietZh: '植食性（早期蜥脚型类）',
    lengthM: 6.5,
    heightM: 2.2,
    massTons: 1.7,
    paleoCoord: [103.5, 28.4],
    modernCoord: [102.08, 25.15],
    localityZh: '中国云南楚雄州禄丰盆地（下禄丰组）',
    formationZh: '禄丰组暗紫红色泥岩层',
    discovererZh: '卞美年发掘、杨钟健院士命名并主持装架（1941）',
    palette: { primary: 0x8f5b3c, accent: 0xc88a55, belly: 0xdcc7ab },
    anatomyHighlights: [
      '前肢第一指具粗大弯曲拇指爪，可抓握苏铁与蕨类枝叶并兼作防御',
      '后肢粗壮、重心靠骨盆，具备双足抬升取食高处树冠与四足行走双重姿态',
      '中国科学家独立发掘、研究并装架展出的第一具完整恐龙骨架，被誉为“中国第一龙”',
    ],
    summaryZh: '抗战烽火中的 1938—1941 年，卞美年与杨钟健在云南禄丰发掘并命名许氏禄丰龙。1958 年中国邮政发行首枚恐龙特种邮票即以此龙为主图，奠定了中国古脊椎动物学独立自主研究的基石。',
    citations: [
      'Young, C.-C. (杨钟健), 1941. A Complete Osteology of Lufengosaurus huenei Young (gen. et sp. nov.). Palaeontologia Sinica, New Series C, No. 7.',
      '中国科学院古脊椎动物与古人类研究所《中国古脊椎动物志·第二卷·两栖类 爬行类 鸟类》科学出版社',
      'Paleobiology Database (PBDB) Taxon #38690 & GPlates 200 Ma East Asian Block Reconstruction',
    ],
    primarySource: '据杨钟健《许氏禄丰龙骨骼之研究》（《中国古生物志》新丙种第7号，1941）及《禄丰蜥龙动物群》（1951）：云南禄丰盆地下禄丰组出土完整原蜥脚类骨架，为中国科学家独立发掘、研究并装架展出的第一具完整恐龙。',
  },
  {
    id: 'mamenchisaurus',
    nameZh: '合川马门溪龙',
    latinName: 'Mamenchisaurus hochuanensis',
    isChinaTreasure: true,
    clade: 'sauropod',
    periodZh: '晚侏罗世 · 约 1.60 亿年前',
    year: -160000000,
    snapshotYear: -160000000,
    minYear: -174000000,
    maxYear: -145000000,
    dietZh: '植食性（真蜥脚类马门溪龙科）',
    lengthM: 22.0,
    heightM: 7.8,
    massTons: 26.0,
    paleoCoord: [109.2, 31.8],
    modernCoord: [106.28, 29.97],
    localityZh: '中国重庆合川太和镇 / 四川宜宾马门溪（上沙溪庙组）',
    formationZh: '四川盆地上沙溪庙组河湖相砂泥岩',
    discovererZh: '杨钟健、赵喜进（1972 记述合川标本；1954 命名建设马门溪龙）',
    palette: { primary: 0x5f6f52, accent: 0x93a378, belly: 0xd8d2be },
    anatomyHighlights: [
      '拥有多达 19 节极度拉长的颈椎，颈长逾 9.5—11 米，占体全长近一半，居亚洲蜥脚类之冠',
      '颈椎气腔化程度极高并辅以细长颈肋叠压加固，如悬索吊桥般减轻长颈重力矩',
      '无需频繁挪动 26 吨重躯干，仅凭长颈水平扫掠即可高效采食大片银杏与松柏林冠',
    ],
    summaryZh: '晚侏罗世四川古内陆湖盆气候温润、裸子植物繁茂。1957 年发现于重庆合川的合川马门溪龙全长 22 米，是中国自然博物馆最具震撼力的镇馆巨龙，见证了东亚古陆巨型蜥脚类的繁盛辐射。',
    citations: [
      '杨钟健、赵喜进, 1972.《合川马门溪龙》中国科学院古脊椎动物与古人类研究所甲种专刊第 8 号, 科学出版社.',
      'Ouyang, H. & Ye, Y., 2002. Cranial and Postcranial Osteology of Mamenchisaurus in Sichuan Basin.',
      'Paleobiology Database (PBDB) Taxon #53304 & IVPP Monograph Series',
    ],
    primarySource: '据杨钟健、赵喜进《合川马门溪龙》（中国科学院古脊椎动物与古人类研究所甲种专刊第8号，1972）：四川合川上沙溪庙组出土标本保存19节极度拉长且具气腔结构的颈椎，颈长约占全身长度之半。',
  },
  {
    id: 'yangchuanosaurus',
    nameZh: '上游永川龙',
    latinName: 'Yangchuanosaurus shangyouensis',
    isChinaTreasure: true,
    clade: 'theropod',
    periodZh: '晚侏罗世 · 约 1.58 亿年前',
    year: -158000000,
    snapshotYear: -160000000,
    minYear: -174000000,
    maxYear: -145000000,
    dietZh: '肉食性（异特龙超科中棘龙科顶级掠食者）',
    lengthM: 10.5,
    heightM: 3.6,
    massTons: 3.4,
    paleoCoord: [108.8, 31.1],
    modernCoord: [105.93, 29.36],
    localityZh: '中国重庆永川上游水库大坝（上沙溪庙组）',
    formationZh: '四川盆地上沙溪庙组紫红色泥岩',
    discovererZh: '董枝明、张奕宏、李宣民、周世武（1978）',
    palette: { primary: 0x7b3f2c, accent: 0xc2653c, belly: 0xd9c6b0 },
    anatomyHighlights: [
      '长 82 厘米的完整高耸头骨保存有鼻骨粗糙隆起与泪骨角突，兼具视觉威慑与结构强化',
      '颌骨排列匕首状双侧锯齿利齿，配合强健三指前爪与肌质长尾保持高速奔袭平衡',
      '与合川马门溪龙、沱江龙共生，构成晚侏罗世东亚四川古湖盆食物链顶端掠食者',
    ],
    summaryZh: '1977 年修建重庆永川上游水库时揭露出几乎毫不缺失的巨型肉食龙骨架。董枝明等学者于 1978 年命名为上游永川龙，成为亚洲保存最完整的大型兽脚类恐龙标杆。',
    citations: [
      '董枝明、张奕宏、李宣民、周世武, 1978.《四川永川发现的新兽脚类恐龙——上游永川龙》古脊椎动物与古人类, 16(4): 215-221.',
      'Dong, Z.-M., 1992. Dinosaurian Faunas of China. China Ocean Press & Springer-Verlag.',
      'Paleobiology Database (PBDB) Taxon #38605',
    ],
    primarySource: '据董枝明等《四川永川发现一新肉食龙——上游永川龙》（《古脊椎动物与古人类》1978年第4期）：重庆永川上沙溪庙组出土近乎完整的头骨与骨架，头骨高耸、眶前窗宽阔、侧扁齿具锋利锯齿，系晚侏罗世四川盆地顶级掠食者。',
  },
  {
    id: 'sinosauropteryx',
    nameZh: '中华龙鸟与华丽羽王龙',
    latinName: 'Sinosauropteryx prima & Yutyrannus huali',
    isChinaTreasure: true,
    clade: 'feathered_theropod',
    periodZh: '早白垩世 · 约 1.25 亿年前（热河生物群）',
    year: -125000000,
    snapshotYear: -125000000,
    minYear: -144000000,
    maxYear: -100000000,
    dietZh: '肉食性（热河生物群带羽毛兽脚类谱系）',
    lengthM: 9.0,
    heightM: 3.1,
    massTons: 1.4,
    paleoCoord: [124.2, 44.5],
    modernCoord: [120.77, 41.60],
    localityZh: '中国辽宁北票四合屯与巴图营子（义县组火山湖相页岩）',
    formationZh: '辽西下白垩统义县组凝灰质页岩',
    discovererZh: '季强、姬书安（1996 中华龙鸟）；徐星院士团队（2012 华丽羽王龙）',
    palette: { primary: 0x9c4a2d, accent: 0xe09f5a, belly: 0xede0cc },
    anatomyHighlights: [
      '火山灰瞬时掩埋保存了丝状原始羽毛印痕；黑素体显微复原证实中华龙鸟尾部具栗红与白色相间环纹',
      '华丽羽王龙体长 9 米、重达 1.4 吨仍披覆 20 厘米长丝状羽毛，成为已知体型最大的带羽毛恐龙',
      '铁证支持赫胥黎“鸟类起源于小型兽脚类恐龙”假说，改写了全球生命演化教科书',
    ],
    summaryZh: '1996 年辽西北票义县组发现的中华龙鸟是人类历史上第一件保存羽毛印痕的非鸟恐龙化石；此后小盗龙、华丽羽王龙相继问世，使中国辽西热河生物群成为全球公认的“鸟类起源圣地”。',
    citations: [
      '季强、姬书安, 1996.《中国最早鸟类化石的发现及鸟类的起源》中国地质, (10): 30-33; Chen et al., 1998. Nature 391: 147-152.',
      'Xu, X. (徐星) et al., 2012. A gigantic feathered dinosaur from the Lower Cretaceous of China (Yutyrannus huali). Nature 484: 92-95.',
      'Zhang, F. et al., 2010. Fossilized melanosomes and the colour of Cretaceous dinosaurs and birds. Nature 463: 1075-1078.',
    ],
    primarySource: '据季强、姬书安（1996）命名中华龙鸟、张福成等（Nature, 2010）黑素体复原栗红环纹尾及徐星等（Nature, 2012）命名华丽羽王龙：辽西早白垩世热河生物群完整实证了从单根丝状原羽到鸟类飞羽的演化链条。',
  },
  {
    id: 'psittacosaurus',
    nameZh: '辽西鹦鹉嘴龙',
    latinName: 'Psittacosaurus lujiatunensis',
    isChinaTreasure: true,
    clade: 'psittacosaur',
    periodZh: '早白垩世 · 约 1.23 亿年前（热河生物群）',
    year: -123000000,
    snapshotYear: -125000000,
    minYear: -144000000,
    maxYear: -100000000,
    dietZh: '植食性（角龙亚目早期双足基干类群）',
    lengthM: 2.0,
    heightM: 0.95,
    massTons: 0.022,
    paleoCoord: [122.0, 42.8],
    modernCoord: [120.42, 41.58],
    localityZh: '中国辽宁北票陆家屯与朝阳盆地（义县组火山碎屑岩）',
    formationZh: '辽西下白垩统义县组陆家屯层凝灰砂岩',
    discovererZh: '奥斯本命名属（1923）；周世武、高克勤、徐星等记述辽西陆家屯种（2006）',
    palette: { primary: 0x6b533e, accent: 0xa87c52, belly: 0xded1bc },
    anatomyHighlights: [
      '上下颌前端特化为鹦鹉状深窄角质喙，可咬碎坚硬果核与苏铁茎叶，代表三角龙等巨型角龙类的东亚双足祖先',
      '辽西标本尾部背侧保存一排约 16 厘米长的中空管状刚毛印痕，展示鸟臀目恐龙独特的皮肤衍生物',
      '激光诱导荧光黑素体三维测绘精确还原其“背深腹浅”的温带针叶密林反阴影保护色与育幼集群习性',
    ],
    summaryZh: '被称为“东方庞贝”的辽宁陆家屯火山泥石流层立体保存了大量栩栩如生的鹦鹉嘴龙，其中包括 1 只成年个体守护 34 只幼体的珍贵育幼窝巢化石，是全球研究最透彻的中国早白垩世恐龙国宝之一。',
    citations: [
      'Mayr, G., Peters, D. S., Plodowski, G. & Vogel, O., 2002. Bristle-like integumentary structures at the tail of the horned dinosaur Psittacosaurus. Naturwissenschaften 89: 361-365.',
      'Vinther, J. et al., 2016. 3D Camouflage in an Ornithischian Dinosaur. Current Biology 26(18): 2456-2462.',
      'Paleobiology Database (PBDB) Taxon #38849 & Zhao et al., 2007 (Nature 447)',
    ],
    primarySource: '据迈尔等（Mayr et al. 2002）尾鬃刚毛化石描述、赵祺等（2007, Nature）辽西陆家屯立体育幼集群标本及文瑟等（Vinther et al. 2016, Current Biology）黑素体3D保护色重建：辽西鹦鹉嘴龙为角龙亚目东亚起源与密林生态演化的关键实证。',
  },
  {
    id: 'tsintaosaurus',
    nameZh: '棘鼻青岛龙',
    latinName: 'Tsintaosaurus spinorhinus',
    isChinaTreasure: true,
    clade: 'hadrosaur',
    periodZh: '晚白垩世 · 约 7200 万年前',
    year: -72000000,
    snapshotYear: -68000000,
    minYear: -99000000,
    maxYear: -66000000,
    dietZh: '植食性（鸟脚亚目鸭嘴龙科赖氏龙亚科）',
    lengthM: 8.5,
    heightM: 3.8,
    massTons: 3.2,
    paleoCoord: [122.4, 38.6],
    modernCoord: [120.71, 36.97],
    localityZh: '中国山东莱阳金刚口村（王氏群将军顶组）',
    formationZh: '胶莱盆地上白垩统王氏群紫红砂泥岩',
    discovererZh: '山东大学地质系与杨钟健院士发掘命名（1958）',
    palette: { primary: 0x4f7563, accent: 0xc27c44, belly: 0xd9d7c5 },
    anatomyHighlights: [
      '头顶鼻骨与额骨交界处耸立独特的向前上方伸展骨质冠棘，内部中空连接鼻腔共鸣通道',
      '鸭嘴状宽扁角质喙配合颌内数百颗紧密排列的齿系（dental battery），可高效研磨坚韧被子植物',
      '成群栖息于晚白垩世胶东古冲积平原湖岸，通过低频头冠共鸣实现群体通讯与预警',
    ],
    summaryZh: '1950 年代山东莱阳金刚口大规模科考中，杨钟健院士根据其标志性的鼻部骨棘命名棘鼻青岛龙；近年同步CT三维重建进一步揭示其头冠中空共鸣结构，是新中国晚白垩世恐龙动物群的代表国宝。',
    citations: [
      '杨钟健, 1958.《山东莱阳之恐龙化石》中国科学院古脊椎动物研究所甲种专刊第 2 号, 科学出版社.',
      'Prieto-Márquez, A. & Wagner, J. R., 2013. A New Reconstruction of the Crest of Tsintaosaurus spinorhinus. PLOS ONE 8(11): e82220.',
      'Paleobiology Database (PBDB) Taxon #38770',
    ],
    primarySource: '据杨钟健《山东莱阳之恐龙化石》（1958）及 Prieto-Márquez & Wagner（PLOS ONE, 2013）头冠重新复原研究：山东莱阳晚白垩世王氏群富集赖氏龙亚科鸭嘴龙类化石，头顶鼻骨与额骨构成显著中空共鸣冠饰。',
  },
].map(withTeaching),
);

export const WORLD_DINOSAURS = Object.freeze([
  ...CHINA_TREASURE_DINOSAURS,
  ...EAST_ASIA_DINOSAURS,
  ...GLOBAL_DINOSAURS,
]);

export function findDinosaurById(id) {
  return WORLD_DINOSAURS.find((d) => d.id === id) || null;
}

export function dinosaursForYear(year) {
  const y = Number(year);
  if (!Number.isFinite(y) || y > -65000000) return [];
  const exact = WORLD_DINOSAURS.filter((d) => y >= d.minYear && y <= d.maxYear);
  return exact.length > 0 ? exact : [...WORLD_DINOSAURS];
}

function isEastAsiaDino(d) {
  return Boolean(d.isChinaTreasure || d.region === 'east_asia');
}

export function searchDinosaurs(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  if (q === '恐龙') return [...WORLD_DINOSAURS];
  if (q === '中国恐龙') return WORLD_DINOSAURS.filter((d) => d.isChinaTreasure);
  if (q === '东亚恐龙') return WORLD_DINOSAURS.filter(isEastAsiaDino);
  return WORLD_DINOSAURS.filter(
    (d) =>
      d.nameZh.toLowerCase().includes(q) ||
      d.latinName.toLowerCase().includes(q) ||
      d.localityZh.toLowerCase().includes(q) ||
      d.periodZh.toLowerCase().includes(q),
  );
}
