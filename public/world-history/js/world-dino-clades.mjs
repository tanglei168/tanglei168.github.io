// Clade-specific anatomical profiles and 3D morphological ornaments (dorsal plates, neural sails,
// horns/frills, duckbill crests, feather plumes, and serrated teeth) for Three.js dinosaur meshes.

export const CLADE_PROFILES = Object.freeze({
  sauropod: { quad: true, hipH: 0.34, torsoL: 0.24, torsoR: 0.11, neckSegs: 8, neckAng: 0.44, neckL: 0.47, tailL: 0.36 },
  brachiosaur: { quad: true, hipH: 0.41, shoulderBoost: 1.24, torsoL: 0.24, torsoR: 0.115, neckSegs: 8, neckAng: 0.98, neckL: 0.42, tailL: 0.24 },
  prosauropod: { quad: false, hipH: 0.33, torsoL: 0.28, torsoR: 0.105, neckSegs: 5, neckAng: 0.62, neckL: 0.25, tailL: 0.42, armScale: 0.95 },
  stegosaur: { quad: true, hipH: 0.37, shoulderBoost: 0.74, torsoL: 0.34, torsoR: 0.145, neckSegs: 4, neckAng: -0.08, neckL: 0.17, tailL: 0.38 },
  ceratopsian: { quad: true, hipH: 0.33, shoulderBoost: 0.92, torsoL: 0.34, torsoR: 0.15, neckSegs: 3, neckAng: 0.05, neckL: 0.11, tailL: 0.28 },
  hadrosaur: { quad: false, hipH: 0.38, torsoL: 0.32, torsoR: 0.13, neckSegs: 4, neckAng: 0.58, neckL: 0.19, tailL: 0.41, armScale: 0.95 },
  spinosaur: { quad: false, hipH: 0.31, torsoL: 0.32, torsoR: 0.11, neckSegs: 4, neckAng: 0.36, neckL: 0.18, tailL: 0.44, armScale: 1.0 },
  tyrannosaur: { quad: false, hipH: 0.36, torsoL: 0.31, torsoR: 0.125, neckSegs: 3, neckAng: 0.46, neckL: 0.14, tailL: 0.44, armScale: 0.42 },
  theropod: { quad: false, hipH: 0.35, torsoL: 0.3, torsoR: 0.115, neckSegs: 4, neckAng: 0.48, neckL: 0.16, tailL: 0.44, armScale: 0.78 },
  feathered_theropod: { quad: false, hipH: 0.35, torsoL: 0.29, torsoR: 0.105, neckSegs: 4, neckAng: 0.56, neckL: 0.18, tailL: 0.45, armScale: 0.95 },
  basal_saurischian: { quad: false, hipH: 0.39, torsoL: 0.28, torsoR: 0.095, neckSegs: 4, neckAng: 0.55, neckL: 0.2, tailL: 0.46, armScale: 0.85 },
});

export function addMeshPart(THREE, parent, geo, mat, pos, rot = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function decorateCladeFeatures(THREE, dino, mats, refs, L) {
  const clade = dino?.clade;
  const { root, torsoGroup, headGroup, tailGroup, neckPts, tailPts, shoulderX, shoulderY, hipY } = refs;

  if (clade === 'stegosaur') {
    const spine = [...neckPts.slice().reverse(), [0, hipY + L * 0.14, 0], ...tailPts.slice(1, 5)];
    for (let i = 0; i < spine.length; i += 1) {
      const p = spine[i];
      const plateH = L * (0.055 + 0.065 * Math.sin((Math.PI * (i + 1)) / (spine.length + 1)));
      const side = i % 2 === 0 ? -1 : 1;
      addMeshPart(
        THREE,
        torsoGroup,
        new THREE.ConeGeometry(plateH * 0.52, plateH, 4),
        mats.accent,
        [p[0], p[1] + plateH * 0.48, side * L * 0.018],
        [side * 0.12, Math.PI * 0.25, 0],
        [1.15, 1, 0.22],
      );
    }
    const tip = tailPts[tailPts.length - 1];
    for (const side of [-1, 1]) {
      for (const off of [0, -L * 0.035]) {
        addMeshPart(
          THREE,
          tailGroup,
          new THREE.ConeGeometry(L * 0.013, L * 0.095, 8),
          mats.bone,
          [tip[0] - off, tip[1] + L * 0.02, side * L * 0.028],
          [side * 0.72, 0, 0.3],
        );
      }
    }
  } else if (clade === 'spinosaur') {
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10;
      const sx = L * (0.14 - t * 0.31);
      const sailH = L * (0.05 + 0.125 * Math.sin(Math.PI * t));
      addMeshPart(
        THREE,
        torsoGroup,
        new THREE.BoxGeometry(L * 0.034, sailH, L * 0.012),
        i % 2 === 0 ? mats.accent : mats.primary,
        [sx, hipY + L * 0.09 + sailH * 0.45, 0],
      );
    }
    for (let i = 1; i < tailPts.length; i += 1) {
      const p = tailPts[i];
      addMeshPart(
        THREE,
        tailGroup,
        new THREE.BoxGeometry(L * 0.065, L * 0.075 * (1 - i * 0.1), L * 0.009),
        mats.accent,
        [p[0], p[1] + L * 0.018, 0],
      );
    }
  } else if (clade === 'ceratopsian') {
    addMeshPart(
      THREE,
      headGroup,
      new THREE.CylinderGeometry(L * 0.145, L * 0.135, L * 0.018, 16),
      mats.accent,
      [-L * 0.045, L * 0.065, 0],
      [0, 0, 1.05],
    );
    for (const side of [-1, 1]) {
      addMeshPart(
        THREE,
        headGroup,
        new THREE.ConeGeometry(L * 0.015, L * 0.115, 10),
        mats.bone,
        [L * 0.06, L * 0.068, side * L * 0.038],
        [0, side * 0.14, -1.18],
      );
    }
    addMeshPart(
      THREE,
      headGroup,
      new THREE.ConeGeometry(L * 0.012, L * 0.048, 8),
      mats.bone,
      [L * 0.125, L * 0.025, 0],
      [0, 0, -0.55],
    );
  } else if (clade === 'hadrosaur') {
    addMeshPart(
      THREE,
      headGroup,
      new THREE.CylinderGeometry(L * 0.008, L * 0.014, L * 0.072, 10),
      mats.accent,
      [L * 0.03, L * 0.055, 0],
      [0, 0, -0.45],
    );
  } else if (clade === 'feathered_theropod') {
    addMeshPart(
      THREE,
      headGroup,
      new THREE.BoxGeometry(L * 0.075, L * 0.036, L * 0.012),
      mats.accent,
      [L * 0.01, L * 0.042, 0],
      [0, 0, 0.22],
    );
    for (const side of [-1, 1]) {
      addMeshPart(
        THREE,
        root,
        new THREE.BoxGeometry(L * 0.07, L * 0.095, L * 0.012),
        mats.accent,
        [shoulderX + L * 0.02, shoulderY - L * 0.07, side * L * 0.078],
        [side * 0.22, 0, -0.35],
      );
    }
    const tip = tailPts[tailPts.length - 1];
    addMeshPart(
      THREE,
      tailGroup,
      new THREE.BoxGeometry(L * 0.11, L * 0.012, L * 0.085),
      mats.accent,
      [tip[0], tip[1], 0],
    );
  } else if (clade === 'brachiosaur') {
    addMeshPart(
      THREE,
      headGroup,
      new THREE.SphereGeometry(L * 0.018, 10, 10),
      mats.accent,
      [L * 0.012, L * 0.024, 0],
      [0, 0, 0],
      [1.3, 1.15, 0.7],
    );
  } else if (clade === 'tyrannosaur' || clade === 'theropod') {
    for (let t = 0; t < 5; t += 1) {
      const tx = L * (0.04 + t * 0.019);
      for (const side of [-1, 1]) {
        addMeshPart(
          THREE,
          headGroup,
          new THREE.ConeGeometry(L * 0.0045, L * 0.016, 6),
          mats.bone,
          [tx, -L * 0.016, side * L * 0.019],
          [Math.PI, 0, 0],
        );
      }
    }
    if (clade === 'theropod') {
      addMeshPart(
        THREE,
        headGroup,
        new THREE.BoxGeometry(L * 0.06, L * 0.014, L * 0.016),
        mats.accent,
        [L * 0.055, L * 0.028, 0],
      );
    }
  }
}
