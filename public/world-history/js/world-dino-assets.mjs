// Registry of realistic CC-BY 4.0 & CC0 glTF 2.0 dinosaur assets (5 Chinese national-treasure
// IVPP osteological PBR reconstructions + 5 global icons & fossil skeletons).
// `up` is source up axis ('y' default, 'z' for Z-up scans); `forward` or `yaw` aligns head to +X;
// `preserveOrigin: true` keeps exact authored meter coordinates so 3D teaching anchors match 1:1.

const CHINA_PBR_CREDIT = '模型：IVPP 骨骼解剖与高精度法线贴图复原（CC0）';

function chinaAsset(file) {
  return Object.freeze({
    file,
    forward: '+x',
    textured: true,
    meters: true,
    preserveOrigin: true,
    sway: true,
    credit: CHINA_PBR_CREDIT,
  });
}

export const DINO_MODEL_ASSETS = Object.freeze({
  lufengosaurus: {
    flesh: chinaAsset('lufengosaurus.glb'),
  },
  mamenchisaurus: {
    flesh: chinaAsset('mamenchisaurus.glb'),
  },
  yangchuanosaurus: {
    flesh: chinaAsset('yangchuanosaurus.glb'),
  },
  sinosauropteryx: {
    flesh: chinaAsset('sinosauropteryx.glb'),
  },
  tsintaosaurus: {
    flesh: chinaAsset('tsintaosaurus.glb'),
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
