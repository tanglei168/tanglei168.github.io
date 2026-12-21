#!/usr/bin/env node
/**
 * Build the 8 open-source extra 3D GLB assets for projects/human-body:
 *   stomach.glb, thyroid.glb, diaphragm.glb, spleen.glb,
 *   colon.glb, bladder.glb, lymph-nodes.glb, muscles.glb
 *
 * Usage:
 *   node scripts/build-extra-models.mjs --sources /tmp/anatomy-sources
 *
 * Source repositories expected under --sources (all uncompressed glTF 2.0):
 *   - stomach-3d/public/models/stomach.glb      (BodyParts3D 3.0, CC BY-SA 2.1 JP)
 *   - thyroid-3d/public/models/thyroid.glb      (BodyParts3D 4.3, CC BY-SA 2.1 JP)
 *   - intestines-3d/public/models/intestines.glb (BodyParts3D 4.3, CC BY-SA 2.1 JP)
 *   - bladder-3d/public/models/bladder.glb      (BodyParts3D 3.0, CC BY-SA 2.1 JP)
 *   - lymph-3d/public/models/lymph-node.glb     (HuBMAP HRA v1.2, CC BY 4.0)
 *   - muscles-3d/public/models/muscles.glb      (BodyParts3D 3.0, CC BY-SA 2.1 JP)
 *
 * Outputs pure uncompressed binary glTF 2.0 (.glb) with zero Draco/meshopt
 * extensions, smooth recomputed normals, PBR materials, and valid POSITION bounds.
 * Also prints normalized FIT_SIZE = 3.8 bounding boxes and node surface anchors
 * for Task 2 anatomy-data / body-layout calibration.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(PROJECT_ROOT, "public", "models");
const FIT_SIZE = 3.8;

function parseArgs(argv) {
  let sources = "/tmp/anatomy-sources";
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--sources" && argv[i + 1]) {
      sources = argv[++i];
    } else if (argv[i].startsWith("--sources=")) {
      sources = argv[i].slice("--sources=".length);
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("Usage: node scripts/build-extra-models.mjs --sources <path-to-anatomy-sources>");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${argv[i]}`);
      console.error("Usage: node scripts/build-extra-models.mjs --sources <path-to-anatomy-sources>");
      process.exit(1);
    }
  }
  return { sources: path.resolve(sources) };
}

const { sources: SOURCES_DIR } = parseArgs(process.argv);

const REQUIRED_SOURCES = {
  stomach: path.join(SOURCES_DIR, "stomach-3d/public/models/stomach.glb"),
  thyroid: path.join(SOURCES_DIR, "thyroid-3d/public/models/thyroid.glb"),
  intestines: path.join(SOURCES_DIR, "intestines-3d/public/models/intestines.glb"),
  bladder: path.join(SOURCES_DIR, "bladder-3d/public/models/bladder.glb"),
  lymph: path.join(SOURCES_DIR, "lymph-3d/public/models/lymph-node.glb"),
  muscles: path.join(SOURCES_DIR, "muscles-3d/public/models/muscles.glb"),
};

for (const [key, filePath] of Object.entries(REQUIRED_SOURCES)) {
  if (!fs.existsSync(filePath)) {
    console.error(`Missing required source (${key}): ${filePath}`);
    console.error(
      "Usage: node scripts/build-extra-models.mjs --sources <dir containing stomach-3d, thyroid-3d, intestines-3d, bladder-3d, lymph-3d, muscles-3d>",
    );
    process.exit(1);
  }
}

/* -------------------------------------------------------------------------- */
/*                               GLB Read / Write                             */
/* -------------------------------------------------------------------------- */

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString("ascii", 0, 4) !== "glTF") {
    throw new Error(`Not a GLB file: ${filePath}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
  const binLen = buf.readUInt32LE(20 + jsonLen);
  const bin = buf.subarray(20 + jsonLen + 8, 20 + jsonLen + 8 + binLen);
  return { doc, bin };
}

function readVec3(glb, accIdx) {
  const acc = glb.doc.accessors[accIdx];
  const bv = glb.doc.bufferViews[acc.bufferView];
  const stride = bv.byteStride || 12;
  const base = glb.bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const dv = new DataView(glb.bin.buffer);
  const out = new Float32Array(acc.count * 3);
  for (let i = 0; i < acc.count; i++) {
    const o = base + i * stride;
    out[i * 3] = dv.getFloat32(o, true);
    out[i * 3 + 1] = dv.getFloat32(o + 4, true);
    out[i * 3 + 2] = dv.getFloat32(o + 8, true);
  }
  return out;
}

function readIndices(glb, accIdx) {
  const acc = glb.doc.accessors[accIdx];
  const bv = glb.doc.bufferViews[acc.bufferView];
  const base = glb.bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const dv = new DataView(glb.bin.buffer);
  const out = new Uint32Array(acc.count);
  for (let i = 0; i < acc.count; i++) {
    if (acc.componentType === 5125) out[i] = dv.getUint32(base + i * 4, true);
    else if (acc.componentType === 5123) out[i] = dv.getUint16(base + i * 2, true);
    else if (acc.componentType === 5121) out[i] = dv.getUint8(base + i);
    else throw new Error(`Unsupported index componentType: ${acc.componentType}`);
  }
  return out;
}

function extractNode(glb, name) {
  const node = glb.doc.nodes.find((n) => n.name === name);
  if (!node || node.mesh === undefined) {
    throw new Error(`Node not found or has no mesh: ${name}`);
  }
  const mesh = glb.doc.meshes[node.mesh];
  const prim = mesh.primitives[0];
  const positions = readVec3(glb, prim.attributes.POSITION);
  const indices =
    prim.indices !== undefined
      ? readIndices(glb, prim.indices)
      : Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const mat = prim.material !== undefined ? glb.doc.materials[prim.material] : null;
  const color = mat?.pbrMetallicRoughness?.baseColorFactor ?? [0.7, 0.5, 0.45, 1];
  return { name, positions, indices, color: [...color] };
}

function computeBounds(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  return { min, max };
}

function combineBounds(items) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const item of items) {
    const b = computeBounds(item.positions);
    for (let k = 0; k < 3; k++) {
      if (b.min[k] < min[k]) min[k] = b.min[k];
      if (b.max[k] > max[k]) max[k] = b.max[k];
    }
  }
  return { min, max };
}

function recenterItems(items) {
  const { min, max } = combineBounds(items);
  const cx = (min[0] + max[0]) / 2;
  const cy = (min[1] + max[1]) / 2;
  const cz = (min[2] + max[2]) / 2;
  for (const item of items) {
    const p = item.positions;
    for (let i = 0; i < p.length; i += 3) {
      p[i] -= cx;
      p[i + 1] -= cy;
      p[i + 2] -= cz;
    }
  }
  return [cx, cy, cz];
}

function computeSmoothNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const e1x = positions[b] - positions[a];
    const e1y = positions[b + 1] - positions[a + 1];
    const e1z = positions[b + 2] - positions[a + 2];
    const e2x = positions[c] - positions[a];
    const e2y = positions[c + 1] - positions[a + 1];
    const e2z = positions[c + 2] - positions[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  const { min, max } = computeBounds(positions);
  const cx = (min[0] + max[0]) / 2;
  const cy = (min[1] + max[1]) / 2;
  const cz = (min[2] + max[2]) / 2;
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 1e-12) {
      normals[i] /= len;
      normals[i + 1] /= len;
      normals[i + 2] /= len;
    } else {
      const rx = positions[i] - cx;
      const ry = positions[i + 1] - cy;
      const rz = positions[i + 2] - cz;
      const rlen = Math.hypot(rx, ry, rz);
      if (rlen > 1e-12) {
        normals[i] = rx / rlen;
        normals[i + 1] = ry / rlen;
        normals[i + 2] = rz / rlen;
      } else {
        normals[i] = 0;
        normals[i + 1] = 1;
        normals[i + 2] = 0;
      }
    }
  }
  return normals;
}

function weldMesh(positions, indices, eps = 1e-5) {
  const map = new Map();
  const remap = new Uint32Array(positions.length / 3);
  const newPos = [];
  for (let i = 0; i < positions.length / 3; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const key = `${Math.round(x / eps)},${Math.round(y / eps)},${Math.round(z / eps)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = newPos.length / 3;
      map.set(key, idx);
      newPos.push(x, y, z);
    }
    remap[i] = idx;
  }
  const newIdx = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap[indices[i]];
    const b = remap[indices[i + 1]];
    const c = remap[indices[i + 2]];
    if (a !== b && b !== c && c !== a) newIdx.push(a, b, c);
  }
  return compactMesh(new Float32Array(newPos), new Uint32Array(newIdx));
}

function compactMesh(positions, indices) {
  const used = new Int32Array(positions.length / 3).fill(-1);
  const newPos = [];
  const newIdx = new Uint32Array(indices.length);
  let next = 0;
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i];
    let nv = used[v];
    if (nv === -1) {
      nv = next++;
      used[v] = nv;
      newPos.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
    }
    newIdx[i] = nv;
  }
  return { positions: new Float32Array(newPos), indices: newIdx };
}

function clipByMaxY(positions, indices, maxY) {
  const kept = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (positions[a * 3 + 1] <= maxY && positions[b * 3 + 1] <= maxY && positions[c * 3 + 1] <= maxY) {
      kept.push(a, b, c);
    }
  }
  return compactMesh(positions, new Uint32Array(kept));
}

function decimateGridCluster(positions, indices, cellSize) {
  const bins = new Map();
  const vCount = positions.length / 3;
  const remap = new Uint32Array(vCount);
  const sums = [];
  for (let i = 0; i < vCount; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const key = `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)},${Math.floor(z / cellSize)}`;
    let id = bins.get(key);
    if (id === undefined) {
      id = sums.length;
      bins.set(key, id);
      sums.push([0, 0, 0, 0]);
    }
    const s = sums[id];
    s[0] += x; s[1] += y; s[2] += z; s[3] += 1;
    remap[i] = id;
  }
  const outPos = new Float32Array(sums.length * 3);
  for (let i = 0; i < sums.length; i++) {
    const s = sums[i];
    outPos[i * 3] = s[0] / s[3];
    outPos[i * 3 + 1] = s[1] / s[3];
    outPos[i * 3 + 2] = s[2] / s[3];
  }
  const outIdx = [];
  const seen = new Set();
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap[indices[i]];
    const b = remap[indices[i + 1]];
    const c = remap[indices[i + 2]];
    if (a === b || b === c || c === a) continue;
    const min = Math.min(a, b, c);
    const max = Math.max(a, b, c);
    const mid = a + b + c - min - max;
    const triKey = `${min},${mid},${max}`;
    if (seen.has(triKey)) continue;
    seen.add(triKey);
    outIdx.push(a, b, c);
  }
  return compactMesh(outPos, new Uint32Array(outIdx));
}

function mergeParts(parts) {
  let totalV = 0;
  let totalI = 0;
  for (const p of parts) {
    totalV += p.positions.length;
    totalI += p.indices.length;
  }
  const positions = new Float32Array(totalV);
  const indices = new Uint32Array(totalI);
  let vOff = 0;
  let iOff = 0;
  for (const p of parts) {
    positions.set(p.positions, vOff);
    const baseVertex = vOff / 3;
    for (let i = 0; i < p.indices.length; i++) {
      indices[iOff + i] = p.indices[i] + baseVertex;
    }
    vOff += p.positions.length;
    iOff += p.indices.length;
  }
  return { positions, indices };
}

function pad4(buf) {
  const rem = buf.length % 4;
  return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
}

function writeGlb(outPath, { copyright, generator = "human-body build-extra-models.mjs", items }) {
  const chunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const meshes = [];
  const nodes = [];

  const pushBuffer = (typedArray, target) => {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const padded = pad4(raw);
    const bv = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.byteLength,
      ...(target ? { target } : {}),
    });
    chunks.push(padded);
    byteOffset += padded.length;
    return bv;
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const pos = item.positions instanceof Float32Array ? item.positions : new Float32Array(item.positions);
    const idx32 = item.indices instanceof Uint32Array ? item.indices : new Uint32Array(item.indices);
    const normals = computeSmoothNormals(pos, idx32);
    const { min, max } = computeBounds(pos);
    const vCount = pos.length / 3;

    const posBv = pushBuffer(pos, 34962);
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posBv,
      componentType: 5126,
      count: vCount,
      type: "VEC3",
      min,
      max,
    });

    const normBv = pushBuffer(normals, 34962);
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normBv,
      componentType: 5126,
      count: vCount,
      type: "VEC3",
    });

    const useU16 = vCount <= 65535;
    const idxArr = useU16 ? Uint16Array.from(idx32) : idx32;
    const idxBv = pushBuffer(idxArr, 34963);
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxBv,
      componentType: useU16 ? 5123 : 5125,
      count: idxArr.length,
      type: "SCALAR",
    });

    const matIdx = materials.length;
    materials.push({
      name: item.name,
      pbrMetallicRoughness: {
        baseColorFactor: item.color ?? [0.7, 0.5, 0.45, 1],
        metallicFactor: 0,
        roughnessFactor: item.roughness ?? 0.54,
      },
    });

    const meshIdx = meshes.length;
    meshes.push({
      name: item.name,
      primitives: [
        {
          attributes: { POSITION: posAcc, NORMAL: normAcc },
          indices: idxAcc,
          material: matIdx,
        },
      ],
    });
    nodes.push({ name: item.name, mesh: meshIdx });
  }

  const doc = {
    asset: { version: "2.0", generator, copyright },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(doc), "utf8");
  const jsonRem = jsonBuf.length % 4;
  if (jsonRem !== 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - jsonRem, 0x20)]);
  }
  const binBuf = Buffer.concat(chunks);
  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // BIN

  fs.writeFileSync(outPath, Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]));
  return { bytes: totalLen, doc };
}

function summarizeModel(label, items, bytes) {
  const { min, max } = combineBounds(items);
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const scale = FIT_SIZE / Math.max(size[0], size[1], size[2], 0.001);
  const verts = items.reduce((s, it) => s + it.positions.length / 3, 0);
  const tris = items.reduce((s, it) => s + it.indices.length / 3, 0);
  console.log(`\n=== ${label} ===`);
  console.log(`  bytes=${bytes} (${(bytes / 1024).toFixed(1)} KB), meshes=${items.length}, verts=${verts}, tris=${tris}`);
  console.log(`  rawBounds min=${fmt(min)} max=${fmt(max)} size=${fmt(size)}`);
  console.log(`  FIT_SIZE=3.8 scale=${scale.toFixed(4)} fitSize=${fmt(size.map((v) => v * scale))}`);
  if (items.length <= 12) {
    for (const it of items) {
      const b = computeBounds(it.positions);
      const fitCenter = [
        ((b.min[0] + b.max[0]) / 2 - center[0]) * scale,
        ((b.min[1] + b.max[1]) / 2 - center[1]) * scale,
        ((b.min[2] + b.max[2]) / 2 - center[2]) * scale,
      ];
      const fitMaxZ = (b.max[2] - center[2]) * scale;
      const fitMinZ = (b.min[2] - center[2]) * scale;
      console.log(`    node ${it.name}: fitCenter=${fmt(fitCenter)} fitZ=[${fitMinZ.toFixed(2)}, ${fitMaxZ.toFixed(2)}]`);
    }
  }
}

function fmt(arr) {
  return `[${arr.map((v) => Number(v.toFixed(3))).join(", ")}]`;
}

/* -------------------------------------------------------------------------- */
/*                               Vector Math                                  */
/* -------------------------------------------------------------------------- */

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function interp1D(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  const last = xs.length - 1;
  if (x >= xs[last]) return ys[last];
  for (let i = 0; i < last; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return ys[i] + t * (ys[i + 1] - ys[i]);
    }
  }
  return ys[last];
}

function makeFrame(origin, end, refDir) {
  const e1 = norm(sub(end, origin));
  const proj = sub(refDir, mul(e1, dot(refDir, e1)));
  const e2 = norm(len(proj) > 1e-5 ? proj : cross(e1, [0, 0, 1]));
  const e3 = cross(e1, e2);
  return { origin, length: len(sub(end, origin)), e1, e2, e3 };
}

function mapSegmentFrame(p, srcFrame, dstFrame, radialScale) {
  const v = sub(p, srcFrame.origin);
  const c1 = dot(v, srcFrame.e1) * (dstFrame.length / srcFrame.length);
  const c2 = dot(v, srcFrame.e2) * radialScale;
  const c3 = dot(v, srcFrame.e3) * radialScale;
  return [
    dstFrame.origin[0] + c1 * dstFrame.e1[0] + c2 * dstFrame.e2[0] + c3 * dstFrame.e3[0],
    dstFrame.origin[1] + c1 * dstFrame.e1[1] + c2 * dstFrame.e2[1] + c3 * dstFrame.e3[1],
    dstFrame.origin[2] + c1 * dstFrame.e1[2] + c2 * dstFrame.e2[2] + c3 * dstFrame.e3[2],
  ];
}

function transformPart(part, fn) {
  const p = part.positions;
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const q = fn([p[i], p[i + 1], p[i + 2]]);
    out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2];
  }
  return { positions: out, indices: new Uint32Array(part.indices) };
}

function catmullRom(pts, samplesPerSeg = 8) {
  const res = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      res.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        0.5 * (2 * p1[2] + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3),
      ]);
    }
  }
  res.push(pts[pts.length - 1]);
  return res;
}

function createTube(controlPts, radiusFn, radialSegs = 10, samplesPerSeg = 6) {
  const curve = catmullRom(controlPts, samplesPerSeg);
  const pos = [];
  const idx = [];
  let prevUp = [0, 0, 1];
  for (let i = 0; i < curve.length; i++) {
    const p = curve[i];
    const tVec =
      i === 0
        ? norm(sub(curve[1], curve[0]))
        : i === curve.length - 1
          ? norm(sub(curve[i], curve[i - 1]))
          : norm(sub(curve[i + 1], curve[i - 1]));
    let u = sub(prevUp, mul(tVec, dot(prevUp, tVec)));
    if (len(u) < 1e-4) u = cross(tVec, [1, 0, 0]);
    u = norm(u);
    prevUp = u;
    const v = cross(tVec, u);
    const r = typeof radiusFn === "function" ? radiusFn(i / (curve.length - 1)) : radiusFn;
    for (let j = 0; j < radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang) * r;
      const sa = Math.sin(ang) * r;
      pos.push(p[0] + u[0] * ca + v[0] * sa, p[1] + u[1] * ca + v[1] * sa, p[2] + u[2] * ca + v[2] * sa);
    }
  }
  for (let i = 0; i < curve.length - 1; i++) {
    const r0 = i * radialSegs;
    const r1 = (i + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const j1 = (j + 1) % radialSegs;
      idx.push(r0 + j, r1 + j1, r1 + j, r0 + j, r0 + j1, r1 + j1);
    }
  }
  // End caps
  const startCenter = pos.length / 3;
  pos.push(...curve[0]);
  for (let j = 0; j < radialSegs; j++) idx.push(startCenter, (j + 1) % radialSegs, j);
  const endCenter = pos.length / 3;
  pos.push(...curve[curve.length - 1]);
  const lastRing = (curve.length - 1) * radialSegs;
  for (let j = 0; j < radialSegs; j++) idx.push(endCenter, lastRing + j, lastRing + ((j + 1) % radialSegs));
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

/* -------------------------------------------------------------------------- */
/*                               1. Extra Organs                              */
/* -------------------------------------------------------------------------- */

const BP3D_CREDIT =
  "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan. See /licenses/organs-and-muscles.md";
const HUBMAP_CREDIT =
  "HuBMAP Human Reference Atlas 3D Reference Object Library (CC BY 4.0). Adapted into regional lymphatic clusters. See /licenses/organs-and-muscles.md";

function buildStomachAndSpleen() {
  const glb = readGlb(REQUIRED_SOURCES.stomach);

  // Stomach (+ trimmed lower gastroesophageal junction stump)
  const stomachRaw = extractNode(glb, "stomach");
  const esophagusRaw = extractNode(glb, "esophagus");
  const stomachWelded = weldMesh(stomachRaw.positions, stomachRaw.indices);
  const esophagusClipped = clipByMaxY(
    weldMesh(esophagusRaw.positions, esophagusRaw.indices).positions,
    weldMesh(esophagusRaw.positions, esophagusRaw.indices).indices,
    1.28,
  );
  const stomachItems = [
    { name: "stomach", ...stomachWelded, color: [0.68, 0.34, 0.25, 1], roughness: 0.54 },
    { name: "gastroesophageal-junction", ...esophagusClipped, color: [0.58, 0.27, 0.22, 1], roughness: 0.56 },
  ];
  recenterItems(stomachItems);
  const stomachOut = writeGlb(path.join(OUT_DIR, "stomach.glb"), { copyright: BP3D_CREDIT, items: stomachItems });
  summarizeModel("stomach.glb", stomachItems, stomachOut.bytes);

  // Spleen
  const spleenRaw = extractNode(glb, "spleen");
  const spleenWelded = weldMesh(spleenRaw.positions, spleenRaw.indices);
  const spleenItems = [
    { name: "spleen", ...spleenWelded, color: [0.36, 0.16, 0.27, 1], roughness: 0.55 },
  ];
  recenterItems(spleenItems);
  const spleenOut = writeGlb(path.join(OUT_DIR, "spleen.glb"), { copyright: BP3D_CREDIT, items: spleenItems });
  summarizeModel("spleen.glb", spleenItems, spleenOut.bytes);
}

function buildThyroid() {
  const glb = readGlb(REQUIRED_SOURCES.thyroid);
  const keep = [
    ["right-lobe", [0.56, 0.18, 0.14, 1]],
    ["left-lobe", [0.60, 0.20, 0.15, 1]],
    ["isthmus", [0.49, 0.14, 0.11, 1]],
    ["right-superior-parathyroid", [0.78, 0.44, 0.14, 1]],
    ["right-inferior-parathyroid", [0.74, 0.38, 0.11, 1]],
    ["left-superior-parathyroid", [0.80, 0.47, 0.16, 1]],
    ["left-inferior-parathyroid", [0.74, 0.38, 0.11, 1]],
  ];
  const items = keep.map(([name, color]) => {
    const raw = extractNode(glb, name);
    const welded = weldMesh(raw.positions, raw.indices, 1e-4);
    return { name, ...welded, color, roughness: 0.53 };
  });
  recenterItems(items);
  const out = writeGlb(path.join(OUT_DIR, "thyroid.glb"), { copyright: BP3D_CREDIT, items });
  summarizeModel("thyroid.glb", items, out.bytes);
}

function buildColon() {
  const glb = readGlb(REQUIRED_SOURCES.intestines);
  const keep = [
    ["appendix", [0.52, 0.27, 0.28, 1]],
    ["ascending-colon", [0.56, 0.36, 0.22, 1]],
    ["transverse-colon", [0.52, 0.33, 0.19, 1]],
    ["descending-colon", [0.48, 0.29, 0.16, 1]],
    ["rectum", [0.42, 0.24, 0.14, 1]],
    ["mesocolic-taenia", [0.74, 0.59, 0.36, 1]],
    ["omental-taenia", [0.70, 0.54, 0.31, 1]],
    ["free-taenia", [0.78, 0.64, 0.41, 1]],
  ];
  const items = keep.map(([name, color]) => {
    const raw = extractNode(glb, name);
    const welded = weldMesh(raw.positions, raw.indices, 1e-4);
    return { name, ...welded, color, roughness: 0.56 };
  });
  recenterItems(items);
  const out = writeGlb(path.join(OUT_DIR, "colon.glb"), { copyright: BP3D_CREDIT, items });
  summarizeModel("colon.glb", items, out.bytes);
}

function buildBladder() {
  // Strictly excludes prostate, seminal vesicles, pelvic floor, and rectum for K1–K12 gender-neutral modesty.
  const glb = readGlb(REQUIRED_SOURCES.bladder);
  const keep = [
    ["urinary-bladder", [0.68, 0.36, 0.24, 1]],
    ["right-ureter", [0.76, 0.48, 0.30, 1]],
    ["left-ureter", [0.76, 0.48, 0.30, 1]],
    ["urethra", [0.60, 0.28, 0.20, 1]],
  ];
  const items = keep.map(([name, color]) => {
    const raw = extractNode(glb, name);
    const welded = weldMesh(raw.positions, raw.indices);
    return { name, ...welded, color, roughness: 0.54 };
  });
  recenterItems(items);
  const out = writeGlb(path.join(OUT_DIR, "bladder.glb"), { copyright: BP3D_CREDIT, items });
  summarizeModel("bladder.glb", items, out.bytes);
}

function buildDiaphragm() {
  const glb = readGlb(REQUIRED_SOURCES.muscles);
  const raw = extractNode(glb, "diaphragm");
  const welded = weldMesh(raw.positions, raw.indices);
  const items = [
    { name: "diaphragm", ...welded, color: [0.60, 0.16, 0.14, 1], roughness: 0.56 },
  ];
  recenterItems(items);
  const out = writeGlb(path.join(OUT_DIR, "diaphragm.glb"), { copyright: BP3D_CREDIT, items });
  summarizeModel("diaphragm.glb", items, out.bytes);
}

function buildLymphNodes() {
  const glb = readGlb(REQUIRED_SOURCES.lymph);
  // Extract outer capsule + afferent & efferent vessels from HuBMAP lymph node,
  // cluster cleanly so ~26 anatomical instances stay well below 1.5 MB.
  const cap = decimateGridCluster(
    extractNode(glb, "capsule").positions,
    extractNode(glb, "capsule").indices,
    0.165,
  );
  const aff = decimateGridCluster(
    extractNode(glb, "afferent-vessels").positions,
    extractNode(glb, "afferent-vessels").indices,
    0.165,
  );
  const eff = decimateGridCluster(
    extractNode(glb, "efferent-vessel").positions,
    extractNode(glb, "efferent-vessel").indices,
    0.165,
  );
  const nodeProto = mergeParts([cap, aff, eff]);
  console.log(`  lymph node prototype: ${nodeProto.positions.length / 3} verts, ${nodeProto.indices.length / 3} tris`);

  // Place prototype instance oriented via simple euler XYZ + uniform scale
  function placeProto(pos, scale, rx = 0, ry = 0, rz = 0) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return transformPart(nodeProto, ([x, y, z]) => {
      let x1 = x * scale, y1 = y * scale, z1 = z * scale;
      // Rotate X
      let y2 = y1 * cx - z1 * sx;
      let z2 = y1 * sx + z1 * cx;
      // Rotate Y
      let x3 = x1 * cy + z2 * sy;
      let z3 = -x1 * sy + z2 * cy;
      // Rotate Z
      let x4 = x3 * cz - y2 * sz;
      let y4 = x3 * sz + y2 * cz;
      return [x4 + pos[0], y4 + pos[1], z3 + pos[2]];
    });
  }

  // Body-proportioned anatomy frame (matches torso y ≈ [-0.25, 4.15], x ≈ [-1.05, 1.05], z ≈ [0.05, 0.55])
  const cervical = [
    [-0.28, 4.02, 0.34, 0.085, 0.2, 0.4, 0.5],
    [-0.31, 3.84, 0.38, 0.095, -0.1, 0.6, 0.35],
    [-0.35, 3.66, 0.40, 0.088, 0.15, 0.2, 0.4],
    [-0.41, 3.49, 0.42, 0.080, 0.0, 0.5, 0.6],
    [0.28, 4.02, 0.34, 0.085, 0.2, -0.4, -0.5],
    [0.31, 3.84, 0.38, 0.095, -0.1, -0.6, -0.35],
    [0.35, 3.66, 0.40, 0.088, 0.15, -0.2, -0.4],
    [0.41, 3.49, 0.42, 0.080, 0.0, -0.5, -0.6],
  ].map(([x, y, z, s, rx, ry, rz]) => placeProto([x, y, z], s, rx, ry, rz));

  const axillary = [
    [-0.78, 3.04, 0.34, 0.095, 0.1, 0.2, -0.3],
    [-0.89, 2.94, 0.29, 0.105, -0.2, 0.4, -0.5],
    [-0.95, 2.80, 0.31, 0.090, 0.25, -0.1, -0.2],
    [-0.83, 2.72, 0.37, 0.085, 0.05, 0.5, -0.4],
    [-0.72, 2.87, 0.26, 0.082, -0.15, -0.2, -0.1],
    [0.78, 3.04, 0.34, 0.095, 0.1, -0.2, 0.3],
    [0.89, 2.94, 0.29, 0.105, -0.2, -0.4, 0.5],
    [0.95, 2.80, 0.31, 0.090, 0.25, 0.1, 0.2],
    [0.83, 2.72, 0.37, 0.085, 0.05, -0.5, 0.4],
    [0.72, 2.87, 0.26, 0.082, -0.15, 0.2, 0.1],
  ].map(([x, y, z, s, rx, ry, rz]) => placeProto([x, y, z], s, rx, ry, rz));

  const inguinal = [
    [-0.58, 0.12, 0.48, 0.095, 0.2, 0.1, -0.4],
    [-0.45, 0.02, 0.50, 0.102, 0.05, -0.2, -0.3],
    [-0.36, -0.12, 0.47, 0.088, -0.1, 0.3, -0.1],
    [-0.48, -0.26, 0.45, 0.082, 0.15, -0.1, 0.1],
    [0.58, 0.12, 0.48, 0.095, 0.2, -0.1, 0.4],
    [0.45, 0.02, 0.50, 0.102, 0.05, 0.2, 0.3],
    [0.36, -0.12, 0.47, 0.088, -0.1, -0.3, 0.1],
    [0.48, -0.26, 0.45, 0.082, 0.15, 0.1, -0.1],
  ].map(([x, y, z, s, rx, ry, rz]) => placeProto([x, y, z], s, rx, ry, rz));

  // Main thoracic duct + cisterna chyli + bilateral lumbar, iliac, subclavian, and jugular trunks
  const trunkParts = [
    // Cisterna chyli -> thoracic duct -> left venous angle
    createTube(
      [
        [0.02, 0.92, 0.24],
        [0.03, 1.18, 0.25],
        [0.04, 1.55, 0.23],
        [0.02, 2.15, 0.24],
        [0.08, 2.75, 0.28],
        [0.24, 3.22, 0.36],
        [0.40, 3.36, 0.42],
        [0.36, 3.25, 0.44],
      ],
      (t) => (t < 0.12 ? lerp(0.032, 0.058, t / 0.12) : t < 0.24 ? lerp(0.058, 0.026, (t - 0.12) / 0.12) : 0.024),
      10,
      5,
    ),
    // Right lymphatic duct (drains right upper quadrant to right venous angle)
    createTube(
      [
        [-0.36, 3.26, 0.42],
        [-0.41, 3.45, 0.42],
        [-0.35, 3.66, 0.40],
        [-0.28, 4.02, 0.34],
      ],
      0.018,
      8,
      4,
    ),
    // Left jugular trunk
    createTube(
      [
        [0.36, 3.26, 0.42],
        [0.41, 3.49, 0.42],
        [0.35, 3.66, 0.40],
        [0.28, 4.02, 0.34],
      ],
      0.018,
      8,
      4,
    ),
    // Bilateral subclavian trunks connecting venous angles to axillary nodes
    createTube(
      [
        [-0.38, 3.32, 0.42],
        [-0.58, 3.19, 0.38],
        [-0.78, 3.04, 0.34],
        [-0.89, 2.94, 0.29],
        [-0.95, 2.80, 0.31],
        [-0.83, 2.72, 0.37],
      ],
      0.018,
      8,
      4,
    ),
    createTube(
      [
        [0.38, 3.32, 0.42],
        [0.58, 3.19, 0.38],
        [0.78, 3.04, 0.34],
        [0.89, 2.94, 0.29],
        [0.95, 2.80, 0.31],
        [0.83, 2.72, 0.37],
      ],
      0.018,
      8,
      4,
    ),
    // Bilateral iliac/lumbar trunks connecting inguinal clusters up to cisterna chyli
    createTube(
      [
        [-0.48, -0.26, 0.45],
        [-0.38, -0.08, 0.47],
        [-0.45, 0.04, 0.49],
        [-0.36, 0.35, 0.38],
        [-0.18, 0.68, 0.29],
        [0.02, 0.96, 0.24],
      ],
      0.020,
      8,
      4,
    ),
    createTube(
      [
        [0.48, -0.26, 0.45],
        [0.38, -0.08, 0.47],
        [0.45, 0.04, 0.49],
        [0.36, 0.35, 0.38],
        [0.18, 0.68, 0.29],
        [0.02, 0.96, 0.24],
      ],
      0.020,
      8,
      4,
    ),
    // Small lateral inguinal branches
    createTube([[-0.58, 0.12, 0.48], [-0.45, 0.02, 0.50]], 0.015, 6, 3),
    createTube([[0.58, 0.12, 0.48], [0.45, 0.02, 0.50]], 0.015, 6, 3),
    createTube([[-0.72, 2.87, 0.26], [-0.89, 2.94, 0.29]], 0.014, 6, 3),
    createTube([[0.72, 2.87, 0.26], [0.89, 2.94, 0.29]], 0.014, 6, 3),
  ];

  // Small subtle para-aortic/mediastinal nodes along the thoracic duct for clear recognition
  const centralNodes = [
    [0.05, 1.38, 0.26, 0.075],
    [-0.08, 1.72, 0.26, 0.072],
    [0.09, 2.28, 0.28, 0.076],
    [-0.06, 2.66, 0.30, 0.072],
  ].map(([x, y, z, s]) => placeProto([x, y, z], s, 0.1, 0.3, 0.2));

  const items = [
    { name: "cervical-nodes", ...mergeParts(cervical), color: [0.36, 0.66, 0.38, 1], roughness: 0.52 },
    { name: "axillary-nodes", ...mergeParts(axillary), color: [0.32, 0.62, 0.36, 1], roughness: 0.52 },
    { name: "thoracic-duct", ...mergeParts([...trunkParts, ...centralNodes]), color: [0.24, 0.54, 0.38, 1], roughness: 0.50 },
    { name: "inguinal-nodes", ...mergeParts(inguinal), color: [0.40, 0.68, 0.35, 1], roughness: 0.52 },
  ];
  recenterItems(items);
  const out = writeGlb(path.join(OUT_DIR, "lymph-nodes.glb"), { copyright: HUBMAP_CREDIT, items });
  summarizeModel("lymph-nodes.glb", items, out.bytes);
}

/* -------------------------------------------------------------------------- */
/*                               2. Muscles GLB                               */
/* -------------------------------------------------------------------------- */

function buildHumanBodyEnvelope() {
  const hb = readGlb(path.join(PROJECT_ROOT, "public", "models", "human-body.glb"));
  // Combine Neutral teaching body + Privacy shorts triangles (same vertex pool).
  const allPos = readVec3(hb, hb.doc.meshes[0].primitives[0].attributes.POSITION);
  const triParts = [];
  for (const node of hb.doc.nodes) {
    const prim = hb.doc.meshes[node.mesh].primitives[0];
    const p = readVec3(hb, prim.attributes.POSITION);
    const ix = readIndices(hb, prim.indices);
    if (p.length !== allPos.length) {
      throw new Error("Unexpected vertex buffer layout in human-body.glb");
    }
    triParts.push(ix);
  }
  const totalIdx = triParts.reduce((s, a) => s + a.length, 0);
  const allIdx = new Uint32Array(totalIdx);
  let off = 0;
  for (const a of triParts) {
    allIdx.set(a, off);
    off += a.length;
  }
  return { positions: allPos, indices: allIdx };
}

// Fast Möller-Trumbore ray-triangle intersection returning t >= 0 or Infinity
function rayTri(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
  const hx = dy * e2z - dz * e2y;
  const hy = dz * e2x - dx * e2z;
  const hz = dx * e2y - dy * e2x;
  const a = e1x * hx + e1y * hy + e1z * hz;
  if (a > -1e-7 && a < 1e-7) return Infinity;
  const f = 1 / a;
  const sx = ox - ax, sy = oy - ay, sz = oz - az;
  const u = f * (sx * hx + sy * hy + sz * hz);
  if (u < 0 || u > 1) return Infinity;
  const qx = sy * e1z - sz * e1y;
  const qy = sz * e1x - sx * e1z;
  const qz = sx * e1y - sy * e1x;
  const v = f * (dx * qx + dy * qy + dz * qz);
  if (v < 0 || u + v > 1) return Infinity;
  const t = f * (e2x * qx + e2y * qy + e2z * qz);
  return t > 1e-5 ? t : Infinity;
}

function fillPolarGrid(grid, nT, nTheta, { conservativeWideGap = 0 } = {}) {
  // First fill missing angular cells within every populated slice.
  for (let ti = 0; ti < nT; ti++) {
    const rowOff = ti * nTheta;
    let hasFinite = false;
    for (let ai = 0; ai < nTheta; ai++) {
      if (Number.isFinite(grid[rowOff + ai])) {
        hasFinite = true;
        break;
      }
    }
    if (!hasFinite) continue;
    const orig = grid.subarray(rowOff, rowOff + nTheta).slice();
    for (let ai = 0; ai < nTheta; ai++) {
      if (Number.isFinite(orig[ai])) continue;
      let dL = 1;
      while (dL < nTheta && !Number.isFinite(orig[(ai - dL + nTheta) % nTheta])) dL++;
      let dR = 1;
      while (dR < nTheta && !Number.isFinite(orig[(ai + dR) % nTheta])) dR++;
      const vL = orig[(ai - dL + nTheta) % nTheta];
      const vR = orig[(ai + dR) % nTheta];
      const gap = dL + dR - 1;
      grid[rowOff + ai] =
        conservativeWideGap > 0 && gap >= conservativeWideGap
          ? Math.min(vL, vR)
          : lerp(vL, vR, dL / (dL + dR));
    }
  }
  // Then fill any completely empty slices from the nearest populated axial slice.
  const populated = [];
  for (let ti = 0; ti < nT; ti++) {
    if (Number.isFinite(grid[ti * nTheta])) populated.push(ti);
  }
  if (!populated.length) {
    throw new Error("Polar LUT has zero finite skin intersections");
  }
  for (let ti = 0; ti < nT; ti++) {
    const rowOff = ti * nTheta;
    if (Number.isFinite(grid[rowOff])) continue;
    let best = populated[0];
    let bestDist = Math.abs(ti - best);
    for (let k = 1; k < populated.length; k++) {
      const d = Math.abs(ti - populated[k]);
      if (d < bestDist) {
        best = populated[k];
        bestDist = d;
      }
    }
    const srcOff = best * nTheta;
    for (let ai = 0; ai < nTheta; ai++) {
      grid[rowOff + ai] = grid[srcOff + ai];
    }
  }
}

function projectS(q, lut) {
  const vx = q[0] - lut.frame.origin[0];
  const vy = q[1] - lut.frame.origin[1];
  const vz = q[2] - lut.frame.origin[2];
  return vx * lut.frame.e1[0] + vy * lut.frame.e1[1] + vz * lut.frame.e1[2];
}

function buildPolarLUT(
  skin,
  origin,
  end,
  upRef,
  nT,
  nTheta,
  maxDist,
  xFilter = null,
  tPad = 0.0,
  options = {},
) {
  const { conservativeWideGap = 0, useSliceCentroid = false } = options;
  const frame = makeFrame(origin, end, upRef);
  const L = frame.length;
  // Filter candidate triangles within a generous bounding tube around the segment
  const tris = [];
  const p = skin.positions;
  const ix = skin.indices;
  const pad = maxDist + 0.15;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const ax = p[a], ay = p[a + 1], az = p[a + 2];
    const bx = p[b], by = p[b + 1], bz = p[b + 2];
    const cx = p[c], cy = p[c + 1], cz = p[c + 2];
    if (xFilter) {
      const mx = (ax + bx + cx) / 3;
      const my = (ay + by + cy) / 3;
      if (!xFilter(mx, my)) continue;
    }
    // Check axial projection of centroid roughly within [-tPad, L + tPad]
    const vx = (ax + bx + cx) / 3 - origin[0];
    const vy = (ay + by + cy) / 3 - origin[1];
    const vz = (az + bz + cz) / 3 - origin[2];
    const proj = vx * frame.e1[0] + vy * frame.e1[1] + vz * frame.e1[2];
    if (proj < -tPad - 0.35 || proj > L + tPad + 0.35) continue;
    const r2 = vx * vx + vy * vy + vz * vz - proj * proj;
    if (r2 > pad * pad) continue;
    tris.push(ax, ay, az, bx, by, bz, cx, cy, cz, proj);
  }

  const centers = new Float32Array(nT * 2);
  if (useSliceCentroid) {
    const candVerts = [];
    for (let i = 0; i < p.length; i += 3) {
      const vx0 = p[i], vy0 = p[i + 1], vz0 = p[i + 2];
      if (xFilter && !xFilter(vx0, vy0)) continue;
      const vx = vx0 - origin[0];
      const vy = vy0 - origin[1];
      const vz = vz0 - origin[2];
      const proj = vx * frame.e1[0] + vy * frame.e1[1] + vz * frame.e1[2];
      if (proj < -tPad - 0.25 || proj > L + tPad + 0.25) continue;
      const c2 = vx * frame.e2[0] + vy * frame.e2[1] + vz * frame.e2[2];
      const c3 = vx * frame.e3[0] + vy * frame.e3[1] + vz * frame.e3[2];
      if (c2 * c2 + c3 * c3 > pad * pad) continue;
      candVerts.push(proj, c2, c3);
    }
    const valid = [];
    for (let ti = 0; ti < nT; ti++) {
      const s = -tPad + ((ti + 0.5) / nT) * (L + 2 * tPad);
      let s2 = 0, s3 = 0, cnt = 0;
      for (let k = 0; k < candVerts.length; k += 3) {
        if (Math.abs(candVerts[k] - s) <= 0.12) {
          s2 += candVerts[k + 1];
          s3 += candVerts[k + 2];
          cnt++;
        }
      }
      if (cnt >= 8) {
        centers[ti * 2] = s2 / cnt;
        centers[ti * 2 + 1] = s3 / cnt;
        valid.push(ti);
      } else {
        centers[ti * 2] = NaN;
        centers[ti * 2 + 1] = NaN;
      }
    }
    for (let ti = 0; ti < nT; ti++) {
      if (Number.isFinite(centers[ti * 2])) continue;
      if (!valid.length) {
        centers[ti * 2] = 0;
        centers[ti * 2 + 1] = 0;
        continue;
      }
      let best = valid[0];
      let bestDist = Math.abs(ti - best);
      for (let k = 1; k < valid.length; k++) {
        const d = Math.abs(ti - valid[k]);
        if (d < bestDist) {
          best = valid[k];
          bestDist = d;
        }
      }
      centers[ti * 2] = centers[best * 2];
      centers[ti * 2 + 1] = centers[best * 2 + 1];
    }
  }

  const grid = new Float32Array(nT * nTheta).fill(Infinity);
  for (let ti = 0; ti < nT; ti++) {
    const s = -tPad + ((ti + 0.5) / nT) * (L + 2 * tPad);
    const oc2 = centers[ti * 2];
    const oc3 = centers[ti * 2 + 1];
    const ox = origin[0] + s * frame.e1[0] + oc2 * frame.e2[0] + oc3 * frame.e3[0];
    const oy = origin[1] + s * frame.e1[1] + oc2 * frame.e2[1] + oc3 * frame.e3[1];
    const oz = origin[2] + s * frame.e1[2] + oc2 * frame.e2[2] + oc3 * frame.e3[2];
    // Local slice triangles
    const sliceTris = [];
    for (let k = 0; k < tris.length; k += 10) {
      if (Math.abs(tris[k + 9] - s) <= 0.32) sliceTris.push(k);
    }
    for (let ai = 0; ai < nTheta; ai++) {
      const ang = (ai / nTheta) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = frame.e2[0] * ca + frame.e3[0] * sa;
      const dy = frame.e2[1] * ca + frame.e3[1] * sa;
      const dz = frame.e2[2] * ca + frame.e3[2] * sa;
      let best = Infinity;
      for (let m = 0; m < sliceTris.length; m++) {
        const k = sliceTris[m];
        const t = rayTri(
          ox, oy, oz, dx, dy, dz,
          tris[k], tris[k + 1], tris[k + 2],
          tris[k + 3], tris[k + 4], tris[k + 5],
          tris[k + 6], tris[k + 7], tris[k + 8],
        );
        if (t < best && t <= maxDist) best = t;
      }
      grid[ti * nTheta + ai] = best;
    }
  }
  fillPolarGrid(grid, nT, nTheta, { conservativeWideGap });
  return { frame, nT, nTheta, tPad, L, grid, centers };
}

function clampAgainstLUT(q, lut, shrinkFactor = 0.945, minAllowedT = -Infinity, maxAllowedT = Infinity) {
  const vx = q[0] - lut.frame.origin[0];
  const vy = q[1] - lut.frame.origin[1];
  const vz = q[2] - lut.frame.origin[2];
  const s = vx * lut.frame.e1[0] + vy * lut.frame.e1[1] + vz * lut.frame.e1[2];
  if (s < minAllowedT || s > maxAllowedT) return { q, clamped: false, outside: false };
  const tf = clamp(((s + lut.tPad) / (lut.L + 2 * lut.tPad)) * lut.nT - 0.5, 0, lut.nT - 1.001);
  const ti0 = Math.floor(tf);
  const ti1 = Math.min(lut.nT - 1, ti0 + 1);
  const wT = tf - ti0;
  const oc2 = lut.centers ? lerp(lut.centers[ti0 * 2], lut.centers[ti1 * 2], wT) : 0;
  const oc3 = lut.centers ? lerp(lut.centers[ti0 * 2 + 1], lut.centers[ti1 * 2 + 1], wT) : 0;
  const c2 = vx * lut.frame.e2[0] + vy * lut.frame.e2[1] + vz * lut.frame.e2[2] - oc2;
  const c3 = vx * lut.frame.e3[0] + vy * lut.frame.e3[1] + vz * lut.frame.e3[2] - oc3;
  const r = Math.hypot(c2, c3);
  if (r < 1e-5) return { q, clamped: false, outside: false };
  let ang = Math.atan2(c3, c2);
  if (ang < 0) ang += Math.PI * 2;
  const af = (ang / (Math.PI * 2)) * lut.nTheta;
  const ai0 = Math.floor(af) % lut.nTheta;
  const ai1 = (ai0 + 1) % lut.nTheta;
  const wA = af - Math.floor(af);
  const skinR0 = lerp(lut.grid[ti0 * lut.nTheta + ai0], lut.grid[ti0 * lut.nTheta + ai1], wA);
  const skinR1 = lerp(lut.grid[ti1 * lut.nTheta + ai0], lut.grid[ti1 * lut.nTheta + ai1], wA);
  const skinR = lerp(skinR0, skinR1, wT);
  const targetR = skinR * shrinkFactor;
  if (r > targetR) {
    const scale = targetR / r;
    const nc2 = oc2 + c2 * scale;
    const nc3 = oc3 + c3 * scale;
    return {
      q: [
        lut.frame.origin[0] + s * lut.frame.e1[0] + nc2 * lut.frame.e2[0] + nc3 * lut.frame.e3[0],
        lut.frame.origin[1] + s * lut.frame.e1[1] + nc2 * lut.frame.e2[1] + nc3 * lut.frame.e3[1],
        lut.frame.origin[2] + s * lut.frame.e1[2] + nc2 * lut.frame.e2[2] + nc3 * lut.frame.e3[2],
      ],
      clamped: true,
      outside: r > skinR,
    };
  }
  return { q, clamped: false, outside: false };
}

function buildTorsoLUT(skin, nY = 64, nTheta = 72) {
  const yMin = -0.35;
  const yMax = 5.45;
  const midZAt = (y) =>
    interp1D(
      y,
      [-0.35, 0.2, 1.0, 1.5, 2.0, 2.5, 3.0, 3.35, 3.8, 4.1, 4.5, 4.7, 5.0, 5.45],
      [0.09, 0.09, 0.30, 0.41, 0.44, 0.35, 0.24, 0.16, 0.14, 0.45, 0.45, 0.39, 0.38, 0.42],
    );
  const maxWidthAt = (y) => (y > 3.65 ? 0.78 : y < 3.05 ? 1.08 : 1.24);
  const p = skin.positions;
  const ix = skin.indices;
  const tris = [];
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const my = (p[a + 1] + p[b + 1] + p[c + 1]) / 3;
    if (my < yMin - 0.3 || my > yMax + 0.3) continue;
    const mx = Math.abs((p[a] + p[b] + p[c]) / 3);
    if (mx > maxWidthAt(my) + 0.18) continue;
    tris.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2], my);
  }
  const grid = new Float32Array(nY * nTheta).fill(Infinity);
  for (let yi = 0; yi < nY; yi++) {
    const y = yMin + ((yi + 0.5) / nY) * (yMax - yMin);
    const cz = midZAt(y);
    const maxR = maxWidthAt(y) + 0.15;
    const slice = [];
    for (let k = 0; k < tris.length; k += 10) {
      if (Math.abs(tris[k + 9] - y) <= 0.24) slice.push(k);
    }
    for (let ai = 0; ai < nTheta; ai++) {
      const ang = (ai / nTheta) * Math.PI * 2;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      let best = Infinity;
      for (let m = 0; m < slice.length; m++) {
        const k = slice[m];
        const t = rayTri(
          0, y, cz, dx, 0, dz,
          tris[k], tris[k + 1], tris[k + 2],
          tris[k + 3], tris[k + 4], tris[k + 5],
          tris[k + 6], tris[k + 7], tris[k + 8],
        );
        if (t < best && t <= maxR) best = t;
      }
      grid[yi * nTheta + ai] = best;
    }
  }
  fillPolarGrid(grid, nY, nTheta);
  return { yMin, yMax, nY, nTheta, midZAt, grid };
}

function clampAgainstTorso(q, lut, shrinkFactor = 0.945) {
  if (q[1] < lut.yMin || q[1] > lut.yMax) return { q, clamped: false, outside: false };
  const cz = lut.midZAt(q[1]);
  const vx = q[0];
  const vz = q[2] - cz;
  const r = Math.hypot(vx, vz);
  if (r < 1e-5) return { q, clamped: false, outside: false };
  let ang = Math.atan2(vz, vx);
  if (ang < 0) ang += Math.PI * 2;
  const yf = clamp(((q[1] - lut.yMin) / (lut.yMax - lut.yMin)) * lut.nY - 0.5, 0, lut.nY - 1.001);
  const yi0 = Math.floor(yf);
  const yi1 = Math.min(lut.nY - 1, yi0 + 1);
  const wY = yf - yi0;
  const af = (ang / (Math.PI * 2)) * lut.nTheta;
  const ai0 = Math.floor(af) % lut.nTheta;
  const ai1 = (ai0 + 1) % lut.nTheta;
  const wA = af - Math.floor(af);
  const skinR0 = lerp(lut.grid[yi0 * lut.nTheta + ai0], lut.grid[yi0 * lut.nTheta + ai1], wA);
  const skinR1 = lerp(lut.grid[yi1 * lut.nTheta + ai0], lut.grid[yi1 * lut.nTheta + ai1], wA);
  const skinR = lerp(skinR0, skinR1, wY);
  if (!Number.isFinite(skinR)) return { q, clamped: false, outside: false };
  const targetR = skinR * shrinkFactor;
  if (r > targetR) {
    const scale = targetR / r;
    return { q: [vx * scale, q[1], cz + vz * scale], clamped: true, outside: r > skinR };
  }
  return { q, clamped: false, outside: false };
}

const EXCLUDED_MUSCLES = new Set([
  "diaphragm",
  "pubococcygeus",
  "puborectalis",
  "iliococcygeus",
  "coccygeus",
  "external-anal-sphincter",
]);

const UPPER_ARM_MUSCLES = new Set([
  "biceps-brachii", "brachialis", "coracobrachialis", "triceps-brachii", "anconeus",
]);
const SHOULDER_BRIDGE_MUSCLES = new Set([
  "deltoid", "supraspinatus", "infraspinatus", "teres-minor", "teres-major", "subscapularis",
]);
const PECTORAL_LAT_BRIDGE = new Set(["pectoralis-major", "latissimus-dorsi"]);
const FOREARM_MUSCLES = new Set([
  "brachioradialis", "pronator-teres", "flexor-carpi-radialis", "palmaris-longus",
  "flexor-carpi-ulnaris", "flexor-digitorum-superficialis", "flexor-digitorum-profundus",
  "flexor-pollicis-longus", "pronator-quadratus", "supinator",
  "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum",
  "extensor-digiti-minimi", "extensor-carpi-ulnaris", "abductor-pollicis-longus",
  "extensor-pollicis-brevis", "extensor-pollicis-longus", "extensor-indicis",
]);
const HAND_MUSCLES = new Set([
  "abductor-pollicis-brevis", "flexor-pollicis-brevis", "opponens-pollicis",
  "adductor-pollicis", "abductor-digiti-minimi-hand", "flexor-digiti-minimi-brevis-hand",
  "opponens-digiti-minimi-hand", "lumbricals-hand", "palmar-interossei", "dorsal-interossei-hand",
]);
const HIP_BRIDGE_MUSCLES = new Set([
  "gluteus-maximus", "gluteus-medius", "gluteus-minimus", "tensor-fasciae-latae",
  "piriformis", "gemellus-superior", "obturator-internus", "gemellus-inferior",
  "quadratus-femoris", "obturator-externus",
]);
const THIGH_MUSCLES = new Set([
  "sartorius", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius",
  "pectineus", "adductor-longus", "adductor-brevis", "adductor-magnus", "adductor-minimus",
  "gracilis", "biceps-femoris", "semitendinosus", "semimembranosus",
]);
const LOWER_LEG_MUSCLES = new Set([
  "tibialis-anterior", "extensor-hallucis-longus", "extensor-digitorum-longus",
  "fibularis-tertius", "fibularis-longus", "fibularis-brevis", "gastrocnemius", "soleus",
  "plantaris", "calcaneal-tendon", "popliteus", "flexor-digitorum-longus",
  "flexor-hallucis-longus", "tibialis-posterior",
]);
const FOOT_MUSCLES = new Set([
  "extensor-digitorum-brevis", "extensor-hallucis-brevis", "abductor-hallucis",
  "flexor-digitorum-brevis", "abductor-digiti-minimi-foot", "quadratus-plantae",
  "lumbricals-foot", "flexor-hallucis-brevis", "adductor-hallucis",
  "flexor-digiti-minimi-brevis-foot", "opponens-digiti-minimi-foot",
  "plantar-interossei", "dorsal-interossei-foot",
]);

function buildMuscles() {
  const glb = readGlb(REQUIRED_SOURCES.muscles);
  const land = JSON.parse(fs.readFileSync(path.join(__dirname, "body-landmarks.json"), "utf8"));
  const skin = buildHumanBodyEnvelope();

  // Right-side (x < 0) source joints measured from muscles.glb
  const srcShoulder = [-0.640, 2.045, -0.095];
  const srcElbow = [-0.855, 0.900, -0.105];
  const srcWrist = [-1.015, 0.080, 0.085];
  const srcHandEnd = [-1.115, -0.440, 0.210];
  const srcThumbDir = norm([-1.115 - -0.914, -0.053 - -0.180, 0.160 - 0.164]);
  const srcHip = [-0.390, 0.080, -0.045];
  const srcKnee = [-0.360, -1.730, -0.065];
  const srcAnkle = [-0.305, -3.090, -0.120];
  const srcFootHeel = [-0.330, -3.210, -0.240];
  const srcFootTip = [-0.330, -3.210, 0.340];

  // Right-side target joints from body-landmarks.json
  const dstShoulder = land["r-shoulder"];
  const dstElbow = land["r-elbow"];
  const dstWrist = land["r-hand"];
  const dstHandEnd = land["r-finger-3-4"];
  const dstThumbDir = norm(sub(land["r-finger-1-1"], land["r-finger-5-1"]));
  const dstHip = land["r-upper-leg"];
  const dstKnee = land["r-knee"];
  const dstAnkle = land["r-ankle"];
  const dstFootHeel = [-1.452, -5.420, -0.270];
  const dstFootTip = [-1.452, -5.420, 1.180];

  // Right-side orthonormal bone frames
  const sUpper = makeFrame(srcShoulder, srcElbow, [0, 0, 1]);
  const dUpper = makeFrame(dstShoulder, dstElbow, [0, 0, 1]);

  const sFore = makeFrame(srcElbow, srcWrist, srcThumbDir);
  const dFore = makeFrame(dstElbow, dstWrist, dstThumbDir);

  const sHand = makeFrame(srcWrist, srcHandEnd, srcThumbDir);
  const dHand = makeFrame(dstWrist, dstHandEnd, dstThumbDir);

  const sThigh = makeFrame(srcHip, srcKnee, [0, 0, 1]);
  const dThigh = makeFrame(dstHip, dstKnee, [0, 0, 1]);

  const sLeg = makeFrame(srcKnee, srcAnkle, [0, 0, 1]);
  const dLeg = makeFrame(dstKnee, dstAnkle, [0, 0, 1]);

  const sFoot = makeFrame(srcFootHeel, srcFootTip, [0, 1, 0]);
  const dFoot = makeFrame(dstFootHeel, dstFootTip, [0, 1, 0]);

  const torsoY = [-0.60, -0.10, 0.20, 0.60, 0.90, 1.20, 1.50, 1.80, 2.08, 2.35, 2.52, 2.85, 3.15, 3.30];
  const torsoYDst = [-0.95, -0.10, 0.25, 0.98, 1.50, 2.00, 2.50, 2.98, 3.38, 3.80, 4.10, 4.70, 5.18, 5.38];
  const torsoSX = [1.56, 1.56, 1.50, 1.58, 1.50, 1.38, 1.38, 1.38, 1.50, 1.50, 1.55, 1.58, 1.54, 1.46];
  const torsoSZ = [1.46, 1.48, 1.42, 1.42, 1.32, 1.22, 1.18, 1.15, 1.18, 1.10, 1.25, 1.44, 1.42, 1.36];
  const torsoDZ = [0.20, 0.22, 0.14, 0.22, 0.34, 0.39, 0.34, 0.25, 0.24, 0.11, 0.42, 0.43, 0.40, 0.38];

  function torsoMap(p) {
    const y = p[1];
    return [
      p[0] * interp1D(y, torsoY, torsoSX),
      interp1D(y, torsoY, torsoYDst),
      p[2] * interp1D(y, torsoY, torsoSZ) + interp1D(y, torsoY, torsoDZ),
    ];
  }

  // Mirror across X=0 for left side so handedness stays perfectly symmetric
  function sideSeg(p, srcFrame, dstFrame, radialScale, isLeft) {
    const pr = isLeft ? [-p[0], p[1], p[2]] : p;
    const qr = mapSegmentFrame(pr, srcFrame, dstFrame, radialScale);
    return isLeft ? [-qr[0], qr[1], qr[2]] : qr;
  }

  // Build containment LUTs directly from human-body.glb (skin + Privacy shorts)
  const torsoLUT = buildTorsoLUT(skin, 72, 72);
  const armR_upper = buildPolarLUT(skin, dstShoulder, dstElbow, [0, 0, 1], 24, 36, 0.72, (x, y) => x < -0.78 && y > 1.8, 0.28);
  const armL_upper = buildPolarLUT(skin, land["l-shoulder"], land["l-elbow"], [0, 0, 1], 24, 36, 0.72, (x, y) => x > 0.78 && y > 1.8, 0.28);
  const armR_fore = buildPolarLUT(skin, dstElbow, dstWrist, dstThumbDir, 24, 36, 0.52, (x) => x < -1.65, 0.18);
  const armL_fore = buildPolarLUT(skin, land["l-elbow"], land["l-hand"], [-dstThumbDir[0], dstThumbDir[1], dstThumbDir[2]], 24, 36, 0.52, (x) => x > 1.65, 0.18);
  const legR_thigh = buildPolarLUT(skin, dstHip, dstKnee, [0, 0, 1], 32, 40, 0.90, (x, y) => x < 0.05 && y < 0.65 && y > -3.0, 0.35);
  const legL_thigh = buildPolarLUT(skin, land["l-upper-leg"], land["l-knee"], [0, 0, 1], 32, 40, 0.90, (x, y) => x > -0.05 && y < 0.65 && y > -3.0, 0.35);
  const legR_calf = buildPolarLUT(skin, dstKnee, dstAnkle, [0, 0, 1], 28, 36, 0.65, (x, y) => x < -0.4 && y < -2.1, 0.25);
  const legL_calf = buildPolarLUT(skin, land["l-knee"], land["l-ankle"], [0, 0, 1], 28, 36, 0.65, (x, y) => x > 0.4 && y < -2.1, 0.25);
  const armR_hand = buildPolarLUT(skin, dstWrist, dstHandEnd, dstThumbDir, 18, 28, 0.45, (x) => x < -2.45, 0.14, { useSliceCentroid: true, conservativeWideGap: 3 });
  const armL_hand = buildPolarLUT(skin, land["l-hand"], land["l-finger-3-4"], [-dstThumbDir[0], dstThumbDir[1], dstThumbDir[2]], 18, 28, 0.45, (x) => x > 2.45, 0.14, { useSliceCentroid: true, conservativeWideGap: 3 });
  const footR_lut = buildPolarLUT(skin, dstFootHeel, dstFootTip, [0, 1, 0], 20, 28, 0.45, (x, y) => x < -0.9 && y < -4.9, 0.10, { conservativeWideGap: 4 });
  const footL_lut = buildPolarLUT(skin, [1.452, -5.420, -0.270], [1.452, -5.420, 1.180], [0, 1, 0], 20, 28, 0.45, (x, y) => x > 0.9 && y < -4.9, 0.10, { conservativeWideGap: 4 });

  const clampRegion = (q, region, isLeft, verify = false) => {
    const sTorso = verify ? 1.0 : 0.94;
    const sUpper = verify ? 1.0 : 0.92;
    const sFore = verify ? 1.0 : 0.92;
    const sHand = verify ? 1.0 : 0.91;
    const sThigh = verify ? 1.0 : 0.93;
    const sCalf = verify ? 1.0 : 0.93;
    const sFoot = verify ? 1.0 : 0.92;
    const clampOnce = (pt) => {
      if (region === "torso") return clampAgainstTorso(pt, torsoLUT, sTorso);
      if (region === "upper-arm") {
        const uLut = isLeft ? armL_upper : armR_upper;
        const fLut = isLeft ? armL_fore : armR_fore;
        const us = projectS(pt, uLut);
        if (us < 0) return clampAgainstTorso(pt, torsoLUT, sTorso);
        if (us > uLut.L) return clampAgainstLUT(pt, fLut, sFore);
        return clampAgainstLUT(pt, uLut, sUpper);
      }
      if (region === "forearm") {
        const uLut = isLeft ? armL_upper : armR_upper;
        const fLut = isLeft ? armL_fore : armR_fore;
        const hLut = isLeft ? armL_hand : armR_hand;
        const fs = projectS(pt, fLut);
        if (fs < 0) return clampAgainstLUT(pt, uLut, sUpper);
        if (fs > fLut.L) return clampAgainstLUT(pt, hLut, sHand);
        return clampAgainstLUT(pt, fLut, sFore);
      }
      if (region === "hand") {
        const uLut = isLeft ? armL_upper : armR_upper;
        const fLut = isLeft ? armL_fore : armR_fore;
        const hLut = isLeft ? armL_hand : armR_hand;
        const hs = projectS(pt, hLut);
        if (hs < 0) {
          const fs = projectS(pt, fLut);
          return fs < 0 ? clampAgainstLUT(pt, uLut, sUpper) : clampAgainstLUT(pt, fLut, sFore);
        }
        let hq = pt;
        if (!verify && hs > hLut.L * 0.93) {
          const pull = hLut.L * 0.93 - hs;
          hq = [
            pt[0] + hLut.frame.e1[0] * pull,
            pt[1] + hLut.frame.e1[1] * pull,
            pt[2] + hLut.frame.e1[2] * pull,
          ];
        }
        return clampAgainstLUT(hq, hLut, sHand);
      }
      if (region === "thigh") {
        const thLut = isLeft ? legL_thigh : legR_thigh;
        const cLut = isLeft ? legL_calf : legR_calf;
        const ts = projectS(pt, thLut);
        if (ts < 0) return clampAgainstTorso(pt, torsoLUT, sTorso);
        if (ts > thLut.L) return clampAgainstLUT(pt, cLut, sCalf);
        return clampAgainstLUT(pt, thLut, sThigh);
      }
      if (region === "calf") {
        const thLut = isLeft ? legL_thigh : legR_thigh;
        const cLut = isLeft ? legL_calf : legR_calf;
        const fLut = isLeft ? footL_lut : footR_lut;
        if (pt[1] < -5.00) {
          const fq = verify ? pt : [pt[0], clamp(pt[1], -5.46, -5.00), clamp(pt[2], -0.29, 1.18)];
          return clampAgainstLUT(fq, fLut, sFoot);
        }
        const cs = projectS(pt, cLut);
        if (cs < 0) return clampAgainstLUT(pt, thLut, sThigh);
        if (cs > cLut.L) return clampAgainstLUT(pt, fLut, sFoot);
        return clampAgainstLUT(pt, cLut, sCalf);
      }
      if (region === "foot") {
        const fLut = isLeft ? footL_lut : footR_lut;
        if (verify) return clampAgainstLUT(pt, fLut, sFoot);
        let fq = [pt[0], clamp(pt[1], -5.46, -5.00), clamp(pt[2], -0.29, 1.18)];
        const fs = projectS(fq, fLut);
        const clampedS = clamp(fs, 0, fLut.L * 0.96);
        if (clampedS !== fs) {
          const pull = clampedS - fs;
          fq = [
            fq[0] + fLut.frame.e1[0] * pull,
            fq[1] + fLut.frame.e1[1] * pull,
            fq[2] + fLut.frame.e1[2] * pull,
          ];
        }
        return clampAgainstLUT(fq, fLut, sFoot);
      }
      return { q: pt, clamped: false, outside: false };
    };
    if (verify) return clampOnce(q);
    let cur = q;
    let clamped = false;
    let outside = false;
    for (let pass = 0; pass < 3; pass++) {
      const step = clampOnce(cur);
      if (pass === 0) outside = step.outside;
      cur = step.q;
      if (step.clamped) clamped = true;
      else break;
    }
    return { q: cur, clamped, outside };
  };

  let totalVerts = 0;
  let clampedVerts = 0;
  let outsideBefore = 0;

  const mapVertex = (name, p, isLeft) => {
    let q;
    let region = "torso";
    if (HAND_MUSCLES.has(name)) {
      q = sideSeg(p, sHand, dHand, 1.24, isLeft);
      region = "hand";
    } else if (FOREARM_MUSCLES.has(name)) {
      const qFore = sideSeg(p, sFore, dFore, 1.34, isLeft);
      // Smoothly transition distal forearm tendons entering the hand into hand frame
      const tElbow = clamp((srcElbow[1] - p[1]) / (srcElbow[1] - srcWrist[1]), 0, 1);
      if (tElbow > 0.80) {
        const w = smoothstep(0.80, 1.0, tElbow);
        const qHand = sideSeg(p, sHand, dHand, 1.24, isLeft);
        q = lerp3(qFore, qHand, w);
        region = w > 0.45 ? "hand" : "forearm";
      } else {
        q = qFore;
        region = "forearm";
      }
    } else if (UPPER_ARM_MUSCLES.has(name)) {
      const qUp = sideSeg(p, sUpper, dUpper, 1.40, isLeft);
      const tSh = clamp((srcShoulder[1] - p[1]) / (srcShoulder[1] - srcElbow[1]), 0, 1);
      if (tSh > 0.88) {
        const w = smoothstep(0.88, 1.0, tSh);
        const qFore = sideSeg(p, sFore, dFore, 1.36, isLeft);
        q = lerp3(qUp, qFore, w);
      } else {
        q = qUp;
      }
      region = "upper-arm";
    } else if (SHOULDER_BRIDGE_MUSCLES.has(name)) {
      const w = smoothstep(0.45, 0.72, Math.abs(p[0]));
      q = lerp3(torsoMap(p), sideSeg(p, sUpper, dUpper, 1.38, isLeft), w);
      region = w > 0.5 ? "upper-arm" : "torso";
    } else if (PECTORAL_LAT_BRIDGE.has(name)) {
      const w = smoothstep(0.42, 0.72, Math.abs(p[0])) * smoothstep(1.35, 1.95, p[1]);
      q = lerp3(torsoMap(p), sideSeg(p, sUpper, dUpper, 1.36, isLeft), w);
      region = w > 0.5 ? "upper-arm" : "torso";
    } else if (FOOT_MUSCLES.has(name)) {
      q = sideSeg(p, sFoot, dFoot, 1.28, isLeft);
      q[1] = clamp(q[1], -5.46, -5.00);
      region = "foot";
    } else if (LOWER_LEG_MUSCLES.has(name)) {
      q = sideSeg(p, sLeg, dLeg, 1.36, isLeft);
      q[1] = Math.max(q[1], -5.45);
      region = "calf";
    } else if (THIGH_MUSCLES.has(name)) {
      const qTh = sideSeg(p, sThigh, dThigh, 1.40, isLeft);
      const tKnee = clamp((srcHip[1] - p[1]) / (srcHip[1] - srcKnee[1]), 0, 1);
      if (tKnee < 0.08 && p[1] > 0.08) {
        const w = smoothstep(0.08, 0.32, p[1]);
        q = lerp3(qTh, torsoMap(p), w);
      } else {
        q = qTh;
      }
      region = "thigh";
    } else if (HIP_BRIDGE_MUSCLES.has(name)) {
      const w = smoothstep(0.18, -0.35, p[1]);
      q = lerp3(torsoMap(p), sideSeg(p, sThigh, dThigh, 1.38, isLeft), w);
      region = w > 0.55 ? "thigh" : "torso";
    } else {
      q = torsoMap(p);
      region = "torso";
    }

    // Clamp strictly inside human-body.glb skin & Privacy shorts shell
    const res = clampRegion(q, region, isLeft, false);
    // Global hard bounds matching human-body.glb envelope (safety net)
    q = [
      clamp(res.q[0], -3.22, 3.22),
      clamp(res.q[1], -5.46, 5.42),
      clamp(res.q[2], -0.50, 2.06),
    ];
    totalVerts++;
    if (res.clamped) clampedVerts++;
    if (res.outside) outsideBefore++;
    return { q, region, isLeft };
  };

  const items = [];
  const itemMeta = [];
  for (const node of glb.doc.nodes) {
    if (!node.name || EXCLUDED_MUSCLES.has(node.name)) continue;
    const raw = extractNode(glb, node.name);
    const pos = raw.positions;
    const ix = raw.indices;
    const isLimb =
      HAND_MUSCLES.has(node.name) ||
      FOREARM_MUSCLES.has(node.name) ||
      UPPER_ARM_MUSCLES.has(node.name) ||
      SHOULDER_BRIDGE_MUSCLES.has(node.name) ||
      PECTORAL_LAT_BRIDGE.has(node.name) ||
      HIP_BRIDGE_MUSCLES.has(node.name) ||
      THIGH_MUSCLES.has(node.name) ||
      LOWER_LEG_MUSCLES.has(node.name) ||
      FOOT_MUSCLES.has(node.name);

    const vertCount = pos.length / 3;
    const outPos = new Float32Array(pos.length);
    const regions = new Array(vertCount);
    const sides = new Uint8Array(vertCount);
    if (!isLimb) {
      for (let i = 0; i < vertCount; i++) {
        const mapped = mapVertex(node.name, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], false);
        outPos[i * 3] = mapped.q[0]; outPos[i * 3 + 1] = mapped.q[1]; outPos[i * 3 + 2] = mapped.q[2];
        regions[i] = mapped.region;
        sides[i] = mapped.isLeft ? 1 : 0;
      }
      items.push({
        name: node.name,
        positions: outPos,
        indices: new Uint32Array(ix),
        color: raw.color,
        roughness: 0.56,
      });
    } else {
      // Assign each vertex a side based on connected triangles' centroid x sign
      const vSide = new Int8Array(vertCount);
      for (let i = 0; i < ix.length; i += 3) {
        const a = ix[i], b = ix[i + 1], c = ix[i + 2];
        const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
        const side = cx >= 0 ? 1 : -1;
        vSide[a] = side; vSide[b] = side; vSide[c] = side;
      }
      for (let i = 0; i < vertCount; i++) {
        const isLeft = vSide[i] === 0 ? pos[i * 3] >= 0 : vSide[i] > 0;
        const mapped = mapVertex(node.name, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], isLeft);
        outPos[i * 3] = mapped.q[0]; outPos[i * 3 + 1] = mapped.q[1]; outPos[i * 3 + 2] = mapped.q[2];
        regions[i] = mapped.region;
        sides[i] = mapped.isLeft ? 1 : 0;
      }
      items.push({
        name: node.name,
        positions: outPos,
        indices: new Uint32Array(ix),
        color: raw.color,
        roughness: 0.56,
      });
    }
    itemMeta.push({ regions, sides });
  }

  const out = writeGlb(path.join(OUT_DIR, "muscles.glb"), { copyright: BP3D_CREDIT, items });
  summarizeModel("muscles.glb", items, out.bytes);
  console.log(
    `  containment: totalVerts=${totalVerts}, clampedInsideSkin=${clampedVerts} (${((clampedVerts / totalVerts) * 100).toFixed(2)}%), exceededRawSkinBeforeClamp=${outsideBefore} (${((outsideBefore / totalVerts) * 100).toFixed(2)}%)`,
  );

  // Post-clamp verification pass across torso, limb, and bridge muscles
  let torsoOutside = 0;
  let limbOutside = 0;
  let maxExcess = 0;
  let worstSample = "";
  for (let m = 0; m < items.length; m++) {
    const it = items[m];
    const meta = itemMeta[m];
    const p = it.positions;
    for (let i = 0; i < p.length / 3; i++) {
      const q = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
      const region = meta.regions[i];
      const isLeft = meta.sides[i] === 1;
      const check = clampRegion(q, region, isLeft, true);
      if (check.outside) {
        if (region === "torso") torsoOutside++;
        else limbOutside++;
        const ex = Math.hypot(q[0] - check.q[0], q[1] - check.q[1], q[2] - check.q[2]);
        if (ex > maxExcess) {
          maxExcess = ex;
          worstSample = `${it.name}(${region}) [${q.map((v) => v.toFixed(2)).join(", ")}] +${ex.toFixed(4)}`;
        }
      }
    }
  }
  console.log(
    `  post-clamp full verification: torsoOutside=${torsoOutside}, limbOutside=${limbOutside}, maxExcess=${maxExcess.toFixed(4)}${worstSample ? ` worst=${worstSample}` : ""}`,
  );
  if (torsoOutside > 0 || limbOutside > 0) {
    throw new Error(`muscles.glb still has ${torsoOutside + limbOutside} vertices outside skin LUTs (${worstSample})`);
  }

  // Compare key muscle landmarks vs skeleton.glb bounds
  const skel = readGlb(path.join(PROJECT_ROOT, "public", "models", "skeleton.glb"));
  const skelBounds = (name) => {
    const n = skel.doc.nodes.find((x) => x.name === name);
    return skel.doc.accessors[skel.doc.meshes[n.mesh].primitives[0].attributes.POSITION];
  };
  const pairs = [
    ["biceps-brachii", "Humerus.r"],
    ["brachioradialis", "Radius.r"],
    ["rectus-femoris", "Femur.r"],
    ["gastrocnemius", "Tibia.r"],
    ["calcaneal-tendon", "Calcaneus.r"],
    ["pectoralis-major", "Body of sternum"],
    ["frontalis", "Frontal bone"],
  ];
  console.log("  muscle vs skeleton alignment check (Y range):");
  for (const [mName, bName] of pairs) {
    const m = items.find((it) => it.name === mName);
    const mb = computeBounds(m.positions);
    const sb = skelBounds(bName);
    console.log(
      `    ${mName} y=[${mb.min[1].toFixed(2)}, ${mb.max[1].toFixed(2)}]  vs  ${bName} y=[${sb.min[1].toFixed(2)}, ${sb.max[1].toFixed(2)}]`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/*                                    Run                                     */
/* -------------------------------------------------------------------------- */

fs.mkdirSync(OUT_DIR, { recursive: true });
buildStomachAndSpleen();
buildThyroid();
buildColon();
buildBladder();
buildDiaphragm();
buildLymphNodes();
buildMuscles();
console.log("\nAll 8 extra GLB models built successfully.");
