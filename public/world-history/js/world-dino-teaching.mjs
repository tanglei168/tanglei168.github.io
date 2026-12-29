// Teaching-aid layer for the dinosaur exhibit (K12 science): 3D-anchored anatomy hotspots and
// evidence badges that separate fossil evidence from scientific inference.
// Hotspot anchors are metres in the normalised GLB / procedural frame: head toward +X, ground y = 0.

import { GLOBAL_DINO_TEACHING } from './world-dino-teaching-global.mjs?v=20261244';

export const EVIDENCE_KIND_ZH = Object.freeze({
  fossil: '化石直接证据',
  melanosome: '黑素体化石证据',
  inferred: '科学推测',
  none: '暂无化石证据',
});

const EVIDENCE_SUBJECT_ZH = Object.freeze({
  skeleton: '骨骼形态',
  feathers: '羽毛',
  skin: '皮肤鳞片',
  colour: '体色',
});

const EVIDENCE_TITLE_ZH = Object.freeze({
  skeleton: '身体比例和姿态依据骨骼化石复原',
  feathersfossil: '化石上直接保存了羽毛或羽茎瘤证据',
  feathersnone: '目前没有发现这种恐龙的羽毛化石，复原时不加羽毛',
  feathersinferred: '依据同科近亲化石推断体表覆有原始羽毛',
  skinfossil: '化石上直接保存了皮肤鳞片印痕',
  colourmelanosome: '依据化石中保存的黑素体（色素颗粒）显微形态复原颜色',
  colourinferred: '颜色没有化石直接证据，参考现生动物保护色科学推测',
});

const T = (part, labelZh, noteZh, anchor) =>
  Object.freeze({ part, labelZh, noteZh, anchor: Object.freeze(anchor) });

export const DINO_TEACHING = Object.freeze({
  lufengosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('claw', '拇指大爪', '前肢第一指（拇指）长着粗大弯曲的爪，可以钩拉苏铁、蕨类的枝叶，也可能用来自卫。', [1.42, 0.72, 0.19]),
      T('neck', '长颈小头', '颈部较长、头较小，牙齿像小树叶，边缘有锯齿，适合切割植物。', [2.75, 2.24, -0.07]),
      T('legs', '粗壮后肢', '后肢比前肢长而粗壮，重心靠骨盆；1941 年由杨钟健院士主持装架展出，被誉为“中国第一龙”。', [0.11, 1.04, 0.38]),
    ],
  },
  mamenchisaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('neck', '19节超长颈椎', '脖子由 19 节拉长颈椎组成，长约 10 米，接近全身长度的一半；颈椎内部充满蜂窝状气腔以减轻重量。', [6.85, 5.47, -0.23]),
      T('head', '轻巧小头骨', '和 22 米的庞大躯干相比头骨十分轻巧，勺状牙齿专门刮取银杏与松柏枝叶，整口吞入胃中研磨。', [10.16, 6.84, 0.15]),
      T('legs', '柱状承重四肢', '四肢像桥墩一样垂直撑在躯干下方，支撑约 26 吨体重，足底具厚实减震肉垫。', [2.62, 2.24, 0.70]),
      T('tail', '悬空平衡长尾', '足迹化石中几乎不见尾拖痕，说明长尾离地悬空，与前方超长颈部构成精密杠杆平衡。', [-7.55, 3.55, -0.20]),
    ],
  },
  yangchuanosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('skull', '高耸鼻嵴头骨', '长约 82 厘米的高大头骨保存有粗糙鼻骨隆起与眼眶前上方泪骨角突，兼具视觉展示与咬合力学强化。', [4.18, 3.67, 0.14]),
      T('teeth', '双侧锯齿利牙', '颌骨排列弯曲如匕首的侧扁利齿，前后缘密布细小锯齿，适合撕裂大型植食恐龙肌肉。', [4.74, 2.98, 0.16]),
      T('claw', '三指钩爪前肢', '前肢保留强健三指与锋利弯爪，手掌朝内相对，可在高速扑击时牢牢扣住猎物。', [2.81, 1.77, 0.56]),
      T('tail', '肌质平衡长尾', '尾部粗壮挺直，奔袭转向时作为动态配重平衡前方硕大头骨。', [-3.62, 3.17, 0.13]),
    ],
  },
  sinosauropteryx: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'fossil',
      colour: 'melanosome',
      colourSubjectZh: '中华龙鸟体色',
      extra: [{ subjectZh: '羽王龙体色', kind: 'inferred', titleZh: '华丽羽王龙保存了丝状羽毛印痕，但羽毛颜色属于科学推测' }],
    },
    hotspots: [
      T('feathers', '羽王龙丝状体羽', '华丽羽王龙化石直接保存了长 15—20 厘米的丝状羽毛（Xu et al. 2012），证实约 1.4 吨的大型暴龙超科依然披羽保温。', [0.62, 2.87, -0.01]),
      T('crest', '羽王龙鼻骨冠与三指前肢', '羽王龙鼻骨中线耸起粗糙骨质隆起，前肢仍保留三根带爪手指，比晚期两指霸王龙更原始。', [3.99, 2.71, 0.00]),
      T('tail-rings', '中华龙鸟环纹尾', '前景中华龙鸟尾部羽毛化石检出褐黑素体，复原出栗红与浅白相间的醒目环纹（Zhang et al. 2010）。', [1.42, 0.26, 1.32]),
      T('colour', '黑素体面罩保护色', '黑素体分布证实中华龙鸟背深腹浅、眼周具深色面罩，适应辽西森林湖岸隐蔽捕食（Smithwick et al. 2017）。', [2.37, 0.45, 1.32]),
    ],
  },
  psittacosaurus: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'fossil',
      skin: 'fossil',
      colour: 'melanosome',
      extra: [{ subjectZh: '尾鬃刚毛', kind: 'fossil', titleZh: '辽西标本尾部背侧保存一排中空管状刚毛印痕（Mayr et al. 2002）' }],
    },
    hotspots: [
      T('beak', '鹦鹉状角质喙', '吻部高而短，上下颌前端演化出酷似鹦鹉的锋利角质喙，可剪断坚果与苏铁硬叶，是角龙家族的早期祖先。', [0.92, 0.90, -0.19]),
      T('bristles', '尾部管状刚毛', '辽西热河化石在尾根背侧保存了一排长约 16 厘米的中空管状刚毛（Mayr et al. 2002），可能用于求偶或群体炫耀。', [-0.53, 0.68, 0.00]),
      T('countershade', '森林反阴影保护色', '科学家通过激光荧光分析化石色素黑素体（Vinther et al. 2016），证实它背部深褐、腹部浅淡，符合密林散射光伪装。', [0.23, 0.60, 0.01]),
    ],
  },
  tsintaosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('crest', '中空鼻骨冠棘', '头顶眼眶上方耸立向前上方倾斜的中空管状冠饰（Prieto-Márquez & Wagner 2013 修订复原），连通鼻腔作为低频共鸣器。', [3.56, 3.77, 0.01]),
      T('beak', '宽扁鸭嘴角质喙', '吻端宽扁无齿、外覆角质喙，可高效括取湖岸成片枝叶。', [4.11, 2.75, 0.08]),
      T('teeth', '数百颗研磨齿系', '颌骨两侧密布数百颗替生齿组成的“齿系”，能像磨盘一样磨碎富含纤维的晚白垩世植物。', [3.55, 2.86, 0.16]),
    ],
  },
  therizinosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'inferred', colour: 'inferred' },
    hotspots: [
      T('claws', '1米镰刀巨爪', '前肢三指长有陆生动物史上最长的角质爪（弧长可达 1 米）。力学模拟表明它不适合撕裂猎物，主要用于拉拽树枝与威慑掠食者（Lautenschlager 2014）。', [2.34, 1.58, 0.75]),
      T('pelvis', '宽大植食腹腔', '虽然属于兽脚亚目（肉食恐龙支系），但它骨盆向后宽展以容纳庞大发酵肠道，彻底转型为慢速高冠植食巨兽。', [-0.10, 2.37, 0.51]),
      T('plumage', '东亚近亲羽衣证据', '中国辽西近亲北票龙化石保存了浓密原始羽毛印痕（Xu et al. 1999），据此推断晚白垩世戈壁镰刀龙体表亦覆有羽衣。', [2.86, 4.64, 0.16]),
    ],
  },
  deinocheirus: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'inferred',
      colour: 'inferred',
      extra: [{ subjectZh: '胃石与鱼鳞胃容物', kind: 'fossil', titleZh: '2014 年完整骨架腹腔发现逾 1400 颗胃石及鱼类骨骼化石（Lee et al. 2014, Nature）' }],
    },
    hotspots: [
      T('arms', '2.4米巨型前肢', '1965 年仅发现一对长 2.4 米的三指巨臂，困扰学界近半个世纪；直到 2014 年完整标本发表才揭晓其全貌（Lee et al. 2014）。', [2.93, 1.08, 0.50]),
      T('hump', '帆状高耸驼峰', '背椎神经棘显著加高并在顶端增粗，通过韧带牵拉在背部隆起高大帆状驼峰，以平衡前方长颈与巨臂力矩。', [0.73, 3.68, 0.00]),
      T('bill', '无齿鸭嘴与杂食胃石', '吻部向两侧拓宽如琵鹭鸭嘴且完全无齿，腹腔共存 1400 余颗磨食植物胃石与鱼鳞残骸，实证河湖湿地杂食生态。', [4.42, 3.86, 0.02]),
    ],
  },
  velociraptor: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'fossil',
      colour: 'inferred',
      extra: [{ subjectZh: '展品皮肤说明', kind: 'fossil', titleZh: '尺骨化石保存羽茎瘤证实真实伶盗龙具飞羽（Turner et al. 2007）；本复原高模保留经典鳞片雕塑外观供对比教学' }],
    },
    hotspots: [
      T('sickle', '第II趾镰刀杀戮爪', '后足第二趾高高翘起不着地，避免奔跑磨损，扑上猎物如原角龙时像猛禽脚爪一样扣入软组织固定猎物（Manning et al. 2009）。', [0.16, 0.08, 0.10]),
      T('quill', '尺骨羽茎瘤与真实体型', '真实蒙古伶盗龙体长仅约 2 米、高约 0.5—0.75 米（火鸡大小），前臂尺骨保存有固定大型飞羽的“羽茎瘤”（Turner et al. 2007, Science），电影里无羽巨型形象并不准确。', [0.36, 0.35, 0.13]),
      T('tail', '骨化肌腱平衡尾', '尾椎两侧交织着细长骨化肌腱束，使长尾像平衡杆一样在急转弯和腾跃扑击时保持机身稳定；切换“化石”模式可查看著名的戈壁格斗恐龙标本。', [-0.54, 0.43, 0.00]),
    ],
  },
  gallimimus: {
    evidence: { skeleton: 'fossil', feathers: 'inferred', colour: 'inferred' },
    hotspots: [
      T('beak', '滤食/啄食无齿角质喙', '轻巧头骨前端包裹扁平无齿角质喙，边缘具细密梳状结构，可啄食戈壁绿洲嫩叶、种子与小型无脊椎动物。', [2.01, 2.13, 0.15]),
      T('metatarsus', '极速奔跑夹跖足', '胫骨显著长于股骨，第三跖骨上端被两侧跖骨夹紧锁定（夹跖构造），缓冲高速奔跑冲击，冲刺时速估计逾 50 公里。', [-0.05, 0.63, 0.12]),
      T('plumage', '似鸟龙类羽衣证据', '近亲似鸟龙化石已发现成年羽轴印痕（Zelenitsky et al. 2012, Science），证实似鸡龙在体型与覆羽外观上都酷似巨型走禽。', [0.50, 1.42, 0.15]),
    ],
  },
  ...GLOBAL_DINO_TEACHING,
});

export function teachingFor(id) {
  return DINO_TEACHING[id] || null;
}

export function evidenceTags(dino) {
  const ev = dino?.evidence;
  if (!ev) return [];
  const tags = [];
  for (const key of ['skeleton', 'feathers', 'skin', 'colour']) {
    const kind = ev[key];
    if (!kind) continue;
    const subjectZh = key === 'colour' && ev.colourSubjectZh ? ev.colourSubjectZh : EVIDENCE_SUBJECT_ZH[key];
    const titleZh = EVIDENCE_TITLE_ZH[key === 'skeleton' ? key : `${key}${kind}`] || '';
    tags.push({ subjectZh, kind: kind === 'melanosome' ? 'fossil' : kind, labelZh: EVIDENCE_KIND_ZH[kind] || '', titleZh });
  }
  for (const x of ev.extra || []) {
    tags.push({ subjectZh: x.subjectZh, kind: x.kind, labelZh: EVIDENCE_KIND_ZH[x.kind] || '', titleZh: x.titleZh || '' });
  }
  return tags;
}

export function withTeaching(entry) {
  const t = DINO_TEACHING[entry.id];
  if (!t) return Object.freeze({ ...entry, hotspots: Object.freeze([]), evidence: null });
  return Object.freeze({ ...entry, hotspots: Object.freeze([...t.hotspots]), evidence: Object.freeze({ ...t.evidence }) });
}
