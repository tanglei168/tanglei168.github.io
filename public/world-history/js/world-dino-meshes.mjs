// Articulated Multi-Part Anatomical Three.js 3D Dinosaur Sculpture & 1.70m Human Scale Reference Builder.
// Coordinates use real meters (1.0 unit = 1.0 meter, +X forward, +Y up, ground at Y = 0).

import { CLADE_PROFILES, addMeshPart, decorateCladeFeatures } from './world-dino-clades.mjs?v=20261225';

function makeMaterials(THREE, palette = {}) {
  return {
    primary: new THREE.MeshStandardMaterial({ color: palette.primary ?? 0x6f5843, roughness: 0.62, metalness: 0.08 }),
    accent: new THREE.MeshStandardMaterial({ color: palette.accent ?? 0xb87442, roughness: 0.52, metalness: 0.12 }),
    belly: new THREE.MeshStandardMaterial({ color: palette.belly ?? 0xdcd0bc, roughness: 0.72, metalness: 0.04 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.38, metalness: 0.08 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x1c1814, roughness: 0.2, metalness: 0.25 }),
  };
}

function addLimbPair(THREE, parent, mat, boneMat, cfg) {
  const { x, hipY, zSpread, thighLen, shinLen, rTop, rBot, claws = 3 } = cfg;
  for (const side of [-1, 1]) {
    const z = side * zSpread;
    addMeshPart(
      THREE,
      parent,
      new THREE.CylinderGeometry(rTop, rTop * 0.78, thighLen, 12),
      mat,
      [x, hipY - thighLen * 0.45, z],
      [0, 0, side * 0.04 - 0.12],
    );
    addMeshPart(
      THREE,
      parent,
      new THREE.CylinderGeometry(rTop * 0.74, rBot, shinLen, 12),
      mat,
      [x + thighLen * 0.05, shinLen * 0.52, z],
      [0, 0, 0.08],
    );
    addMeshPart(
      THREE,
      parent,
      new THREE.CylinderGeometry(rBot * 1.18, rBot * 1.32, rBot * 0.7, 12),
      mat,
      [x + rBot * 0.45, rBot * 0.35, z],
    );
    for (let c = 0; c < claws; c += 1) {
      const cz = z + (c - (claws - 1) / 2) * rBot * 0.58;
      addMeshPart(
        THREE,
        parent,
        new THREE.ConeGeometry(rBot * 0.24, rBot * 0.9, 8),
        boneMat,
        [x + rBot * 1.35, rBot * 0.22, cz],
        [0, 0, -Math.PI * 0.46],
      );
    }
  }
}

function buildSegmentedChain(THREE, parent, mat, bellyMat, pts, radii) {
  const segGroup = new THREE.Group();
  parent.add(segGroup);
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 0.1;
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radii[i + 1], radii[i], len * 1.08, 12),
      i % 3 === 2 ? bellyMat : mat,
    );
    cyl.position.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    segGroup.add(cyl);
  }
  return segGroup;
}

export function buildDinosaurMesh(THREE, dino) {
  const L = Math.max(1.2, Number(dino?.lengthM) || 8.0);
  const prof = CLADE_PROFILES[dino?.clade] || CLADE_PROFILES.theropod;
  const mats = makeMaterials(THREE, dino?.palette);

  const root = new THREE.Group();
  root.name = `dino-${dino?.id || 'species'}`;

  const hipY = L * prof.hipH;
  const shoulderY = hipY * (prof.shoulderBoost || (prof.quad ? 0.98 : 0.96));
  const torsoLen = L * prof.torsoL;
  const torsoR = L * prof.torsoR;
  const shoulderX = torsoLen * 0.44;
  const hipX = -torsoLen * 0.36;

  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const torsoTilt = Math.atan2(shoulderY - hipY, shoulderX - hipX);
  addMeshPart(
    THREE,
    torsoGroup,
    new THREE.SphereGeometry(torsoR, 18, 14),
    mats.primary,
    [(shoulderX + hipX) * 0.5, (shoulderY + hipY) * 0.5, 0],
    [0, 0, torsoTilt],
    [torsoLen / (torsoR * 1.35), 1.0, 0.82],
  );
  addMeshPart(
    THREE,
    torsoGroup,
    new THREE.SphereGeometry(torsoR * 0.92, 16, 12),
    mats.belly,
    [(shoulderX + hipX) * 0.52, (shoulderY + hipY) * 0.5 - torsoR * 0.22, 0],
    [0, 0, torsoTilt],
    [torsoLen / (torsoR * 1.42), 0.78, 0.74],
  );

  addLimbPair(THREE, root, mats.primary, mats.bone, {
    x: hipX,
    hipY,
    zSpread: torsoR * 0.62,
    thighLen: hipY * 0.56,
    shinLen: hipY * 0.54,
    rTop: torsoR * 0.36,
    rBot: torsoR * 0.21,
    claws: 3,
  });

  if (prof.quad) {
    addLimbPair(THREE, root, mats.primary, mats.bone, {
      x: shoulderX,
      hipY: shoulderY,
      zSpread: torsoR * 0.58,
      thighLen: shoulderY * 0.55,
      shinLen: shoulderY * 0.53,
      rTop: torsoR * 0.31,
      rBot: torsoR * 0.2,
      claws: 3,
    });
  } else {
    const armS = prof.armScale || 0.75;
    for (const side of [-1, 1]) {
      const z = side * torsoR * 0.64;
      const armL = L * 0.095 * armS;
      addMeshPart(
        THREE,
        torsoGroup,
        new THREE.CylinderGeometry(torsoR * 0.13 * armS, torsoR * 0.1 * armS, armL, 10),
        mats.primary,
        [shoulderX + armL * 0.15, shoulderY - armL * 0.45, z],
        [0, 0, 0.55],
      );
      addMeshPart(
        THREE,
        torsoGroup,
        new THREE.ConeGeometry(torsoR * 0.06 * armS, armL * 0.45, 7),
        mats.bone,
        [shoulderX + armL * 0.42, shoulderY - armL * 0.85, z],
        [0, 0, -0.8],
      );
    }
  }

  const neckPts = [[shoulderX, shoulderY + torsoR * 0.18, 0]];
  const neckRadii = [torsoR * 0.56];
  const nSeg = prof.neckSegs;
  const segLen = (L * prof.neckL) / nSeg;
  for (let i = 1; i <= nSeg; i += 1) {
    const u = i / nSeg;
    const ang = prof.neckAng * (1 - 0.22 * u * u);
    const prev = neckPts[i - 1];
    neckPts.push([prev[0] + Math.cos(ang) * segLen, prev[1] + Math.sin(ang) * segLen, 0]);
    neckRadii.push(torsoR * (0.54 - 0.34 * u));
  }
  const neckGroup = buildSegmentedChain(THREE, torsoGroup, mats.primary, mats.belly, neckPts, neckRadii);

  const headAnchor = neckPts[neckPts.length - 1];
  const headGroup = new THREE.Group();
  headGroup.position.set(headAnchor[0], headAnchor[1], 0);
  torsoGroup.add(headGroup);

  const isBigSkull =
    dino?.clade === 'tyrannosaur' ||
    dino?.clade === 'theropod' ||
    dino?.clade === 'ceratopsian' ||
    dino?.clade === 'spinosaur';
  const headL =
    L *
    (dino?.clade === 'spinosaur'
      ? 0.15
      : isBigSkull
        ? 0.13
        : dino?.clade === 'sauropod' || dino?.clade === 'brachiosaur'
          ? 0.052
          : 0.09);
  const headH = headL * (dino?.clade === 'spinosaur' ? 0.34 : isBigSkull ? 0.56 : 0.46);
  const headW = headH * 0.78;

  addMeshPart(THREE, headGroup, new THREE.BoxGeometry(headL, headH, headW), mats.primary, [headL * 0.44, headH * 0.12, 0]);
  const jawMesh = addMeshPart(
    THREE,
    headGroup,
    new THREE.BoxGeometry(headL * 0.88, headH * 0.32, headW * 0.86),
    mats.belly,
    [headL * 0.42, -headH * 0.26, 0],
    [0, 0, -0.09],
  );
  for (const side of [-1, 1]) {
    addMeshPart(
      THREE,
      headGroup,
      new THREE.SphereGeometry(Math.max(0.015, headH * 0.13), 8, 8),
      mats.eye,
      [headL * 0.32, headH * 0.22, side * headW * 0.51],
    );
  }

  const tailPts = [[hipX - torsoR * 0.2, hipY + torsoR * 0.08, 0]];
  const tailRadii = [torsoR * 0.56];
  const tSeg = 6;
  const tStep = (L * prof.tailL) / tSeg;
  for (let i = 1; i <= tSeg; i += 1) {
    const u = i / tSeg;
    const prev = tailPts[i - 1];
    const drop = prof.quad ? -0.14 * (1 - u * 0.4) : 0.05 * Math.sin(u * Math.PI);
    tailPts.push([prev[0] - tStep, Math.max(L * 0.06, prev[1] + drop * tStep), 0]);
    tailRadii.push(Math.max(L * 0.009, torsoR * 0.52 * Math.pow(1 - u * 0.88, 1.25)));
  }
  const tailGroup = new THREE.Group();
  root.add(tailGroup);
  buildSegmentedChain(THREE, tailGroup, mats.primary, mats.belly, tailPts, tailRadii);

  decorateCladeFeatures(
    THREE,
    dino,
    mats,
    { root, torsoGroup, neckGroup, headGroup, tailGroup, neckPts, tailPts, shoulderX, shoulderY, hipY },
    L,
  );

  root.userData.dinoId = dino?.id;
  root.userData.lengthM = L;
  root.userData.animateIdle = (elapsedSec) => {
    const t = Number(elapsedSec) || 0;
    torsoGroup.position.y = Math.sin(t * 1.9) * (L * 0.004);
    headGroup.rotation.z = Math.sin(t * 1.35) * 0.045;
    jawMesh.rotation.z = -0.08 + Math.sin(t * 1.7) * 0.035;
    tailGroup.rotation.y = Math.sin(t * 1.55) * 0.075;
  };

  return root;
}

export function buildHumanScaleMesh(THREE) {
  const group = new THREE.Group();
  group.name = 'human-scale-170cm';

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x2b4c65, roughness: 0.55, metalness: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9ad8b, roughness: 0.6, metalness: 0.05 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xc99b52, roughness: 0.5, metalness: 0.1 });

  for (const side of [-1, 1]) {
    addMeshPart(THREE, group, new THREE.CylinderGeometry(0.065, 0.052, 0.84, 10), suitMat, [0, 0.42, side * 0.1]);
    addMeshPart(THREE, group, new THREE.CylinderGeometry(0.048, 0.04, 0.58, 10), suitMat, [0, 1.12, side * 0.24], [side * 0.08, 0, 0]);
  }
  addMeshPart(THREE, group, new THREE.CylinderGeometry(0.17, 0.14, 0.6, 12), suitMat, [0, 1.14, 0]);
  addMeshPart(THREE, group, new THREE.SphereGeometry(0.115, 14, 12), skinMat, [0, 1.57, 0]);
  addMeshPart(THREE, group, new THREE.CylinderGeometry(0.18, 0.21, 0.04, 16), hatMat, [0, 1.66, 0]);
  addMeshPart(THREE, group, new THREE.SphereGeometry(0.115, 12, 8), hatMat, [0, 1.68, 0], [0, 0, 0], [1, 0.55, 1]);

  group.userData.heightM = 1.7;
  return group;
}
