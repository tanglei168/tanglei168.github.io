// GPU idle motion for single-mesh dinosaur bodies: tail sway wave, neck bob/sway and rib breathing,
// injected via onBeforeCompile (shared program cache) plus an exact CPU mirror for rigid head groups.

const SWAY_GLSL = `
uniform float uDinoT;
uniform vec4 uDinoTail;
uniform vec4 uDinoNeck;
uniform vec4 uDinoBreath;
vec3 dinoSway(vec3 p) {
  float tt = max(0.0, (uDinoTail.x - p.x) / uDinoTail.y);
  p.z += uDinoTail.z * tt * tt * sin(uDinoT * 1.25 - tt * uDinoTail.w);
  p.y += uDinoTail.z * 0.25 * tt * tt * sin(uDinoT * 0.8 + 1.3);
  float nn = clamp((p.x - uDinoNeck.x) / uDinoNeck.y, 0.0, 1.0);
  float nw = nn * nn;
  p.y += uDinoNeck.z * nw * sin(uDinoT * 0.9);
  p.z += uDinoNeck.w * nw * sin(uDinoT * 0.55 + 0.7);
  float bx = clamp((p.x - uDinoBreath.x) / max(0.001, uDinoBreath.y - uDinoBreath.x), 0.0, 1.0);
  float bw = sin(bx * 3.14159) * uDinoBreath.w * (0.5 + 0.5 * sin(uDinoT * 1.7));
  p.y = uDinoBreath.z + (p.y - uDinoBreath.z) * (1.0 + bw);
  p.z *= 1.0 + bw;
  return p;
}
`;

const PROJECT_GLSL = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.xyz = dinoSway( mvPosition.xyz );
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;

// cfg: { tailX0, tailLen, tailAmp, tailWave, neckX0, neckLen, neckAmpY, neckAmpZ, breathX0, breathX1, centerY, breathAmp }
export function createDinoMotion(THREE, cfg) {
  const uniforms = {
    uDinoT: { value: 0 },
    uDinoTail: { value: new THREE.Vector4(cfg.tailX0, Math.max(0.01, cfg.tailLen), cfg.tailAmp, cfg.tailWave ?? 2.2) },
    uDinoNeck: { value: new THREE.Vector4(cfg.neckX0, Math.max(0.01, cfg.neckLen), cfg.neckAmpY, cfg.neckAmpZ) },
    uDinoBreath: { value: new THREE.Vector4(cfg.breathX0, cfg.breathX1, cfg.centerY, cfg.breathAmp ?? 0.012) },
  };

  const patch = (material) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${SWAY_GLSL}`)
        .replace('#include <project_vertex>', PROJECT_GLSL);
    };
    material.customProgramCacheKey = () => 'dino-sway-v1';
    return material;
  };

  const depthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));

  // Exact JS mirror of dinoSway (without breathing) for rigid attachments such as the head group.
  const offsetAt = (x, out) => {
    const t = uniforms.uDinoT.value;
    const tail = uniforms.uDinoTail.value;
    const neck = uniforms.uDinoNeck.value;
    const tt = Math.max(0, (tail.x - x) / tail.y);
    out.set(0, 0, 0);
    out.z += tail.z * tt * tt * Math.sin(t * 1.25 - tt * tail.w);
    out.y += tail.z * 0.25 * tt * tt * Math.sin(t * 0.8 + 1.3);
    const nn = Math.min(1, Math.max(0, (x - neck.x) / neck.y));
    const nw = nn * nn;
    out.y += neck.z * nw * Math.sin(t * 0.9);
    out.z += neck.w * nw * Math.sin(t * 0.55 + 0.7);
    return out;
  };

  return {
    uniforms,
    patch,
    depthMaterial,
    offsetAt,
    setTime(t) {
      uniforms.uDinoT.value = t;
    },
  };
}
