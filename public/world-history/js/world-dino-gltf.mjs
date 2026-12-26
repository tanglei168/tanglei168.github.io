// CC0 glTF dinosaur models for exact species matches only (Quaternius Animated Dinosaur Pack for
// T. rex / Triceratops / Stegosaurus; Smithsonian NMNH Triceratops fossil scan). Models are loaded
// lazily in the browser, cached per URL, cloned per use, normalised to the procedural mesh frame
// (metres, head toward +X, hips near x=0, feet at y=0) and re-skinned with a matte object-space
// procedural skin. Procedural meshes remain the synchronous fallback (Node tests, load errors).

import { patchSkinShader, applyAmbientLift } from './world-dino-skin-shader.mjs?v=20261227';

const QUATERNIUS_CREDIT = '模型：Quaternius CC0';
const FOSSIL_CREDIT = '化石扫描：Smithsonian NMNH CC0（馆藏卧姿骨架，真实尺寸）';

// species id -> assets. `up` is the source up axis ('y' default, 'z' for Z-up scans); `forward` is
// the axis the head points to after the up-axis fix. `paint` overrides source materials by name
// (e.g. keratin horns, plates) instead of the tint remap.
export const DINO_MODEL_ASSETS = Object.freeze({
  tyrannosaurus: {
    flesh: { file: 'tyrannosaurus.glb', forward: '+z', credit: QUATERNIUS_CREDIT, hip: 'Hips', tint: 0x8a7152, belly: 0xd8c7a6 },
  },
  triceratops: {
    flesh: { file: 'triceratops.glb', forward: '+z', credit: QUATERNIUS_CREDIT, hip: 'Hips', tint: 0x7f6d52, belly: 0xd6c8ad, paint: { Purple: 0x86755a, Brown: 0xb3a07e } },
    fossil: { file: 'triceratops-fossil.glb', up: 'z', forward: '+z', credit: FOSSIL_CREDIT, draco: true, meters: true },
  },
  stegosaurus: {
    flesh: { file: 'stegosaurus.glb', forward: '+z', credit: QUATERNIUS_CREDIT, hip: 'Hips', tint: 0x87805d, belly: 0xd3c9a9, paint: { Brown: 0x9a7f62 } },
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
      import('../vendor/three/addons/utils/BufferGeometryUtils.js'),
    ]).then(([g, d, s, u]) => {
      const draco = new d.DRACOLoader();
      draco.setDecoderPath(new URL('../vendor/three/addons/libs/draco/gltf/', import.meta.url).href);
      draco.setDecoderConfig({ type: 'wasm' });
      const loader = new g.GLTFLoader();
      loader.setDRACOLoader(draco);
      return { loader, cloneSkinned: s.clone, creased: u.toCreasedNormals };
    });
  }
  return loaderPromise;
}

// Low-poly sources ship flat (faceted) normals; rebuild them creased so broad body planes shade
// smoothly while teeth, claws and plate edges stay crisp. Done once per cached asset.
function smoothFacets(scene, creased, angle) {
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    try {
      const g = obj.geometry.clone();
      g.computeBoundingBox();
      const size = g.boundingBox.getSize(g.boundingBox.min.clone());
      const k = 2000 / Math.max(1e-6, size.x, size.y, size.z);
      g.scale(k, k, k);
      const out = creased(g, angle);
      out.scale(1 / k, 1 / k, 1 / k);
      obj.geometry = out;
    } catch (err) {
      // keep original normals
    }
  });
}

function loadGltf(url, smoothAngle) {
  if (!cache.has(url)) {
    const p = getLoaders().then(async ({ loader, creased }) => {
      const gltf = await loader.loadAsync(url);
      if (smoothAngle) smoothFacets(gltf.scene, creased, smoothAngle);
      return gltf;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url);
}

// Rotation about +Y that turns the model's forward axis into +X.
function yawFor(forward) {
  switch (forward) {
    case '+z': return Math.PI * 0.5;
    case '-z': return -Math.PI * 0.5;
    case '-x': return Math.PI;
    default: return 0;
  }
}

function softenColor(THREE, color, tintHex) {
  const c = color.clone();
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (tintHex !== undefined && hsl.l > 0.035) {
    const t = new THREE.Color(tintHex);
    const th = { h: 0, s: 0, l: 0 };
    t.getHSL(th);
    // keep the model's relative light/dark pattern, but in a restrained museum palette
    const k = Math.min(1, Math.max(0, (hsl.l - 0.03) / 0.3));
    const rel = 0.82 + 0.55 * k * k * (3 - 2 * k);
    c.setHSL(th.h, th.s * 0.85, Math.min(0.6, th.l * rel));
    return c;
  }
  c.setHSL(hsl.h, hsl.s * 0.8, Math.min(0.9, hsl.l * 1.12 + 0.01));
  return c;
}

function reskinQuaternius(THREE, model, asset, lengthUnits, lift) {
  const cell = lengthUnits / 150;
  const mottle = lengthUnits / 8;
  const bellyColor = new THREE.Color(asset.belly ?? 0xd6c8ad);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const src = obj.material;
    const base = src?.color ? src.color : new THREE.Color(0x808080);
    const lum = base.r * 0.2126 + base.g * 0.7152 + base.b * 0.0722;
    const isEye = lum < 0.004;
    const paint = asset.paint?.[src?.name];
    const mat = new THREE.MeshStandardMaterial({
      color: paint ? new THREE.Color(paint) : softenColor(THREE, base, isEye ? undefined : asset.tint),
      roughness: isEye ? 0.35 : 0.88,
      metalness: 0,
    });
    mat.name = `${src?.name || 'skin'}-matte`;
    if (!isEye) {
      patchSkinShader(THREE, mat, {
        cell,
        mottle,
        bump: 0.3,
        belly: lum > 0.05 ? 0.75 : 0.35,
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

function prepareFossil(model) {
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      m.roughness = 0.9;
      m.metalness = 0;
      if (m.metalnessMap) m.metalnessMap = null;
      m.needsUpdate = true;
    }
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
}

// Returns Promise<THREE.Group> normalised to the procedural frame. opts: { fossil, lift }
export async function loadDinoModel(THREE, dino, opts = {}) {
  const fossil = Boolean(opts.fossil);
  const asset = assetFor(dino, fossil);
  if (!asset) throw new Error(`no model for ${dino?.id}`);
  const url = new URL(`../assets/dinos/${asset.file}`, import.meta.url).href;
  const [gltf, { cloneSkinned }] = await Promise.all([loadGltf(url, fossil ? 0 : 1.15), getLoaders()]);
  const model = fossil ? gltf.scene.clone(true) : cloneSkinned(gltf.scene);
  model.updateMatrixWorld(true);

  const yaw = yawFor(asset.forward);
  const pivot = new THREE.Group();
  pivot.name = 'dino-model-pivot';
  pivot.rotation.y = yaw;
  if (asset.up === 'z') {
    // Z-up source (scan): rotate so +Z becomes +Y; the -Y axis then points along +Z.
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
  const L = Math.max(1.0, Number(dino?.lengthM) || 8.0);
  // scans are in metres and curled into their museum pose: keep true size instead of stretching
  const s = asset.meters ? 1 : L / lengthUnits;

  let hipX = (box.min.x + box.max.x) * 0.5;
  const hipBone = asset.hip ? model.getObjectByName(asset.hip) : null;
  if (hipBone) hipX = hipBone.getWorldPosition(new THREE.Vector3()).x;
  const midZ = (box.min.z + box.max.z) * 0.5;

  const lift = opts.lift ?? { value: 0 };
  if (fossil) prepareFossil(model);
  else reskinQuaternius(THREE, model, asset, lengthUnits, lift);

  const root = new THREE.Group();
  root.name = `dino-model-${dino.id}${fossil ? '-fossil' : ''}`;
  pivot.scale.setScalar(s);
  pivot.position.set(-hipX * s, -box.min.y * s, -midZ * s);
  root.add(pivot);
  applyAmbientLift(root, lift.value, lift);

  let mixer = null;
  const clip = gltf.animations.find((a) => /Idle$/.test(a.name));
  if (clip && !fossil) {
    mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
  }
  let last = null;
  root.userData.animateIdle = (t) => {
    if (!mixer) return;
    const now = Number(t) || 0;
    const dt = last === null ? 0 : now - last;
    last = now;
    if (dt < 0 || dt > 1) mixer.setTime(now);
    else mixer.update(dt);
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

// Replaces the procedural (or previously swapped) parts of a buildDinosaurMesh() root with the
// loaded model, in place, so callers keep their transforms/picking/animation hooks.
// Resolves to the model group, or null when no model exists / the root went stale / loading failed.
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
