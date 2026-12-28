// Object-space procedural skin for dinosaur materials (works without UVs): fbm mottling, a fine
// pebbled scale-cell pattern with derivative bump mapping, optional belly countershading, matte
// roughness breakup, and a shared albedo-proportional "ambient lift" for the dim globe light rig.

const SKIN_VERT_HEAD = `
uniform mat4 uSkinBind;
varying vec3 vSkinPos;
varying vec3 vSkinNrm;
`;

const SKIN_VERT_BODY = `
vSkinPos = (uSkinBind * vec4(transformed, 1.0)).xyz;
vSkinNrm = mat3(uSkinBind) * objectNormal;
`;

const SKIN_FRAG_HEAD = `
uniform vec4 uSkinA;
uniform vec3 uSkinBelly;
uniform float uDinoLift;
varying vec3 vSkinPos;
varying vec3 vSkinNrm;
float skHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float skNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(skHash(i), skHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(skHash(i + vec3(0.0, 1.0, 0.0)), skHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(skHash(i + vec3(0.0, 0.0, 1.0)), skHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(skHash(i + vec3(0.0, 1.0, 1.0)), skHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
float skFbm(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * skNoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s / 0.9375;
}
vec2 skCells(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = vec3(skHash(i + g), skHash(i + g + vec3(7.1, 3.3, 1.9)), skHash(i + g + vec3(2.7, 8.4, 5.6)));
        vec3 r = g + o * 0.85 - f;
        float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
    }
  }
  return vec2(sqrt(d1), sqrt(d2));
}
`;

const SKIN_FRAG_COLOR = `
vec3 skP = vSkinPos;
float skFw = length(fwidth(skP)) * uSkinA.x;
float skCellFade = 1.0 - smoothstep(0.36, 0.95, skFw);
vec2 skC = skCells(skP * uSkinA.x);
float skEdge = smoothstep(0.03, 0.2, skC.y - skC.x);
float skDome = 1.0 - smoothstep(0.0, 0.62, skC.x);
float skM = skFbm(skP * uSkinA.y);
float skM2 = skNoise(skP * uSkinA.y * 6.0);
float skUp = normalize(vSkinNrm).y;
vec3 skCol = diffuseColor.rgb * mix(0.72, 1.22, skM) * mix(0.9, 1.07, skM2);
skCol = mix(skCol, skCol * 0.72, uSkinA.w * smoothstep(0.2, 0.95, skUp));
skCol = mix(skCol, uSkinBelly * (0.86 + 0.28 * skM), uSkinA.w * 0.85 * (1.0 - smoothstep(-0.7, 0.1, skUp)));
skCol *= mix(1.0, mix(0.86, 1.02, skEdge) * (0.97 + 0.05 * skDome), skCellFade);
diffuseColor.rgb = skCol;
float skHeight = (skDome * 0.65 + skEdge * 0.35) * skCellFade;
`;

const SKIN_FRAG_ROUGH = `
roughnessFactor = clamp(roughnessFactor + (1.0 - skEdge) * 0.1 * skCellFade - skDome * 0.05 + (skM - 0.5) * 0.08, 0.0, 1.0);
`;

const SKIN_FRAG_BUMP = `
{
  vec3 skDpx = dFdx(-vViewPosition);
  vec3 skDpy = dFdy(-vViewPosition);
  float skRatio = length(skDpx) / max(1e-7, length(dFdx(vSkinPos)));
  float skK = skRatio / uSkinA.x * uSkinA.z;
  float skDhx = dFdx(skHeight) * skK;
  float skDhy = dFdy(skHeight) * skK;
  vec3 skR1 = cross(skDpy, normal);
  vec3 skR2 = cross(normal, skDpx);
  float skDet = dot(skDpx, skR1);
  vec3 skGrad = sign(skDet) * (skDhx * skR1 + skDhy * skR2);
  normal = normalize(abs(skDet) * normal - skGrad);
}
`;

const LIFT_FRAG = `
totalEmissiveRadiance += diffuseColor.rgb * uDinoLift;
`;

// opts: { cell (pattern-space units per scale), mottle (units per blotch), bump (0..1),
//         belly (countershade strength 0..1), bellyColor (THREE.Color), bind (THREE.Matrix4), lift ({value}) }
export function patchSkinShader(THREE, material, opts = {}) {
  const uniforms = {
    uSkinBind: { value: opts.bind ? opts.bind.clone() : new THREE.Matrix4() },
    uSkinA: { value: new THREE.Vector4(1 / Math.max(1e-4, opts.cell ?? 0.05), 1 / Math.max(1e-4, opts.mottle ?? 0.6), opts.bump ?? 0.5, opts.belly ?? 0) },
    uSkinBelly: { value: (opts.bellyColor ?? new THREE.Color(0xcfc2a8)).clone() },
    uDinoLift: opts.lift ?? { value: 0 },
  };
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey?.call(material) || 'std';
  material.onBeforeCompile = (shader, renderer) => {
    if (typeof prev === 'function') prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN_VERT_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SKIN_VERT_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKIN_FRAG_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN_FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${SKIN_FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SKIN_FRAG_BUMP}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIFT_FRAG}`);
  };
  material.customProgramCacheKey = () => `${prevKey}-skin-v2`;
  material.userData.dinoSkin = uniforms;
  return material;
}

// Adds albedo-proportional self-illumination to every not-yet-lifted material under root. The
// default suits the globe's dim ambient+sun rig; the turntable (studio lights) sets it to 0.
export function applyAmbientLift(root, initial, shared) {
  const lift = shared ?? { value: initial };
  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      if (mat.userData.dinoSkin) {
        mat.userData.dinoSkin.uDinoLift = lift;
        continue;
      }
      if (mat.userData.dinoLift) {
        mat.userData.dinoLift.ref = lift;
        continue;
      }
      const state = { ref: lift };
      mat.userData.dinoLift = state;
      const prev = mat.onBeforeCompile;
      const prevKey = mat.customProgramCacheKey?.call(mat) || 'std';
      mat.onBeforeCompile = (shader, renderer) => {
        if (typeof prev === 'function') prev.call(mat, shader, renderer);
        shader.uniforms.uDinoLift = state.ref;
        if (!shader.fragmentShader.includes('uniform float uDinoLift;')) {
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uDinoLift;')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIFT_FRAG}`);
        }
      };
      mat.customProgramCacheKey = () => `${prevKey}-lift`;
    }
  });
  root.userData.setAmbientLift = (v) => {
    lift.value = Math.max(0, Number(v) || 0);
  };
  return lift;
}
