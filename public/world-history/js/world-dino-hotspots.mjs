// 3D-to-2D projected anatomy hotspot callouts for the K12 Dinosaur Turntable:
// Pinpoints exact 3D anatomical structures with a small seal-red target dot while offsetting
// numbered badges (1..4) outside the dinosaur silhouette connected by crisp red leader lines.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SLICE_COUNT = 24;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function sliceWindow(profile, fx) {
  const center = clamp(Math.floor(fx * SLICE_COUNT), 0, SLICE_COUNT - 1);
  let minY = Infinity;
  let maxY = -Infinity;
  let maxAbsZ = 0.05;
  for (let i = Math.max(0, center - 1); i <= Math.min(SLICE_COUNT - 1, center + 1); i += 1) {
    const s = profile.slices[i];
    if (s.minY < minY) minY = s.minY;
    if (s.maxY > maxY) maxY = s.maxY;
    if (s.maxAbsZ > maxAbsZ) maxAbsZ = s.maxAbsZ;
  }
  return { minY, maxY, maxAbsZ };
}

function svgEl(tag, cls = '') {
  const n = document.createElementNS(SVG_NS, tag);
  if (cls) n.setAttribute('class', cls);
  return n;
}

export class DinoHotspotController {
  constructor(THREE, onInteract) {
    this.THREE = THREE;
    this.onInteract = onInteract;
    this.hotspots = [];
    this.worldAnchors = [];
    this.anchorRelY = [];
    this.pinBtns = [];
    this.leaderItems = [];
    this.selectedIndex = 0;
    this.hiddenForFossil = false;
    this.specimenBox = null;
    this.projVec = new THREE.Vector3();
    this.cornerVec = new THREE.Vector3();

    this.pinsEl = document.createElement('div');
    this.pinsEl.className = 'w-dino-pins';

    this.svgLayer = svgEl('svg', 'w-dino-leaders');
    this.svgLayer.setAttribute('aria-hidden', 'true');
    this.pinsEl.appendChild(this.svgLayer);

    this.calloutEl = document.createElement('div');
    this.calloutEl.className = 'w-dino-callout is-hidden';
  }

  setHotspots(hotspots, procProfile, activeProfile, isModel, fossilMode) {
    this.hotspots = Array.isArray(hotspots) ? hotspots : [];
    this.hiddenForFossil = Boolean(fossilMode);
    this.specimenBox = activeProfile?.box ? activeProfile.box.clone() : null;
    this.pinsEl.replaceChildren(this.svgLayer);
    this.svgLayer.replaceChildren();
    this.pinBtns = [];
    this.leaderItems = [];
    this.worldAnchors = [];
    this.anchorRelY = [];

    if (this.hotspots.length === 0 || this.hiddenForFossil) {
      this.pinsEl.classList.add('is-hidden');
      this.calloutEl.classList.add('is-hidden');
      return;
    }

    const minY = this.specimenBox ? this.specimenBox.min.y : 0;
    const spanY = this.specimenBox ? Math.max(0.2, this.specimenBox.max.y - minY) : 2.0;

    this.pinsEl.classList.remove('is-hidden');
    for (let i = 0; i < this.hotspots.length; i += 1) {
      const h = this.hotspots[i];
      const worldPt = this._remapAnchor(h.anchor, procProfile, activeProfile, isModel);
      this.worldAnchors.push(worldPt);
      this.anchorRelY.push(clamp((worldPt.y - minY) / spanY, 0, 1));

      const grp = svgEl('g', 'w-dino-leader-grp');
      grp.style.display = 'none';
      const haloLine = svgEl('line', 'w-dino-leader-halo');
      const redLine = svgEl('line', 'w-dino-leader-line');
      const dot = svgEl('circle', 'w-dino-anchor-dot');
      dot.setAttribute('r', '3.4');
      grp.append(haloLine, redLine, dot);
      this.svgLayer.appendChild(grp);
      this.leaderItems.push({ grp, haloLine, redLine, dot });

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-dino-pin';
      btn.style.display = 'none';
      btn.textContent = String(i + 1);
      btn.title = `${i + 1}. ${h.labelZh}`;
      btn.setAttribute('aria-label', `解剖特征 ${i + 1}：${h.labelZh}`);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (this.onInteract) this.onInteract();
        this.select(this.selectedIndex === i ? -1 : i);
      });
      this.pinsEl.appendChild(btn);
      this.pinBtns.push(btn);
    }

    const nextIdx = this.selectedIndex >= 0 && this.selectedIndex < this.hotspots.length ? this.selectedIndex : 0;
    this.select(nextIdx);
  }

  updateAnchors(procProfile, activeProfile, isModel, fossilMode) {
    this.setHotspots(this.hotspots, procProfile, activeProfile, isModel, fossilMode);
  }

  _remapAnchor(anchor, procProfile, activeProfile, isModel) {
    const [ax, ay, az] = anchor;
    if (!isModel || !procProfile || !activeProfile) {
      return new this.THREE.Vector3(ax, ay, az);
    }
    const pBox = procProfile.box;
    const aBox = activeProfile.box;
    const fx = clamp((ax - pBox.min.x) / Math.max(1e-4, pBox.max.x - pBox.min.x), 0.02, 0.98);
    const wx = aBox.min.x + fx * (aBox.max.x - aBox.min.x);
    const pSl = sliceWindow(procProfile, fx);
    const aSl = sliceWindow(activeProfile, fx);
    const fy = clamp((ay - pSl.minY) / Math.max(0.12, pSl.maxY - pSl.minY), 0.05, 0.97);
    const wy = aSl.minY + fy * (aSl.maxY - aSl.minY);
    const fz = clamp(az / Math.max(0.06, pSl.maxAbsZ), -1.05, 1.05);
    const wz = fz * aSl.maxAbsZ;
    return new this.THREE.Vector3(wx, wy, wz);
  }

  select(index) {
    this.selectedIndex = index;
    for (let i = 0; i < this.pinBtns.length; i += 1) {
      const active = i === index;
      this.pinBtns[i].classList.toggle('is-active', active);
      this.pinBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      this.leaderItems[i]?.grp.classList.toggle('is-active', active);
    }
    this._renderCallout();
  }

  _renderCallout() {
    this.calloutEl.replaceChildren();
    if (this.hotspots.length === 0 || this.hiddenForFossil) {
      this.calloutEl.classList.add('is-hidden');
      return;
    }
    this.calloutEl.classList.remove('is-hidden');
    if (this.selectedIndex < 0 || this.selectedIndex >= this.hotspots.length) {
      const hint = document.createElement('div');
      hint.className = 'w-dino-callout-hint';
      hint.textContent = '点击序号查看解剖特征';
      this.calloutEl.appendChild(hint);
      return;
    }
    const h = this.hotspots[this.selectedIndex];
    const head = document.createElement('div');
    head.className = 'w-dino-callout-head';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'w-dino-callout-title';

    const num = document.createElement('span');
    num.className = 'w-dino-callout-num';
    num.textContent = String(this.selectedIndex + 1);

    const label = document.createElement('strong');
    label.textContent = h.labelZh;
    titleWrap.append(num, label);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'w-dino-callout-close';
    close.textContent = '×';
    close.setAttribute('aria-label', '收起解剖特征说明');
    close.addEventListener('click', () => this.select(-1));

    head.append(titleWrap, close);
    const body = document.createElement('p');
    body.className = 'w-dino-callout-note';
    body.textContent = h.noteZh;
    this.calloutEl.append(head, body);
  }

  _projectBodyEnvelope(camera, w, h) {
    const box = this.specimenBox;
    if (!box) return { cx: w * 0.45, cy: h * 0.52, minX: w * 0.2, maxX: w * 0.72, minY: h * 0.28, maxY: h * 0.76 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let k = 0; k < 8; k += 1) {
      this.cornerVec
        .set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z)
        .project(camera);
      const sx = (this.cornerVec.x * 0.5 + 0.5) * w;
      const sy = (-this.cornerVec.y * 0.5 + 0.5) * h;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    return { cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5, minX, maxX, minY, maxY };
  }

  project(camera, stageEl) {
    if (this.hiddenForFossil || this.pinBtns.length === 0) return;
    const w = stageEl.clientWidth || 320;
    const h = stageEl.clientHeight || 268;
    this.svgLayer.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const env = this._projectBodyEnvelope(camera, w, h);
    const halfSpanX = Math.max(36, (env.maxX - env.minX) * 0.5);
    const safeMinX = 20;
    const safeMaxX = w - 20;
    const minYForX = (x) => (x > w * 0.25 ? 42 : 24);
    const safeMaxY = h - 68;

    const placed = [];
    for (let i = 0; i < this.pinBtns.length; i += 1) {
      const btn = this.pinBtns[i];
      const leader = this.leaderItems[i];
      const anchor = this.worldAnchors[i];
      if (!anchor) continue;
      this.projVec.copy(anchor).project(camera);
      if (this.projVec.z < -1 || this.projVec.z > 1) {
        btn.style.display = 'none';
        leader.grp.style.display = 'none';
        continue;
      }
      const ax = (this.projVec.x * 0.5 + 0.5) * w;
      const ay = (-this.projVec.y * 0.5 + 0.5) * h;
      const relY = this.anchorRelY[i] ?? 0.5;

      // Push numbered badge outward away from dinosaur silhouette into surrounding margin
      const horizRatio = clamp((ax - env.cx) / halfSpanX, -1.15, 1.15);
      const goUp = relY >= 0.44 || ay > safeMaxY - 22;
      let dx = horizRatio * 0.85;
      let dy = goUp ? -1.0 : 0.72;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;

      let leadLen = goUp ? 50 : 44;
      const estMinY = minYForX(ax + dx * leadLen);
      if (goUp) {
        const clearTopY = clamp(env.minY - 10, estMinY, Math.max(estMinY, ay - 42));
        if (ay + dy * leadLen > clearTopY) {
          leadLen = Math.max(leadLen, Math.min(74, (ay - clearTopY) / Math.max(0.35, -dy)));
        }
      }

      const bx = clamp(ax + dx * leadLen, safeMinX, safeMaxX);
      const by = clamp(ay + dy * leadLen, minYForX(bx), safeMaxY);
      placed.push({ i, ax, ay, bx, by });
    }

    // Separate nearby numbered badges so callouts never touch or cross awkwardly
    const minSep = 32;
    for (let pass = 0; pass < 4; pass += 1) {
      for (let a = 0; a < placed.length; a += 1) {
        for (let b = a + 1; b < placed.length; b += 1) {
          const pa = placed[a];
          const pb = placed[b];
          let vx = pb.bx - pa.bx;
          let vy = pb.by - pa.by;
          const dist = Math.hypot(vx, vy);
          if (dist < minSep) {
            if (dist < 0.5) {
              vx = pb.ax >= pa.ax ? 1 : -1;
              vy = 0;
            } else {
              vx /= dist;
              vy /= dist;
            }
            const push = (minSep - dist) * 0.52;
            pa.bx = clamp(pa.bx - vx * push, safeMinX, safeMaxX);
            pa.by = clamp(pa.by - vy * push, minYForX(pa.bx), safeMaxY);
            pb.bx = clamp(pb.bx + vx * push, safeMinX, safeMaxX);
            pb.by = clamp(pb.by + vy * push, minYForX(pb.bx), safeMaxY);
          }
        }
      }
    }

    for (const p of placed) {
      const btn = this.pinBtns[p.i];
      const leader = this.leaderItems[p.i];
      btn.style.display = '';
      btn.style.left = `${p.bx.toFixed(1)}px`;
      btn.style.top = `${p.by.toFixed(1)}px`;

      leader.grp.style.display = '';
      const axS = p.ax.toFixed(1);
      const ayS = p.ay.toFixed(1);
      const bxS = p.bx.toFixed(1);
      const byS = p.by.toFixed(1);
      leader.dot.setAttribute('cx', axS);
      leader.dot.setAttribute('cy', ayS);
      leader.haloLine.setAttribute('x1', axS);
      leader.haloLine.setAttribute('y1', ayS);
      leader.haloLine.setAttribute('x2', bxS);
      leader.haloLine.setAttribute('y2', byS);
      leader.redLine.setAttribute('x1', axS);
      leader.redLine.setAttribute('y1', ayS);
      leader.redLine.setAttribute('x2', bxS);
      leader.redLine.setAttribute('y2', byS);
    }
  }
}
