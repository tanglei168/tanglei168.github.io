// K12 teaching-aid layer (global non-East-Asian icons): 3D-anchored anatomy hotspots and
// evidence badges separating direct fossil evidence from scientific inference.

const T = (part, labelZh, noteZh, anchor) =>
  Object.freeze({ part, labelZh, noteZh, anchor: Object.freeze(anchor) });

export const GLOBAL_DINO_TEACHING = Object.freeze({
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
