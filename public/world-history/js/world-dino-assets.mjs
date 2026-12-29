// Registry of commercial-compliant CC-BY 4.0 & CC0 glTF 2.0 dinosaur assets:
// - 5 Chinese National Treasures remodeled from verified CC BY 4.0 ZBrush close-clade sculptures
// - 5 Authentic East Asian Sketchfab CC BY 4.0 originals (+ Fighting Dinosaurs fossil scan)
// - 5 Global icons & fossil skeletons (Sketchfab CC BY 4.0 + Smithsonian NMNH CC0).

function remodelAsset(file, baseAuthor) {
  return Object.freeze({
    file,
    forward: '+x',
    textured: true,
    meters: true,
    preserveOrigin: true,
    exactAnchors: true,
    sway: true,
    credit: `模型：基于 ${baseAuthor}（CC BY 4.0 · Sketchfab）近缘高模按 IVPP 骨骼特征改编`,
  });
}

function eastAsiaAsset(file, author, extra = {}) {
  return Object.freeze({
    file,
    forward: '+x',
    textured: true,
    meters: true,
    preserveOrigin: true,
    exactAnchors: true,
    sway: true,
    credit: `模型：${author}（CC BY 4.0 · Sketchfab）`,
    ...extra,
  });
}

export const DINO_MODEL_ASSETS = Object.freeze({
  lufengosaurus: {
    flesh: remodelAsset('lufengosaurus.glb', 'Digital3dWorld'),
  },
  mamenchisaurus: {
    flesh: remodelAsset('mamenchisaurus.glb', 'Julian Johnson-Mortimer'),
  },
  yangchuanosaurus: {
    flesh: remodelAsset('yangchuanosaurus.glb', 'PAndras'),
  },
  sinosauropteryx: {
    flesh: remodelAsset('sinosauropteryx.glb', 'Julian Johnson-Mortimer & Tomas Ibar'),
  },
  psittacosaurus: {
    flesh: eastAsiaAsset('psittacosaurus.glb', 'SCANOLOGY_3D 博物馆激光扫描', {
      textured: false,
      tint: 0x6b533e,
      belly: 0xded1bc,
      paint: { CaudalBristles: 0x2c2017 },
    }),
  },
  tsintaosaurus: {
    flesh: remodelAsset('tsintaosaurus.glb', 'Digital3dWorld'),
  },
  therizinosaurus: {
    flesh: eastAsiaAsset('therizinosaurus.glb', 'Julian Johnson-Mortimer'),
  },
  deinocheirus: {
    flesh: eastAsiaAsset('deinocheirus.glb', 'Julian Johnson-Mortimer'),
  },
  velociraptor: {
    flesh: eastAsiaAsset('velociraptor.glb', 'Tomas Ibar'),
    fossil: {
      file: 'velociraptor-fossil.glb',
      forward: '+x',
      textured: true,
      meters: true,
      preserveOrigin: true,
      credit: '化石扫描：sekiri（CC BY 4.0 · Sketchfab · 格斗恐龙：伶盗龙搏斗原角龙）',
    },
  },
  gallimimus: {
    flesh: eastAsiaAsset('gallimimus.glb', 'sekiri'),
  },
  tyrannosaurus: {
    flesh: {
      file: 'tyrannosaurus.glb',
      forward: '+z',
      textured: true,
      sway: true,
      credit: '模型：Arion Digital（CC BY 4.0 · Sketchfab）',
    },
    fossil: {
      file: 'tyrannosaurus-fossil.glb',
      yaw: 0.955,
      textured: true,
      credit: '化石骨架：Rigsters（CC BY 4.0 · Sketchfab）',
    },
  },
  triceratops: {
    flesh: {
      file: 'triceratops.glb',
      forward: '+z',
      textured: true,
      sway: true,
      credit: '模型：wojciechmiedziocha（CC BY 4.0 · Sketchfab）',
    },
    fossil: {
      file: 'triceratops-fossil.glb',
      up: 'z',
      forward: '+z',
      textured: true,
      meters: true,
      credit: '化石扫描：Smithsonian NMNH（CC0 · 馆藏卧姿骨架）',
    },
  },
  stegosaurus: {
    flesh: {
      file: 'stegosaurus.glb',
      forward: '+z',
      textured: true,
      sway: true,
      credit: '模型：PAndras（CC BY 4.0 · Sketchfab）',
    },
    fossil: {
      file: 'stegosaurus-fossil.glb',
      forward: '-x',
      textured: true,
      credit: '化石骨架：Yanez Designs（CC BY 4.0 · Sketchfab）',
    },
  },
  spinosaurus: {
    flesh: {
      file: 'spinosaurus.glb',
      forward: '+z',
      textured: true,
      sway: true,
      credit: '模型：Pedro B. Goulart（CC BY 4.0 · Sketchfab）',
    },
  },
  brachiosaurus: {
    flesh: {
      file: 'brachiosaurus.glb',
      forward: '+z',
      textured: false,
      sway: true,
      tint: 0x6b705c,
      belly: 0xded8c8,
      paint: { Toes: 0x463f36, Teeth: 0xe6dcc6, Eyes: 0x201710 },
      credit: '模型：Richard Reimer（CC BY 4.0 · Sketchfab）',
    },
  },
});
