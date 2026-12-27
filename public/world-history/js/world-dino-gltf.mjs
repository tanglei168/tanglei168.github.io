// Realistic CC-BY 4.0 & CC0 glTF dinosaur models and fossil skeletons (Sketchfab via Objaverse +
// Smithsonian NMNH Open Access). Models load lazily in the browser, cache per URL, clone per use,
// normalize to the procedural frame (metres, head toward +X, centred on plinth, feet at y = 0),
// and preserve PBR textures while clamping metalness <= 0.05 and roughness >= 0.68 for a natural
// museum-matte finish. Synchronous procedural meshes remain the Node test & fallback baseline.

import { patchSkinShader, applyAmbientLift } from './world-dino-skin-shader.mjs?v=20261229';

// species id -> { flesh, fossil }. `up` is source up axis ('y' default, 'z' for Z-up scans);
// `forward` or explicit `yaw` (radians around +Y) aligns the head toward +X.
export const DINO_MODEL_ASSETS = Object.freeze({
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

const cache = new Map();
let loaderPromise = null;

function assetFor(dino, fossil) {
  const entry = DINO_MODEL_ASSETS[dino?.id];
  if (!entry) return null;
  return fossil ? entry.fossil || null : entry.flesh || null;
}

export function hasDinoModel(dino, opts = {}) {
  return Boolean(assetFor(dino, Boolean(opts.fossil)));
}

export function hasDinoFossil(dino) {
  return Boolean(DINO_MODEL_ASSETS[dino?.id]?.fossil);
}

export function dinoModelCredit(dino, opts = {}) {
  return assetFor(dino, Boolean(opts.fossil))?.credit || '';
}

function getLoaders() {
  if (!loaderPromise) {
    loaderPromise = Promise.all([
      import('../vendor/three/addons/loaders/GLTFLoader.js'),
      import('../vendor/three/addons/loaders/DRACOLoader.js'),
      import('../vendor/three/addons/utils/SkeletonUtils.js'),
    ]).then(([g, d, s]) => {
      const draco = new d.DRACOLoader();
      draco.setDecoderPath(new URL('../vendor/three/addons/libs/draco/gltf/', import.meta.url).href);
      draco.setDecoderConfig({ type: 'wasm' });
      const loader = new g.GLTFLoader();
      loader.setDRACOLoader(draco);
      return { loader, cloneSkinned: s.clone };
    });
  }
  return loaderPromise;
}

function loadGltf(url) {
  if (!cache.has(url)) {
    const p = getLoaders().then(({ loader }) => loader.loadAsync(url));
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url);
}

function yawFor(forward) {
  switch (forward) {
    case '+z': return Math.PI * 0.5;
    case '-z': return -Math.PI * 0.5;
    case '-x': return Math.PI;
    default: return 0;
  }
}

function clampMatteShader(mat) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.call(mat) || 'std';
  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prev === 'function') prev.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.68);\nmetalnessFactor = min(metalnessFactor, 0.05);',
    );
  };
  mat.customProgramCacheKey = () => `${prevKey}-matte-pbr`;
}

// Preserves artist PBR textures (map, normalMap, roughnessMap, aoMap) while clamping metalness
// <= 0.05 and roughness >= 0.68 so skin and bone look organic and museum-matte, never plastic.
function prepareTexturedModel(model, fossil) {
  model.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = list.map((src) => {
      const m = src.clone();
      const name = m.name || '';
      const isCornea = /transparent/i.test(name) && /eye/i.test(name);
      const isEye = /eye/i.test(name);
      if (isCornea) {
        m.roughness = 0.22;
        m.metalness = 0;
        m.depthWrite = false;
      } else if (isEye && !fossil) {
        m.roughness = 0.34;
        m.metalness = 0;
      } else {
        m.metalness = Math.min(Number.isFinite(m.metalness) ? m.metalness : 0, 0.05);
        m.roughness = Math.max(Number.isFinite(m.roughness) ? m.roughness : 0.82, fossil ? 0.84 : 0.74);
        clampMatteShader(m);
      }
      m.needsUpdate = true;
      return m;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
    obj.castShadow = true;
    obj.receiveShadow = fossil;
    obj.frustumCulled = false;
  });
}

function reskinUntexturedSculpt(THREE, model, asset, lengthUnits, lift) {
  const cell = lengthUnits / 170;
  const mottle = lengthUnits / 8.5;
  const bellyColor = new THREE.Color(asset.belly ?? 0xd8d0be);
  const baseColor = new THREE.Color(asset.tint ?? 0x6b705c);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const srcName = obj.material?.name || '';
    const painted = asset.paint?.[srcName];
    const isEye = /eye/i.test(srcName);
    const isKeratin = Boolean(painted) && !isEye;
    const mat = new THREE.MeshStandardMaterial({
      color: painted ? new THREE.Color(painted) : baseColor.clone(),
      roughness: isEye ? 0.3 : isKeratin ? 0.68 : 0.86,
      metalness: 0,
    });
    mat.name = `${srcName || 'sculpt'}-matte`;
    if (!isEye && !isKeratin) {
      patchSkinShader(THREE, mat, {
        cell,
        mottle,
        bump: 0.36,
        belly: 0.78,
        bellyColor,
        bind: obj.matrixWorld,
        lift,
      });
    }
    obj.material = mat;
    obj.castShadow = true;
    obj.receiveShadow = false;
    obj.frustumCulled = false;
  });
}

function hasSkinnedDescendant(scene) {
  let found = false;
  scene.traverse((o) => {
    if (o.isSkinnedMesh) found = true;
  });
  return found;
}

export async function loadDinoModel(THREE, dino, opts = {}) {
  const fossil = Boolean(opts.fossil);
  const asset = assetFor(dino, fossil);
  if (!asset) throw new Error(`no model for ${dino?.id}`);
  const url = new URL(`../assets/dinos/${asset.file}`, import.meta.url).href;
  const [gltf, { cloneSkinned }] = await Promise.all([loadGltf(url), getLoaders()]);
  const model = hasSkinnedDescendant(gltf.scene) ? cloneSkinned(gltf.scene) : gltf.scene.clone(true);
  model.updateMatrixWorld(true);

  const baseYaw = Number.isFinite(asset.yaw) ? asset.yaw : yawFor(asset.forward);
  const pivot = new THREE.Group();
  pivot.name = 'dino-model-pivot';
  pivot.rotation.y = baseYaw;
  if (asset.up === 'z') {
    const orient = new THREE.Group();
    orient.rotation.x = -Math.PI * 0.5;
    orient.add(model);
    pivot.add(orient);
  } else {
    pivot.add(model);
  }
  pivot.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(pivot, true);
  const lengthUnits = Math.max(1e-6, box.max.x - box.min.x);
  const heightUnits = Math.max(1e-6, box.max.y - box.min.y);
  const L = Math.max(1.0, Number(dino?.lengthM) || 8.0);
  const H = Number(dino?.heightM) || 0;
  const sLen = L / lengthUnits;
  const s = asset.meters ? 1 : !fossil && H > 0 && sLen * heightUnits > H * 1.18 ? (H * 1.02) / heightUnits : sLen;

  let hipX = (box.min.x + box.max.x) * 0.5;
  const hipBone = asset.hip ? model.getObjectByName(asset.hip) : null;
  if (hipBone) hipX = hipBone.getWorldPosition(new THREE.Vector3()).x;
  const midZ = (box.min.z + box.max.z) * 0.5;

  const lift = opts.lift ?? { value: 0 };
  if (asset.textured !== false) prepareTexturedModel(model, fossil);
  else reskinUntexturedSculpt(THREE, model, asset, lengthUnits, lift);

  const root = new THREE.Group();
  root.name = `dino-model-${dino.id}${fossil ? '-fossil' : ''}`;
  pivot.scale.setScalar(s);
  pivot.position.set(-hipX * s, -box.min.y * s, -midZ * s);
  root.add(pivot);
  applyAmbientLift(root, lift.value, lift);

  let mixer = null;
  const clip = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0] || null;
  if (clip && !fossil) {
    mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
  }
  let last = null;
  const gentleSway = Boolean(!mixer && !fossil && asset.sway);
  root.userData.animateIdle = (t) => {
    const now = Number(t) || 0;
    if (mixer) {
      const dt = last === null ? 0 : now - last;
      last = now;
      if (dt < 0 || dt > 1) mixer.setTime(now);
      else mixer.update(dt);
    } else if (gentleSway) {
      const breath = Math.sin(now * 1.45);
      const sy = s * (1 + 0.0045 * breath);
      const sz = s * (1 + 0.0035 * breath);
      pivot.scale.set(s, sy, sz);
      pivot.position.y = -box.min.y * sy;
      pivot.rotation.y = baseYaw + Math.sin(now * 0.72) * 0.008;
    }
  };
  root.userData.animateIdle(0);
  root.userData.isModel = true;
  root.userData.fossil = fossil;
  root.userData.credit = asset.credit;
  root.userData.lengthM = L;
  return root;
}

function disposeParts(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    const m = o.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
    else m?.dispose?.();
  });
}

export async function swapInDinoModel(THREE, root, dino, opts = {}) {
  if (typeof window === 'undefined' || !root || !hasDinoModel(dino, opts)) return null;
  const token = {};
  root.userData.swapToken = token;
  let model;
  try {
    model = await loadDinoModel(THREE, dino, { fossil: opts.fossil, lift: root.userData.ambientLift });
  } catch (err) {
    return null;
  }
  if (root.userData.swapToken !== token || (opts.isStale && opts.isStale())) {
    disposeParts(model);
    return null;
  }
  for (const part of root.userData.proceduralParts || []) {
    root.remove(part);
    disposeParts(part);
  }
  root.add(model);
  root.userData.proceduralParts = [model];
  root.userData.animateIdle = model.userData.animateIdle;
  root.userData.modelCredit = model.userData.credit;
  root.userData.fossil = model.userData.fossil;
  return model;
}

export async function swapInHumanScaleModel(THREE, humanGroup) {
  if (typeof window === 'undefined' || !humanGroup) return null;
  const url = new URL('../assets/dinos/human-170m.glb', import.meta.url).href;
  let gltf;
  try {
    gltf = await loadGltf(url);
  } catch (err) {
    return null;
  }
  const model = gltf.scene.clone(true);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const h = Math.max(1e-6, box.max.y - box.min.y);
  const s = 1.7 / h;
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  model.scale.setScalar(s);
  model.position.set(-cx * s, -box.min.y * s, -cz * s);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  while (humanGroup.children.length > 0) {
    const old = humanGroup.children[0];
    humanGroup.remove(old);
    disposeParts(old);
  }
  humanGroup.add(model);
  humanGroup.userData.heightM = 1.7;
  humanGroup.userData.isHumanGlb = true;
  return model;
}
