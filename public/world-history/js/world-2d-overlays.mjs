// D3 2D overlay renderers for World Atlas: interactive corridors & captions, straits, era-aware cities,
// milestones, Mesozoic dinosaurs, statutory Chinese sovereign islands, journeys, pins, and Jiangshan-serif labels.

import { WORLD_CITIES, isCityVisibleAtYear } from './world-cities-data.mjs?v=20261247';
import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261247';
import { WORLD_CORRIDORS, WORLD_PASSES } from './world-passes-corridors.mjs?v=20261247';
import { MODERN_COUNTRY_LABELS } from './world-polity-names.mjs?v=20261247';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261247';
import { evaluateFeatureFocusState, isCityActiveCapital } from './world-data-service.mjs?v=20261247';
import { compactPolityLabelI18n, formatWorldYearI18n, isWorldEn, polityDisplayName } from './world-i18n.mjs?v=20261247';
import {
  localizeCity, localizeCorridor, localizeDinosaur, localizeEra,
  localizeIsland, localizeJourney, localizePass, localizePersonProfile, localizeQuizItem,
} from './world-i18n-entities.mjs?v=20261247';
import { apply2DStopSpiderfyDom, compute2DStopSpiderfy } from './world-journey-layout.mjs?v=20261247';

export { compute2DStopSpiderfy };

const CJK_RE = /[\u4e00-\u9fff]/;

export function render2DCorridorsAndPasses(stage, year, visible, inQuiz) {
  stage.corridorGroup.selectAll('*').remove();
  if (!visible) return;
  const activeCors = WORLD_CORRIDORS.filter((c) => year >= c.span[0] && year <= c.span[1]);
  for (const cor of activeCors) {
    const lCor = localizeCorridor(cor);
    for (const seg of cor.segments) {
      const datum = { type: 'LineString', coordinates: seg };
      const sg = stage.corridorGroup
        .append('g')
        .attr('class', 'w2d-corridor-seg')
        .on('pointerenter', (ev) => stage.cb.onHoverCorridor?.(ev, cor))
        .on('pointermove', (ev) => stage.cb.onHoverCorridor?.(ev, cor))
        .on('pointerleave', () => stage.cb.onLeavePolity?.())
        .on('click', (ev) => {
          ev.stopPropagation();
          stage.cb.onSelectCorridor?.(cor);
        });
      sg.append('path').datum(datum).attr('class', `w2d-corridor w2d-corridor-${cor.kind}`).attr('d', stage.geoPath);
      sg.append('path').datum(datum).attr('class', 'w2d-corridor-hit').attr('d', stage.geoPath);
    }
    if (!inQuiz && Array.isArray(cor.segments[0]) && cor.segments[0].length >= 2) {
      const idx = cor.key === 'silk_overland' ? 3 : Math.floor(cor.segments[0].length * 0.5);
      const mid = cor.segments[0][Math.min(cor.segments[0].length - 1, idx)];
      const capG = stage.corridorGroup
        .append('g')
        .datum({ coord: mid, cor })
        .attr('class', 'w2d-corridor-cap')
        .on('pointerenter', (ev) => stage.cb.onHoverCorridor?.(ev, cor))
        .on('pointerleave', () => stage.cb.onLeavePolity?.())
        .on('click', (ev) => {
          ev.stopPropagation();
          stage.cb.onSelectCorridor?.(cor);
        });
      capG
        .append('text')
        .attr('class', `w2d-corridor-label is-${cor.kind}`)
        .attr('dy', -5)
        .text(lCor.name || lCor.title);
    }
  }
  if (inQuiz) return;
  const passes = WORLD_PASSES.filter((p) => year >= p.appear);
  const pg = stage.corridorGroup
    .selectAll('g.w2d-pass')
    .data(passes, (p) => p.key)
    .join('g')
    .attr('class', 'w2d-pass')
    .on('click', (ev, p) => {
      ev.stopPropagation();
      stage.cb.onSelectPass(p);
    });
  pg.append('rect').attr('x', -4.2).attr('y', -4.2).attr('width', 8.4).attr('height', 8.4);
  pg.append('title').text((p) => {
    const lp = localizePass(p);
    const nm = isWorldEn() ? lp.nameEn || lp.name : lp.nameZh;
    return lp.rangeZh ? `${nm} · ${lp.rangeZh}` : nm;
  });
}

export function render2DCitiesAndMilestones(stage, year, era, layers, inQuiz) {
  stage.cityGroup.selectAll('*').remove();
  stage.milestoneGroup.selectAll('*').remove();
  if (inQuiz) return;

  if (layers.cities && year > -1000000) {
    const cities = WORLD_CITIES.filter((c) => isCityVisibleAtYear(c, year));
    const cg = stage.cityGroup
      .selectAll('g')
      .data(cities, (c) => c.key)
      .join('g')
      .attr('class', (c) => `w2d-city${isCityActiveCapital(c, year) ? ' is-capital' : ''}`)
      .on('click', (ev, c) => {
        ev.stopPropagation();
        stage.cb.onSelectCity(c);
      });
    cg.append('circle').attr('r', 4.2);
    cg.append('text').attr('dy', -7).text((c) => localizeCity(c, year).activeName);
  }

  if (layers.milestones && era && Array.isArray(era.milestones)) {
    const locEra = localizeEra(era);
    const locMs = locEra?.milestones || era.milestones;
    const mg = stage.milestoneGroup
      .selectAll('g')
      .data(era.milestones)
      .join('g')
      .attr('class', (m) => `w2d-ms${m.year === year ? ' is-current' : ''}`)
      .on('click', (ev, m) => {
        ev.stopPropagation();
        stage.cb.onSelectMilestone(m);
      });
    mg.append('polygon').attr('points', '0,-6 5.5,0 0,6 -5.5,0');
    mg.append('title').text((m, idx) => {
      const lm = locMs[idx] || m;
      return `${formatWorldYearI18n(lm.year)} · ${lm.headline}`;
    });
  }
}

export function render2DDinosaursAndSovereignIslands(stage, year, showStatutoryChina, inQuiz) {
  stage.dinoGroup.selectAll('*').remove();
  stage.sovereignIslandGroup.selectAll('*').remove();
  if (inQuiz) return;

  if (year <= -65000000) {
    const dinos = dinosaursForYear(year);
    const dg = stage.dinoGroup
      .selectAll('g.w2d-dino')
      .data(dinos, (d) => d.id)
      .join('g')
      .attr('class', (d) => `w2d-dino${d.isChinaTreasure ? ' is-china-dino' : ''}`)
      .on('click', (ev, d) => {
        ev.stopPropagation();
        stage.cb.onSelectDino?.(d);
      });
    dg.append('circle').attr('r', 6.8);
    dg.append('path').attr('d', 'M-3.2,1.8 L0,-3.8 L3.2,1.8 Z').attr('fill', '#fff8eb');
    dg.append('text').attr('dy', -10).text((d) => {
      const ld = localizeDinosaur(d);
      return isWorldEn() ? ld.nameEn || ld.name : d.nameZh;
    });
  }

  if (showStatutoryChina) {
    const ig = stage.sovereignIslandGroup
      .selectAll('g.w2d-sov-island')
      .data(CHINA_SOVEREIGN_ISLANDS, (d) => d.key)
      .join('g')
      .attr('class', 'w2d-sov-island')
      .on('click', (ev, d) => {
        ev.stopPropagation();
        stage.cb.onSelectIsland?.(d);
      });
    ig.append('circle').attr('r', 2.6);
    ig.append('text')
      .attr('dx', (d) => (d.key === 'diaoyu_island' ? -8 : d.key === 'chiwei_islet' ? 10 : d.key === 'zhongsha_islands' ? -10 : 0))
      .attr('dy', (d) => (d.key === 'chiwei_islet' ? 11 : d.key === 'huangyan_island' ? 11 : -6))
      .text((d) => localizeIsland(d).name || d.nameZh);
    ig.append('title').text((d) => {
      const li = localizeIsland(d);
      const nm = li.name || d.nameZh;
      const grp = isWorldEn() ? li.group : li.groupZh;
      return grp ? `${nm} · ${grp}` : nm;
    });
  }
}

export function compute2DJourneyArcAndChevron(p1, p2) {
  if (!p1 || !p2) return null;
  const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  if (chord < 1) return null;
  const mx = (p1[0] + p2[0]) * 0.5;
  const my = (p1[1] + p2[1]) * 0.5 - Math.min(48, chord * 0.18);
  const t = 0.52;
  const omt = 1 - t;
  const cx = omt * omt * p1[0] + 2 * omt * t * mx + t * t * p2[0];
  const cy = omt * omt * p1[1] + 2 * omt * t * my + t * t * p2[1];
  const tx = 2 * omt * (mx - p1[0]) + 2 * t * (p2[0] - mx);
  const ty = 2 * omt * (my - p1[1]) + 2 * t * (p2[1] - my);
  const deg = (Math.atan2(ty, tx) * 180) / Math.PI;
  const d = `M${p1[0].toFixed(1)},${p1[1].toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  return { d, cx, cy, deg, chord };
}

export function render2DJourney(stage, journey) {
  stage.journeyGroup.selectAll('*').remove();
  if (!journey || !Array.isArray(journey.stops) || journey.stops.length === 0) return;
  const stops = journey.stops;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const p1 = stage.projection(stops[i].coord);
    const p2 = stage.projection(stops[i + 1].coord);
    if (!p1 || !p2 || Math.abs(stops[i + 1].coord[0] - stops[i].coord[0]) > 195) continue;
    const seg = compute2DJourneyArcAndChevron(p1, p2);
    if (!seg) continue;
    const isCur = journey.activeIdx === i + 1 || (journey.activeIdx < 0 && i === 0);
    stage.journeyGroup
      .append('path')
      .attr('class', `w2d-journey-halo${isCur ? ' is-active' : ''}`)
      .attr('d', seg.d);
    stage.journeyGroup
      .append('path')
      .attr('class', `w2d-journey-arc${isCur ? ' is-active' : ''}`)
      .attr('d', seg.d);
    if (seg.chord >= 20) {
      stage.journeyGroup
        .append('g')
        .datum(seg)
        .attr('class', `w2d-journey-dir${isCur ? ' is-active' : ''}`)
        .attr('transform', `translate(${seg.cx.toFixed(1)},${seg.cy.toFixed(1)}) rotate(${seg.deg.toFixed(1)})`)
        .append('path')
        .attr('class', 'w2d-journey-chevron')
        .attr('d', 'M-4.5,-3.15 L3.6,0 L-4.5,3.15 L-2.25,0 Z');
    }
  }
  const locJ = localizeJourney(journey);
  const locStops = locJ?.stops || stops;
  const sg = stage.journeyGroup
    .selectAll('g.w2d-stop')
    .data(stops)
    .join('g')
    .attr('class', (_, idx) => `w2d-stop${idx === journey.activeIdx ? ' is-active' : ''}`)
    .attr('data-stop-idx', (_, idx) => String(idx))
    .on('click', (ev, st) => {
      ev.stopPropagation();
      stage.cb.onSelectJourneyStop(stops.indexOf(st));
    });
  sg.append('line').attr('class', 'w2d-stop-leader').style('display', 'none');
  sg.append('circle').attr('class', 'w2d-stop-anchor').attr('r', 2.4).style('display', 'none');
  sg.append('circle').attr('class', 'w2d-stop-dot').attr('r', 8.5);
  sg.append('text').attr('dy', '0.35em').text((_, idx) => String(idx + 1));
  sg.append('title').text((st, idx) => {
    const ls = locStops[idx] || st;
    const place = ls.place || ls.siteZh || '';
    return place ? `${idx + 1}. ${place}` : String(idx + 1);
  });
  if (typeof sg.filter === 'function') sg.filter((_, idx) => idx === journey.activeIdx).raise();
  const curK = stage.svgEl && stage.d3?.zoomTransform ? stage.d3.zoomTransform(stage.svgEl).k : 1;
  apply2DStopSpiderfyDom(stage.journeyGroup, stops, stage.projection, curK || 1);
}

export function render2DPins(stage, activeTrace, quiz, focusedPersonProfile = null) {
  stage.pinGroup.selectAll('*').remove();
  if (Array.isArray(activeTrace)) {
    const g = stage.pinGroup.append('g').attr('class', 'w2d-trace-pin').datum(activeTrace);
    g.append('circle').attr('r', 6);
  }
  if (focusedPersonProfile && Array.isArray(focusedPersonProfile.coord)) {
    const lp = localizePersonProfile(focusedPersonProfile);
    const pName = isWorldEn() ? lp.nameEn || lp.name || lp.nameZh : lp.nameZh;
    const pg = stage.pinGroup.append('g').attr('class', 'w2d-person-pin').datum(focusedPersonProfile.coord);
    pg.append('circle').attr('r', 7);
    pg.append('text').attr('dy', -10).text(pName);
  }
  if (!quiz) return;
  if (Array.isArray(quiz.pendingCoord)) {
    stage.pinGroup.append('g').attr('class', 'w2d-quiz-guess').datum(quiz.pendingCoord).append('circle').attr('r', 6.5);
  }
  if (quiz.answered && quiz.currentItem) {
    const lq = localizeQuizItem(quiz.currentItem);
    const ansText = isWorldEn() ? lq.answerName || lq.target || lq.targetZh : lq.targetZh;
    const ans = quiz.currentItem.coord;
    const [ax, ay] = stage.projection(ans);
    for (const km of [1200, 600, 200]) {
      const [ex] = stage.projection([ans[0] + km / 111, ans[1]]);
      stage.pinGroup.append('circle').attr('class', 'w2d-quiz-ring').attr('cx', ax).attr('cy', ay).attr('r', Math.max(4, Math.abs(ex - ax)));
    }
    if (Array.isArray(quiz.lastGuessCoord)) {
      const [gx, gy] = stage.projection(quiz.lastGuessCoord);
      stage.pinGroup.append('line').attr('class', 'w2d-quiz-err').attr('x1', gx).attr('y1', gy).attr('x2', ax).attr('y2', ay);
      stage.pinGroup.append('g').attr('class', 'w2d-quiz-guess').datum(quiz.lastGuessCoord).append('circle').attr('r', 5);
    }
    const ag = stage.pinGroup.append('g').attr('class', 'w2d-quiz-ans').datum(ans);
    ag.append('circle').attr('r', 6.5);
    ag.append('text').attr('dy', -10).text(ansText);
  }
}

function render2DPolityLabels(stage, t, st) {
  if (!st || !st.layers.polities || !st.layers.labels || st.quiz) {
    stage.labelGroup.selectAll('text').remove();
    return;
  }
  const occupied = [];
  if (st.layers.cities && st.year > -1000000) {
    for (const c of WORLD_CITIES) {
      if (!isCityVisibleAtYear(c, st.year)) continue;
      const cp = t.apply(stage.projection(c.coord));
      const cname = localizeCity(c, st.year).activeName;
      const cw = CJK_RE.test(cname) ? 11.5 : 6.8;
      occupied.push({ x: cp[0], y: cp[1] - 9, w: cname.length * cw + 10 });
    }
  }
  const seen = new Set();
  const isPaleo = st.year <= -1000000;
  const basePx = stage.width < 640 ? 11.5 : 14;
  const placed = [];
  const sortedFeats = [...st.features].sort((a, b) => {
    const fa = evaluateFeatureFocusState(a, st, isPaleo).isFocused ? 1 : 0;
    const fb = evaluateFeatureFocusState(b, st, isPaleo).isFocused ? 1 : 0;
    if (fb !== fa) return fb - fa;
    return (b._area || 0) - (a._area || 0);
  });
  const offsets = [[0, 0], [-10.5, 6.8], [-11.5, 7.2], [-13.5, 6.2], [-7.5, 4.2], [0, 5.2], [0, -5.2], [7.5, 4.2]];
  for (const f of sortedFeats) {
    if (!f._rawName || seen.has(f._rawName)) continue;
    const focus = evaluateFeatureFocusState(f, st, isPaleo);
    if (!focus.isFocused && f._area * t.k * t.k < 0.0014) continue;
    const shortText = compactPolityLabelI18n(polityDisplayName(f));
    const isCjk = CJK_RE.test(shortText);
    const isLong = isCjk ? shortText.length >= 6 : shortText.length >= 13;
    const px = focus.isFocused ? basePx + 1.2 : isLong && t.k < 1.6 ? Math.max(10.5, basePx - 2.2) : basePx;
    const bw = Math.min(196, shortText.length * (px * (isCjk ? 1.02 : 0.58)) + 8);
    const cands = f._area >= 0.015 ? offsets : [[0, 0]];
    for (const [dlng, dlat] of cands) {
      const geo = dlng === 0 && dlat === 0 ? f._center : [f._center[0] + dlng, f._center[1] + dlat];
      if ((dlng !== 0 || dlat !== 0) && !stage.d3.geoContains(f, geo)) continue;
      const proj = stage.projection(geo);
      const p = t.apply(proj);
      if (p[0] < 12 || p[0] > stage.width - 12 || p[1] < 12 || p[1] > stage.height - 12) continue;
      if (!focus.isFocused && occupied.some((o) => Math.abs(p[0] - o.x) < (bw + o.w) * 0.45 && Math.abs(p[1] - o.y) < 14)) continue;
      occupied.push({ x: p[0], y: p[1], w: bw });
      seen.add(f._rawName);
      placed.push({ key: f._rawName, text: shortText, x: proj[0], y: proj[1], px, isFocused: focus.isFocused, isDim: focus.isDim });
      break;
    }
    if (placed.length >= 90) break;
  }

  stage.labelGroup
    .selectAll('text')
    .data(placed, (d) => d.key)
    .join('text')
    .attr('class', 'w2d-label')
    .classed('is-focused', (d) => d.isFocused)
    .classed('is-dim', (d) => d.isDim)
    .attr('x', (d) => d.x)
    .attr('y', (d) => d.y)
    .attr('font-size', (d) => d.px / t.k)
    .attr('stroke-width', (d) => (d.isFocused ? 3.8 : 3.2) / t.k)
    .text((d) => d.text);
}

export function rescale2DZoomOverlays(stage, t) {
  const inv = 1 / t.k;
  stage.cityGroup.selectAll('g').attr('transform', (c) => `translate(${stage.projection(c.coord)}) scale(${inv})`);
  stage.dinoGroup.selectAll('g.w2d-dino').attr('transform', (d) => `translate(${stage.projection(d.paleoCoord)}) scale(${inv})`);
  stage.sovereignIslandGroup
    .selectAll('g.w2d-sov-island')
    .attr('transform', (d) => `translate(${stage.projection(d.coord)}) scale(${inv})`)
    .selectAll('text')
    .style('display', (d) => (t.k >= (d.minZoomLabel || 1.8) ? null : 'none'));
  stage.corridorGroup.selectAll('g.w2d-pass').attr('transform', (p) => `translate(${stage.projection(p.coord)}) scale(${inv}) rotate(45)`);
  stage.corridorGroup
    .selectAll('g.w2d-corridor-cap')
    .attr('transform', (d) => `translate(${stage.projection(d.coord)}) scale(${inv})`)
    .style('display', t.k >= 1.05 ? null : 'none');
  stage.milestoneGroup.selectAll('g').attr('transform', (m) => `translate(${stage.projection(m.coord)}) scale(${inv})`);
  apply2DStopSpiderfyDom(stage.journeyGroup, stage.lastState?.journey?.stops || [], stage.projection, t.k);
  stage.journeyGroup
    .selectAll('g.w2d-journey-dir')
    .attr('transform', (d) => `translate(${d.cx.toFixed(1)},${d.cy.toFixed(1)}) scale(${inv}) rotate(${d.deg.toFixed(1)})`);
  stage.pinGroup.selectAll('g').attr('transform', (coord) => `translate(${stage.projection(coord)}) scale(${inv})`);

  const st = stage.lastState;
  render2DPolityLabels(stage, t, st);

  if (!st || st.year <= -1000000 || !st.layers.modernNames || st.quiz) {
    stage.modernLabelGroup.selectAll('text').remove();
  } else {
    stage.modernLabelGroup
      .selectAll('text')
      .data(MODERN_COUNTRY_LABELS)
      .join('text')
      .attr('class', 'w2d-modern-label')
      .attr('x', (c) => stage.projection(c.coord)[0])
      .attr('y', (c) => stage.projection(c.coord)[1])
      .attr('font-size', 11 / t.k)
      .attr('stroke-width', 2.4 / t.k)
      .text((c) => polityDisplayName(c.name));
  }
}
