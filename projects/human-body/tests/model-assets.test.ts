import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import manifest from "./fixtures/upstream-models.json";
import { bodyPlacements } from "../app/lib/three/body-layout";
import { FIT_SIZE } from "../app/lib/three/loaders";

const extraOrgans = [
  "stomach",
  "thyroid",
  "diaphragm",
  "spleen",
  "colon",
  "bladder",
  "lymph-nodes",
] as const;

describe("shared 3D assets", () => {
  it("keeps all nine organ models byte-identical to upstream", () => {
    for (const model of manifest.models) {
      const data = readFileSync(model.path);
      const hash = createHash("sha1")
        .update(`blob ${data.length}\0`)
        .update(data)
        .digest("hex");
      expect(hash, model.path).toBe(model.gitBlobSha);
    }
  });
  it("uses library model IDs for every assembled organ and a valid detailed human mesh", () => {
    for (const placement of bodyPlacements)
      expect(
        manifest.models.some(
          (m) => m.path === `public/models/${placement.id}.glb`,
        ) || extraOrgans.some((id) => id === (placement.id as string)),
      ).toBe(true);
    const body = readFileSync("public/models/human-body.glb");
    expect(body.toString("ascii", 0, 4)).toBe("glTF");
    expect(body.readUInt32LE(8)).toBe(body.length);
    const jsonSize = body.readUInt32LE(12);
    const json = JSON.parse(body.toString("utf8", 20, 20 + jsonSize));
    expect(json.accessors[0].count).toBeGreaterThan(10000);
    expect(json.accessors[2].count).toBeGreaterThan(70000);
    expect(json.extras.privacySanitized).toBe(true);
    expect(json.nodes.some((node: { name: string }) => node.name === "Privacy shorts")).toBe(true);
    const triangleCount = json.meshes.reduce((sum: number, mesh: { primitives: { indices: number }[] }) =>
      sum + json.accessors[mesh.primitives[0].indices].count, 0);
    expect(triangleCount).toBe(json.accessors[2].count);
  });
  it("ships a complete bilateral skeleton with its redistribution notice", () => {
    const bytes = readFileSync("public/models/skeleton.glb");
    expect(bytes.toString("ascii", 0, 4)).toBe("glTF");
    expect(bytes.readUInt32LE(8)).toBe(bytes.length);
    const json = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
    const names = json.nodes.map((node: { name: string }) => node.name);
    for (const bone of ["Femur.r", "Femur.l", "Humerus.r", "Humerus.l", "Frontal bone", "Sacrum"])
      expect(names).toContain(bone);
    expect(json.meshes.length).toBeGreaterThan(200);
    const bounds = (name: string) => {
      const node = json.nodes.find((n: { name: string }) => n.name === name);
      return json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION];
    };
    const coccyx = bounds("Coccyx"), sacrum = bounds("Sacrum");
    // Tailbone must stay on the spinal midline immediately below the sacrum,
    // not receive the wrist transform just because its source height overlaps.
    expect(Math.abs((coccyx.min[0] + coccyx.max[0]) / 2)).toBeLessThan(.02);
    expect(coccyx.max[1]).toBeLessThan(sacrum.min[1] + .03);
    expect(Math.abs(coccyx.max[1] - sacrum.min[1])).toBeLessThan(.08);
    expect(readFileSync("public/licenses/skeleton.md", "utf8")).toContain("CC BY-SA 4.0");
  });
  it("ships uncompressed glTF 2.0 extra organs and full-body muscles with attribution", () => {
    for (const id of [...extraOrgans, "muscles"]) {
      const bytes = readFileSync(`public/models/${id}.glb`);
      expect(bytes.toString("ascii", 0, 4)).toBe("glTF");
      expect(bytes.readUInt32LE(8)).toBe(bytes.length);
      if (id === "muscles") {
        expect(bytes.length).toBeLessThanOrEqual(5_800_000);
      } else {
        expect(bytes.length).toBeLessThanOrEqual(1_500_000);
      }
      const jsonSize = bytes.readUInt32LE(12);
      const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonSize));
      expect(doc.extensionsRequired ?? []).not.toContain("KHR_draco_mesh_compression");
      expect(doc.meshes.length).toBeGreaterThanOrEqual(id === "muscles" ? 20 : 1);
      const totalVerts = doc.meshes.reduce(
        (sum: number, m: { primitives: { attributes: { POSITION: number } }[] }) =>
          sum + doc.accessors[m.primitives[0].attributes.POSITION].count,
        0,
      );
      expect(totalVerts).toBeGreaterThan(id === "muscles" ? 8000 : 400);
    }
    const musclesBytes = readFileSync("public/models/muscles.glb");
    const musclesDoc = JSON.parse(
      musclesBytes.toString("utf8", 20, 20 + musclesBytes.readUInt32LE(12)),
    );
    const mins = musclesDoc.accessors.filter((a: { min?: number[] }) => a.min?.length === 3).map((a: { min: number[] }) => a.min);
    const maxs = musclesDoc.accessors.filter((a: { max?: number[] }) => a.max?.length === 3).map((a: { max: number[] }) => a.max);
    expect(Math.min(...mins.map((m: number[]) => m[0]))).toBeGreaterThan(-3.3);
    expect(Math.max(...maxs.map((m: number[]) => m[0]))).toBeLessThan(3.3);
    expect(Math.min(...mins.map((m: number[]) => m[1]))).toBeGreaterThan(-5.55);
    expect(Math.max(...maxs.map((m: number[]) => m[1]))).toBeLessThan(5.5);
    expect(Math.min(...mins.map((m: number[]) => m[2]))).toBeGreaterThan(-0.55);
    expect(Math.max(...maxs.map((m: number[]) => m[2]))).toBeLessThan(2.1);
    const license = readFileSync("public/licenses/organs-and-muscles.md", "utf8");
    expect(license).toMatch(/CC BY-SA/);
    expect(license).toMatch(/BodyParts3D|Z-Anatomy|Open3Dmodel/);
  });
  it("ships unit-length normals across all extra models and outward winding on lymph-nodes thoracic-duct", () => {
    type GlbDoc = {
      nodes: { name: string; mesh: number }[];
      meshes: { primitives: { attributes: { POSITION: number; NORMAL: number }; indices: number }[] }[];
      accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
      bufferViews: { byteOffset?: number; byteStride?: number }[];
    };
    const readGlb = (filePath: string) => {
      const bytes = readFileSync(filePath);
      const jsonSize = bytes.readUInt32LE(12);
      const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonSize)) as GlbDoc;
      const binSize = bytes.readUInt32LE(20 + jsonSize);
      const bin = bytes.subarray(20 + jsonSize + 8, 20 + jsonSize + 8 + binSize);
      return { doc, bin };
    };
    const readFloatVec3 = (doc: GlbDoc, bin: Buffer, accIdx: number) => {
      const acc = doc.accessors[accIdx];
      const bv = doc.bufferViews[acc.bufferView];
      const stride = bv.byteStride || 12;
      const base = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const dv = new DataView(bin.buffer);
      const out = new Float32Array(acc.count * 3);
      for (let i = 0; i < acc.count; i++) {
        const o = base + i * stride;
        out[i * 3] = dv.getFloat32(o, true);
        out[i * 3 + 1] = dv.getFloat32(o + 4, true);
        out[i * 3 + 2] = dv.getFloat32(o + 8, true);
      }
      return out;
    };
    const readIndices = (doc: GlbDoc, bin: Buffer, accIdx: number) => {
      const acc = doc.accessors[accIdx];
      const bv = doc.bufferViews[acc.bufferView];
      const base = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const dv = new DataView(bin.buffer);
      const out = new Uint32Array(acc.count);
      for (let i = 0; i < acc.count; i++) {
        if (acc.componentType === 5125) out[i] = dv.getUint32(base + i * 4, true);
        else if (acc.componentType === 5123) out[i] = dv.getUint16(base + i * 2, true);
        else out[i] = dv.getUint8(base + i);
      }
      return out;
    };

    for (const id of [...extraOrgans, "muscles"]) {
      const { doc, bin } = readGlb(`public/models/${id}.glb`);
      let badNormals = 0;
      for (const mesh of doc.meshes) {
        const normals = readFloatVec3(doc, bin, mesh.primitives[0].attributes.NORMAL);
        for (let i = 0; i < normals.length; i += 3) {
          const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
          if (!Number.isFinite(len) || Math.abs(len - 1) > 1e-3) badNormals++;
        }
      }
      expect(badNormals, `${id}.glb non-unit NORMAL count`).toBe(0);
    }

    const lymph = readGlb("public/models/lymph-nodes.glb");
    const ductNode = lymph.doc.nodes.find((n: { name: string }) => n.name === "thoracic-duct");
    expect(ductNode).toBeTruthy();
    if (!ductNode) throw new Error("Missing thoracic-duct node");
    const prim = lymph.doc.meshes[ductNode.mesh].primitives[0];
    const pos = readFloatVec3(lymph.doc, lymph.bin, prim.attributes.POSITION);
    const ix = readIndices(lymph.doc, lymph.bin, prim.indices);
    let signedVol = 0;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3;
      const b = ix[i + 1] * 3;
      const c = ix[i + 2] * 3;
      signedVol +=
        (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) +
          pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) +
          pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) /
        6;
    }
    expect(signedVol).toBeGreaterThan(0);
  });
  it("contains all seven newly placed internal organs strictly inside the human-body envelope", () => {
    type GlbDoc = {
      nodes: { name?: string; mesh?: number }[];
      meshes: { primitives: { attributes: { POSITION: number }; indices: number }[] }[];
      accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
      bufferViews: { byteOffset?: number; byteStride?: number }[];
    };
    const readGlbMeshes = (filePath: string) => {
      const bytes = readFileSync(filePath);
      const jsonSize = bytes.readUInt32LE(12);
      const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonSize)) as GlbDoc;
      const binSize = bytes.readUInt32LE(20 + jsonSize);
      const bin = bytes.subarray(20 + jsonSize + 8, 20 + jsonSize + 8 + binSize);
      const dv = new DataView(bin.buffer);
      return doc.nodes.flatMap((node) => {
        if (node.mesh === undefined) return [];
        return doc.meshes[node.mesh].primitives.map((prim) => {
          const pAcc = doc.accessors[prim.attributes.POSITION];
          const pBv = doc.bufferViews[pAcc.bufferView];
          const stride = pBv.byteStride || 12;
          const pBase = bin.byteOffset + (pBv.byteOffset || 0) + (pAcc.byteOffset || 0);
          const verts = new Float32Array(pAcc.count * 3);
          for (let i = 0; i < pAcc.count; i++) {
            const o = pBase + i * stride;
            verts[i * 3] = dv.getFloat32(o, true);
            verts[i * 3 + 1] = dv.getFloat32(o + 4, true);
            verts[i * 3 + 2] = dv.getFloat32(o + 8, true);
          }
          const iAcc = doc.accessors[prim.indices];
          const iBv = doc.bufferViews[iAcc.bufferView];
          const iBase = bin.byteOffset + (iBv.byteOffset || 0) + (iAcc.byteOffset || 0);
          const indices = new Uint32Array(iAcc.count);
          for (let i = 0; i < iAcc.count; i++) {
            if (iAcc.componentType === 5125) indices[i] = dv.getUint32(iBase + i * 4, true);
            else if (iAcc.componentType === 5123) indices[i] = dv.getUint16(iBase + i * 2, true);
            else indices[i] = dv.getUint8(iBase + i);
          }
          return { name: node.name ?? "mesh", verts, indices };
        });
      });
    };

    const envelope = readGlbMeshes("public/models/human-body.glb");
    type Tri = {
      ax: number; ay: number; az: number;
      bx: number; by: number; bz: number;
      cx: number; cy: number; cz: number;
      minX: number; maxX: number; minY: number; maxY: number;
    };
    const cell = 0.25;
    const grid = new Map<string, Tri[]>();
    for (const mesh of envelope) {
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const a = mesh.indices[i] * 3;
        const b = mesh.indices[i + 1] * 3;
        const c = mesh.indices[i + 2] * 3;
        const tri: Tri = {
          ax: mesh.verts[a], ay: mesh.verts[a + 1], az: mesh.verts[a + 2],
          bx: mesh.verts[b], by: mesh.verts[b + 1], bz: mesh.verts[b + 2],
          cx: mesh.verts[c], cy: mesh.verts[c + 1], cz: mesh.verts[c + 2],
          minX: Math.min(mesh.verts[a], mesh.verts[b], mesh.verts[c]),
          maxX: Math.max(mesh.verts[a], mesh.verts[b], mesh.verts[c]),
          minY: Math.min(mesh.verts[a + 1], mesh.verts[b + 1], mesh.verts[c + 1]),
          maxY: Math.max(mesh.verts[a + 1], mesh.verts[b + 1], mesh.verts[c + 1]),
        };
        for (let gx = Math.floor(tri.minX / cell); gx <= Math.floor(tri.maxX / cell); gx++) {
          for (let gy = Math.floor(tri.minY / cell); gy <= Math.floor(tri.maxY / cell); gy++) {
            const key = `${gx},${gy}`;
            const list = grid.get(key);
            if (list) list.push(tri);
            else grid.set(key, [tri]);
          }
        }
      }
    }
    const zInterval = (x: number, y: number): [number, number] | null => {
      const list = grid.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`);
      if (!list) return null;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let hits = 0;
      for (const t of list) {
        if (x < t.minX || x > t.maxX || y < t.minY || y > t.maxY) continue;
        const v0x = t.cx - t.ax, v0y = t.cy - t.ay;
        const v1x = t.bx - t.ax, v1y = t.by - t.ay;
        const v2x = x - t.ax, v2y = y - t.ay;
        const denom = v0x * v1y - v1x * v0y;
        if (Math.abs(denom) < 1e-12) continue;
        const u = (v2x * v1y - v1x * v2y) / denom;
        const v = (v0x * v2y - v2x * v0y) / denom;
        if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) {
          const z = t.az + u * (t.cz - t.az) + v * (t.bz - t.az);
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
          hits++;
        }
      }
      return hits >= 2 ? [minZ, maxZ] : null;
    };

    const failures: string[] = [];
    for (const id of extraOrgans) {
      const spec = bodyPlacements.find((p) => p.id === id);
      expect(spec, `missing placement for ${id}`).toBeTruthy();
      if (!spec) continue;
      expect(spec.rotation ?? [0, 0, 0]).toEqual([0, 0, 0]);
      const meshes = readGlbMeshes(`public/models/${id}.glb`);
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const m of meshes) {
        for (let i = 0; i < m.verts.length; i += 3) {
          for (let k = 0; k < 3; k++) {
            const v = m.verts[i + k];
            if (v < min[k]) min[k] = v;
            if (v > max[k]) max[k] = v;
          }
        }
      }
      const center = max.map((v, k) => (v + min[k]) / 2);
      const fitScale = FIT_SIZE / Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 0.001);
      const scale = fitScale * (spec.size / FIT_SIZE);
      let outside = 0;
      let noHit = 0;
      let maxProtrusion = 0;
      for (const m of meshes) {
        for (let i = 0; i < m.verts.length; i += 3) {
          const x = (m.verts[i] - center[0]) * scale + spec.position[0];
          const y = (m.verts[i + 1] - center[1]) * scale + spec.position[1];
          const z = (m.verts[i + 2] - center[2]) * scale + spec.position[2];
          const iv = zInterval(x, y);
          if (!iv) {
            outside++;
            noHit++;
          } else {
            const prot = Math.max(iv[0] - z, z - iv[1]);
            if (prot > 0) {
              outside++;
              if (prot > maxProtrusion) maxProtrusion = prot;
            }
          }
        }
      }
      if (outside > 0) {
        failures.push(`${id}: ${outside} outside (${noHit} no_hit, max +${maxProtrusion.toFixed(4)})`);
      }
    }
    expect(failures).toEqual([]);
  });
  it("contains bilateral limb muscles inside the human-body cross-sections", () => {
    type GlbDoc = {
      nodes: { name?: string; mesh?: number }[];
      meshes: { primitives: { attributes: { POSITION: number }; indices: number }[] }[];
      accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
      bufferViews: { byteOffset?: number; byteStride?: number }[];
    };
    const readGlbMeshes = (filePath: string) => {
      const bytes = readFileSync(filePath);
      const jsonSize = bytes.readUInt32LE(12);
      const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonSize)) as GlbDoc;
      const binSize = bytes.readUInt32LE(20 + jsonSize);
      const bin = bytes.subarray(20 + jsonSize + 8, 20 + jsonSize + 8 + binSize);
      const dv = new DataView(bin.buffer);
      return doc.nodes.flatMap((node) => {
        if (node.mesh === undefined) return [];
        const prim = doc.meshes[node.mesh].primitives[0];
        const pAcc = doc.accessors[prim.attributes.POSITION];
        const pBv = doc.bufferViews[pAcc.bufferView];
        const stride = pBv.byteStride || 12;
        const pBase = bin.byteOffset + (pBv.byteOffset || 0) + (pAcc.byteOffset || 0);
        const verts = new Float32Array(pAcc.count * 3);
        for (let i = 0; i < pAcc.count; i++) {
          const o = pBase + i * stride;
          verts[i * 3] = dv.getFloat32(o, true);
          verts[i * 3 + 1] = dv.getFloat32(o + 4, true);
          verts[i * 3 + 2] = dv.getFloat32(o + 8, true);
        }
        const iAcc = doc.accessors[prim.indices];
        const iBv = doc.bufferViews[iAcc.bufferView];
        const iBase = bin.byteOffset + (iBv.byteOffset || 0) + (iAcc.byteOffset || 0);
        const indices = new Uint32Array(iAcc.count);
        for (let i = 0; i < iAcc.count; i++) {
          if (iAcc.componentType === 5125) indices[i] = dv.getUint32(iBase + i * 4, true);
          else if (iAcc.componentType === 5123) indices[i] = dv.getUint16(iBase + i * 2, true);
          else indices[i] = dv.getUint8(iBase + i);
        }
        return [{ name: node.name ?? "mesh", verts, indices }];
      });
    };
    const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a: number[], b: number[]) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const norm = (a: number[]) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    const makeFrame = (origin: number[], end: number[], upRef: number[]) => {
      const d = sub(end, origin);
      const length = Math.hypot(d[0], d[1], d[2]);
      const e1 = norm(d);
      const p = dot(upRef, e1);
      const e2 = norm(sub(upRef, [e1[0] * p, e1[1] * p, e1[2] * p]));
      const e3 = cross(e1, e2);
      return { origin, end, length, e1, e2, e3 };
    };
    const rayTri = (
      ox: number, oy: number, oz: number,
      dx: number, dy: number, dz: number,
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
    ) => {
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
      const a = e1x * hx + e1y * hy + e1z * hz;
      if (a > -1e-7 && a < 1e-7) return Infinity;
      const f = 1 / a;
      const sx = ox - ax, sy = oy - ay, sz = oz - az;
      const u = f * (sx * hx + sy * hy + sz * hz);
      if (u < 0 || u > 1) return Infinity;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = f * (dx * qx + dy * qy + dz * qz);
      if (v < 0 || u + v > 1) return Infinity;
      const t = f * (e2x * qx + e2y * qy + e2z * qz);
      return t > 1e-5 ? t : Infinity;
    };

    const land = JSON.parse(readFileSync("scripts/body-landmarks.json", "utf8")) as Record<string, number[]>;
    const skinMeshes = readGlbMeshes("public/models/human-body.glb");
    const skinPos = skinMeshes[0].verts;
    const muscleMeshes = readGlbMeshes("public/models/muscles.glb");
    const rThumb = norm(sub(land["r-finger-1-1"], land["r-finger-5-1"]));
    const lThumb = [-rThumb[0], rThumb[1], rThumb[2]];

    const upperNames = new Set(["biceps-brachii", "brachialis", "coracobrachialis", "triceps-brachii", "anconeus"]);
    const forearmNames = new Set([
      "brachioradialis", "pronator-teres", "flexor-carpi-radialis", "palmaris-longus",
      "flexor-carpi-ulnaris", "flexor-digitorum-superficialis", "flexor-digitorum-profundus",
      "flexor-pollicis-longus", "pronator-quadratus", "supinator",
      "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum",
      "extensor-digiti-minimi", "extensor-carpi-ulnaris", "abductor-pollicis-longus",
      "extensor-pollicis-brevis", "extensor-pollicis-longus", "extensor-indicis",
    ]);
    const handNames = new Set([
      "abductor-pollicis-brevis", "flexor-pollicis-brevis", "opponens-pollicis",
      "adductor-pollicis", "abductor-digiti-minimi-hand", "flexor-digiti-minimi-brevis-hand",
      "opponens-digiti-minimi-hand", "lumbricals-hand", "palmar-interossei", "dorsal-interossei-hand",
    ]);
    const thighNames = new Set([
      "sartorius", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius",
      "pectineus", "adductor-longus", "adductor-brevis", "adductor-magnus", "adductor-minimus",
      "gracilis", "biceps-femoris", "semitendinosus", "semimembranosus",
    ]);
    const calfNames = new Set([
      "tibialis-anterior", "extensor-hallucis-longus", "extensor-digitorum-longus",
      "fibularis-tertius", "fibularis-longus", "fibularis-brevis", "gastrocnemius", "soleus",
      "plantaris", "calcaneal-tendon", "popliteus", "flexor-digitorum-longus",
      "flexor-hallucis-longus", "tibialis-posterior",
    ]);

    const raySegments: {
      label: string;
      origin: number[];
      end: number[];
      up: number[];
      isLeft: boolean;
      filter: (x: number, y: number) => boolean;
      names: Set<string>;
    }[] = [
      { label: "upper-R", origin: land["r-shoulder"], end: land["r-elbow"], up: [0, 0, 1], isLeft: false, filter: (x, y) => x < -0.78 && y > 1.8, names: upperNames },
      { label: "upper-L", origin: land["l-shoulder"], end: land["l-elbow"], up: [0, 0, 1], isLeft: true, filter: (x, y) => x > 0.78 && y > 1.8, names: upperNames },
      { label: "fore-R", origin: land["r-elbow"], end: land["r-hand"], up: rThumb, isLeft: false, filter: (x) => x < -1.65, names: forearmNames },
      { label: "fore-L", origin: land["l-elbow"], end: land["l-hand"], up: lThumb, isLeft: true, filter: (x) => x > 1.65, names: forearmNames },
      { label: "thigh-R", origin: land["r-upper-leg"], end: land["r-knee"], up: [0, 0, 1], isLeft: false, filter: (x, y) => x < 0.05 && y < 0.65 && y > -3.0, names: thighNames },
      { label: "thigh-L", origin: land["l-upper-leg"], end: land["l-knee"], up: [0, 0, 1], isLeft: true, filter: (x, y) => x > -0.05 && y < 0.65 && y > -3.0, names: thighNames },
      { label: "calf-R", origin: land["r-knee"], end: land["r-ankle"], up: [0, 0, 1], isLeft: false, filter: (x, y) => x < -0.4 && y < -2.1, names: calfNames },
      { label: "calf-L", origin: land["l-knee"], end: land["l-ankle"], up: [0, 0, 1], isLeft: true, filter: (x, y) => x > 0.4 && y < -2.1, names: calfNames },
    ];

    const failures: string[] = [];
    for (const seg of raySegments) {
      const f = makeFrame(seg.origin, seg.end, seg.up);
      const tris: number[] = [];
      for (const sm of skinMeshes) {
        for (let i = 0; i < sm.indices.length; i += 3) {
          const a = sm.indices[i] * 3, b = sm.indices[i + 1] * 3, c = sm.indices[i + 2] * 3;
          const ax = sm.verts[a], ay = sm.verts[a + 1], az = sm.verts[a + 2];
          const mx = (ax + sm.verts[b] + sm.verts[c]) / 3;
          const my = (ay + sm.verts[b + 1] + sm.verts[c + 1]) / 3;
          const mz = (az + sm.verts[b + 2] + sm.verts[c + 2]) / 3;
          if (!seg.filter(mx, my)) continue;
          const proj = dot(sub([mx, my, mz], seg.origin), f.e1);
          if (proj < -0.3 || proj > f.length + 0.3) continue;
          tris.push(ax, ay, az, sm.verts[b], sm.verts[b + 1], sm.verts[b + 2], sm.verts[c], sm.verts[c + 1], sm.verts[c + 2], proj);
        }
      }
      let outside = 0;
      let maxExcess = 0;
      let worst = "";
      for (const mm of muscleMeshes) {
        if (!seg.names.has(mm.name)) continue;
        for (let i = 0; i < mm.verts.length; i += 3) {
          const q = [mm.verts[i], mm.verts[i + 1], mm.verts[i + 2]];
          if (seg.isLeft ? q[0] < 0 : q[0] >= 0) continue;
          const s = dot(sub(q, seg.origin), f.e1);
          if (s < 0.05 || s > f.length - 0.05) continue;
          const ox = seg.origin[0] + s * f.e1[0];
          const oy = seg.origin[1] + s * f.e1[1];
          const oz = seg.origin[2] + s * f.e1[2];
          const r = Math.hypot(q[0] - ox, q[1] - oy, q[2] - oz);
          if (r < 1e-4) continue;
          const dx = (q[0] - ox) / r, dy = (q[1] - oy) / r, dz = (q[2] - oz) / r;
          let best = Infinity;
          for (let k = 0; k < tris.length; k += 10) {
            if (Math.abs(tris[k + 9] - s) > 0.25) continue;
            const t = rayTri(ox, oy, oz, dx, dy, dz, tris[k], tris[k + 1], tris[k + 2], tris[k + 3], tris[k + 4], tris[k + 5], tris[k + 6], tris[k + 7], tris[k + 8]);
            if (t < best) best = t;
          }
          if (Number.isFinite(best) && r > best + 1e-3) {
            outside++;
            const ex = r - best;
            if (ex > maxExcess) {
              maxExcess = ex;
              worst = `${mm.name} at [${q.map((v) => v.toFixed(2)).join(", ")}] (+${ex.toFixed(4)})`;
            }
          }
        }
      }
      if (outside > 0) failures.push(`${seg.label}: ${outside} outside, worst=${worst}`);
    }

    // Verify bilateral hand muscles & distal forearm tendons stay inside local skin-slice rings
    const handCheckNames = new Set([...handNames, ...forearmNames]);
    for (const side of ["r", "l"] as const) {
      const isLeft = side === "l";
      const f = makeFrame(land[`${side}-hand`], land[`${side}-finger-3-4`], isLeft ? lThumb : rThumb);
      const nS = 20;
      const slices: ({ cx: number; cy: number; maxR: number } | null)[] = [];
      for (let si = 0; si < nS; si++) {
        const s = ((si + 0.5) / nS) * f.length;
        const pts: [number, number][] = [];
        for (let i = 0; i < skinPos.length; i += 3) {
          if (isLeft ? skinPos[i] <= 2.45 : skinPos[i] >= -2.45) continue;
          const v = sub([skinPos[i], skinPos[i + 1], skinPos[i + 2]], f.origin);
          if (Math.abs(dot(v, f.e1) - s) > (f.length / nS) * 0.75) continue;
          const c2 = dot(v, f.e2), c3 = dot(v, f.e3);
          if (Math.hypot(c2, c3) <= 0.45) pts.push([c2, c3]);
        }
        if (pts.length < 6) { slices.push(null); continue; }
        const cx = pts.reduce((a, b) => a + b[0], 0) / pts.length;
        const cy = pts.reduce((a, b) => a + b[1], 0) / pts.length;
        const maxR = Math.max(...pts.map(([x, y]) => Math.hypot(x - cx, y - cy)));
        slices.push({ cx, cy, maxR });
      }
      let outside = 0;
      let worst = "";
      let maxExcess = 0;
      for (const mm of muscleMeshes) {
        if (!handCheckNames.has(mm.name)) continue;
        for (let i = 0; i < mm.verts.length; i += 3) {
          const q = [mm.verts[i], mm.verts[i + 1], mm.verts[i + 2]];
          if (isLeft ? q[0] < 0 : q[0] >= 0) continue;
          const v = sub(q, f.origin);
          const s = dot(v, f.e1);
          if (s < 0.05 || s > f.length - 0.05) continue;
          const si = Math.min(nS - 1, Math.max(0, Math.floor((s / f.length) * nS)));
          const sl = slices[si];
          if (!sl) continue;
          const r = Math.hypot(dot(v, f.e2) - sl.cx, dot(v, f.e3) - sl.cy);
          if (r > sl.maxR) {
            outside++;
            const ex = r - sl.maxR;
            if (ex > maxExcess) {
              maxExcess = ex;
              worst = `${mm.name} at [${q.map((x) => x.toFixed(2)).join(", ")}] (+${ex.toFixed(4)})`;
            }
          }
        }
      }
      if (outside > 0) failures.push(`hand-${side.toUpperCase()}: ${outside} outside, worst=${worst}`);
    }
    expect(failures).toEqual([]);
  });
});
