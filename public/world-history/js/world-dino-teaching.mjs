// Teaching-aid layer for the dinosaur exhibit (K12 science): 3D-anchored anatomy hotspots and
// evidence badges that separate fossil evidence from scientific inference.
// Hotspot anchors are metres in the procedural / normalised GLB frame: head toward +X, hips near
// x = 0, ground at y = 0, +Z toward the viewer's default side.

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
  feathersfossil: '化石上直接保存了羽毛印痕',
  feathersnone: '目前没有发现这种恐龙的羽毛化石，复原时不加羽毛',
  feathersinferred: '依据近亲推断可能有羽毛',
  skinfossil: '化石上保存了皮肤鳞片印痕',
  colourmelanosome: '依据化石羽毛中保存的黑素体（色素颗粒）形状复原颜色',
  colourinferred: '颜色没有化石证据，参考现生动物的保护色推测',
});

const T = (part, labelZh, noteZh, anchor) => Object.freeze({ part, labelZh, noteZh, anchor: Object.freeze(anchor) });

export const DINO_TEACHING = Object.freeze({
  lufengosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('claw', '拇指大爪', '前肢第一指（拇指）长着粗大弯曲的爪，可以钩拉苏铁、蕨类的枝叶，也可能用来自卫。', [1.22, 0.86, 0.36]),
      T('neck', '长颈小头', '颈部较长、头较小，牙齿像小树叶，边缘有锯齿，适合切割植物。', [1.82, 2.26, 0]),
      T('legs', '粗壮后肢', '后肢比前肢长而粗壮，研究认为它主要用两条后腿行走；1941 年装架展出，被誉为“中国第一龙”。', [0.12, 1.18, 0.38]),
    ],
  },
  mamenchisaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('neck', '超长脖子', '脖子由 19 节颈椎组成，长约 10 米，接近全身长度的一半。颈椎里有许多气腔，像蜂窝一样又轻又结实。', [8.8, 6.75, 0]),
      T('head', '小小的头', '和巨大的身体相比，头骨非常小。勺子状的牙齿用来摘取树叶，不咀嚼，直接吞下。', [14.05, 8.15, 0.16]),
      T('legs', '柱子般的腿', '四肢像柱子一样笔直地撑在身体下方，支撑约 26 吨的体重，脚下有厚厚的肉垫。', [0.1, 2.3, 1.4]),
      T('tail', '离地的尾巴', '蜥脚类的足迹化石中几乎没有尾巴拖地的痕迹，说明尾巴是抬离地面的，和长颈一起保持平衡。', [-4.5, 3.35, 0]),
    ],
  },
  yangchuanosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('skull', '高大头骨', '头骨又高又长（约 82 厘米），鼻骨上有粗糙的隆起，眼睛前上方有小角状突起，可能用于展示。', [3.35, 4.58, 0.16]),
      T('teeth', '匕首利齿', '牙齿像弯弯的匕首，前后边缘有细小锯齿，像牛排刀一样切割猎物的肉。', [4.05, 3.78, 0.22]),
      T('claw', '三指钩爪', '前肢有三根带钩爪的手指，手掌朝内相对，可以抓住猎物，但不能像人一样翻转手腕。', [2.05, 1.98, 0.6]),
      T('tail', '平衡长尾', '尾巴长而有力，奔跑时向后伸直、离开地面，帮助身体保持平衡。', [-2.85, 3.0, 0]),
    ],
  },
  sinosauropteryx: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'fossil',
      colour: 'melanosome',
      colourSubjectZh: '中华龙鸟体色',
      extra: [{ subjectZh: '羽王龙体色', kind: 'inferred', titleZh: '羽王龙的羽毛颜色没有化石证据，是科学推测' }],
    },
    hotspots: [
      T('feathers', '羽王龙的丝状羽毛', '华丽羽王龙化石上直接保存了长约 15—20 厘米的丝状羽毛（Xu et al. 2012）。这些羽毛像绒毛，不能飞，可能帮助保暖。', [0.15, 3.46, 0]),
      T('crest', '羽王龙头冠', '羽王龙鼻骨上方有一道凹凸不平的骨质头冠，可能用于展示。它是暴龙的远亲，体长约 9 米。', [3.12, 3.88, 0.06]),
      T('tail-rings', '中华龙鸟环纹尾', '中华龙鸟尾巴的羽毛里保存了黑素体（色素颗粒），科学家据此复原出栗红色与浅色相间的环纹（Zhang et al. 2010）。', [1.74, 0.96, 1.32]),
      T('colour', '中华龙鸟保护色', '黑素体研究还显示它背部颜色深、腹部浅，眼睛周围有深色“面罩”，这样的保护色有助于隐蔽（Smithwick et al. 2017）。', [2.56, 1.08, 1.32]),
    ],
  },
  tsintaosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('crest', '头顶冠饰', '头顶耸立着由鼻骨等构成的骨质冠饰，内部可能有与鼻腔相连的通道，或许用于展示和发出低沉的叫声。', [3.08, 3.48, 0.0]),
      T('beak', '鸭子嘴', '嘴的前端宽而扁，没有牙齿，外面包着角质喙，用来切断植物。', [3.74, 2.24, 0.08]),
      T('teeth', '齿系', '嘴巴两侧有数百颗牙齿紧密排列成“齿系”，旧牙磨坏后新牙会不断长出来接替，能磨碎坚韧的植物。', [3.06, 2.28, 0.24]),
    ],
  },
  eoraptor: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('teeth', '两种牙齿', '上颌前部是向后弯、带锯齿的牙齿，后部是叶片状牙齿，说明它可能荤素都吃。', [0.4, 0.46, 0.03]),
      T('legs', '直立后腿', '两条后腿细长、直立在身体下方，体重只有约 10 千克，可以快速奔跑。', [0.04, 0.26, 0.07]),
      T('hand', '五指小手', '前肢较短，手有五根手指，前三指带爪，可以抓握小猎物。', [0.22, 0.25, 0.06]),
    ],
  },
  plateosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('hand', '朝内的手掌', '拇指带大爪。研究发现板龙的手掌只能朝向身体内侧，不能翻成手心向下撑地，所以它用两条后腿行走（Bonnan & Senter 2007）。', [1.5, 1.05, 0.42]),
      T('neck', '长颈小头', '颈部较长、头小，叶片状牙齿适合吃植物，是三叠纪最早的大型植食恐龙之一。', [2.35, 2.5, 0]),
      T('legs', '会“说话”的腿骨', '腿骨切片上的生长纹显示，成年板龙体长从 4.8 米到 10 米不等，个体差异很大（Sander & Klein 2005）。', [0.15, 1.45, 0.45]),
    ],
  },
  stegosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('plates', '背部骨板', '背上有两排交错排列的骨板，共约 17 块。骨板表面有血管沟，可能用于展示，也可能帮助调节体温。', [-0.6, 3.5, 0]),
      T('thagomizer', '尾刺', '尾巴末端有 4 根长约 60—90 厘米的骨刺。科学家在异特龙的尾椎上发现过被这种尾刺刺穿的伤口。', [-3.95, 2.05, 0.45]),
      T('throat', '喉部小骨片', '喉咙下方的皮肤里嵌着许多小骨片，像一层“护颈”，保护脖子的要害。', [2.4, 1.1, 0]),
    ],
  },
  brachiosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('forelimb', '比后腿长的前腿', '腕龙的上臂骨（肱骨）比大腿骨（股骨）还长，肩膀高、臀部低，身体向后倾斜。“腕龙”的名字就来自它的长前肢。', [4.3, 3.6, 1.5]),
      T('neck', '抬高的长颈', '脖子向上抬起，像长颈鹿一样吃高处的树叶，头可以伸到约 13 米高。', [6.6, 10.2, 0]),
      T('head', '高耸的鼻拱', '头顶有隆起的鼻骨拱，勺子状的牙齿适合剪下高处的嫩枝。', [7.9, 13.0, 0.3]),
    ],
  },
  spinosaurus: {
    evidence: {
      skeleton: 'fossil',
      feathers: 'none',
      colour: 'inferred',
      extra: [{ subjectZh: '桨状尾', kind: 'fossil', titleZh: '2020 年在摩洛哥发现了几乎完整的尾椎化石（Ibrahim et al. 2020）' }],
    },
    hotspots: [
      T('sail', '背帆', '背椎的神经棘最高约 1.65 米，撑起一面高高的“帆”，很可能用来向同类展示。', [0.7, 4.6, 0]),
      T('snout', '鳄鱼般的嘴', '吻部长而窄，牙齿呈圆锥形、没有锯齿，适合咬住滑溜溜的鱼。吻端有许多小孔，可能能感知水流变化。', [6.2, 3.75, 0.25]),
      T('tail', '桨状尾巴', '尾椎上有很高的神经棘和长长的人字骨，组成像船桨一样的尾巴，可以在水中推进（Ibrahim et al. 2020）。它游泳到底有多好，科学家还在讨论。', [-4.8, 3.0, 0]),
      T('legs', '短而致密的后腿', '后腿相对较短，骨头又厚又密，像企鹅和河马的骨头一样，能帮助它在水中下沉。', [0.25, 1.1, 0.85]),
    ],
  },
  triceratops: {
    evidence: { skeleton: 'fossil', feathers: 'none', colour: 'inferred' },
    hotspots: [
      T('horns', '三只角', '眼睛上方有两只长约 1 米的角，鼻子上方还有一只短角，“三角龙”因此得名。', [3.85, 2.55, 0.3]),
      T('frill', '实心颈盾', '颈盾是实心的厚骨板。很多颈盾上有愈合的伤痕，说明三角龙之间曾用角互相较量（Farke et al. 2009）。', [2.35, 2.6, 0.85]),
      T('beak', '鹦鹉嘴', '嘴前端是像鹦鹉一样的角质喙，后面的牙齿像剪刀一样排列，可以切断坚硬的植物。', [4.4, 1.3, 0.08]),
    ],
  },
  tyrannosaurus: {
    evidence: { skeleton: 'fossil', feathers: 'none', skin: 'fossil', colour: 'inferred' },
    hotspots: [
      T('teeth', '香蕉大牙', '牙齿又粗又长像香蕉，咬合力约 3.5 万牛顿，是已知陆生动物中最强之一，能咬碎骨头（Gignac & Erickson 2017）。', [4.5, 4.45, 0.32]),
      T('eye', '朝前的眼睛', '两只眼睛朝向前方，左右视野重叠约 55 度，能像人一样判断距离（Stevens 2006）。', [3.9, 5.05, 0.4]),
      T('arm', '短小前肢', '前肢长约 1 米，只有两根带爪的手指。虽然很短，骨骼却很粗壮，它的用途科学家还在研究。', [2.6, 2.95, 0.85]),
      T('skin', '鳞片皮肤', '皮肤印痕化石显示，霸王龙的脖子、腰部和尾巴上覆盖着细小的鳞片（Bell et al. 2017），成年个体可能没有大面积羽毛。', [-1.6, 4.1, 0.6]),
    ],
  },
});

export function teachingFor(id) {
  return DINO_TEACHING[id] || null;
}

// Returns [{ subjectZh, kind, labelZh, titleZh }] for the evidence badge row.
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

// Freezes catalog entries with their teaching fields attached (hotspots, evidence).
export function withTeaching(entry) {
  const t = DINO_TEACHING[entry.id];
  if (!t) return Object.freeze({ ...entry, hotspots: Object.freeze([]), evidence: null });
  return Object.freeze({ ...entry, hotspots: Object.freeze([...t.hotspots]), evidence: Object.freeze({ ...t.evidence }) });
}
