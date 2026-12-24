// D3 2D overlay renderers for World Atlas: corridors, straits, cities, milestones, journeys, pins, and labels.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261223';
import { WORLD_CORRIDORS, WORLD_PASSES } from './world-passes-corridors.mjs?v=20261223';
import { MODERN_COUNTRY_LABELS } from './world-polity-names.mjs?v=20261223';
import { formatWorldYear } from './world-data-service.mjs?v=20261223';

export function render2DCorridorsAndPasses(stage, year, visible, inQuiz) {
  stage.corridorGroup.selectAll('*').remove();
  if (!visible) return;
  const activeCors = WORLD_CORRIDORS.filter((c) => year >= c.span[0] && year <= c.span[1]);
  for (const cor of activeCors) {
    for (const seg of cor.segments) {
      stage.corridorGroup
        .append('path')
        .datum({ type: 'LineString', coordinates: seg })
        .attr('class', `w2d-corridor w2d-corridor-${cor.kind}`)
        .attr('d', stage.geoPath);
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
  pg.append('title').text((p) => `${p.nameZh} · ${p.rangeZh}`);
}

export function render2DCitiesAndMilestones(stage, year, era, layers, inQuiz) {
  stage.cityGroup.selectAll('*').remove();
  stage.milestoneGroup.selectAll('*').remove();
  if (inQuiz) return;

  if (layers.cities) {
    const cities = WORLD_CITIES.filter((c) => year >= c.appear);
    const cg = stage.cityGroup
      .selectAll('g')
      .data(cities, (c) => c.key)
      .join('g')
      .attr('class', 'w2d-city')
      .on('click', (ev, c) => {
        ev.stopPropagation();
        stage.cb.onSelectCity(c);
      });
    cg.append('circle').attr('r', 4.2);
    cg.append('text').attr('dy', -7).text((c) => c.nameZh.split('（')[0]);
  }

  if (layers.milestones && era && Array.isArray(era.milestones)) {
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
    mg.append('title').text((m) => `${formatWorldYear(m.year)} · ${m.headline}`);
  }
}

export function render2DJourney(stage, journey) {
  stage.journeyGroup.selectAll('*').remove();
  if (!journey || !Array.isArray(journey.stops) || journey.stops.length === 0) return;
  const stops = journey.stops;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const p1 = stage.projection(stops[i].coord);
    const p2 = stage.projection(stops[i + 1].coord);
    if (!p1 || !p2) continue;
    if (Math.abs(stops[i + 1].coord[0] - stops[i].coord[0]) > 195) continue;
    const mx = (p1[0] + p2[0]) * 0.5;
    const my =
      (p1[1] + p2[1]) * 0.5 - Math.min(48, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.18);
    const isCur = journey.activeIdx === i + 1 || (journey.activeIdx < 0 && i === 0);
    stage.journeyGroup
      .append('path')
      .attr('class', `w2d-journey-arc${isCur ? ' is-active' : ''}`)
      .attr(
        'd',
        `M${p1[0].toFixed(1)},${p1[1].toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
      );
  }
  const sg = stage.journeyGroup
    .selectAll('g.w2d-stop')
    .data(stops)
    .join('g')
    .attr('class', (_, idx) => `w2d-stop${idx === journey.activeIdx ? ' is-active' : ''}`)
    .on('click', (ev, st) => {
      ev.stopPropagation();
      stage.cb.onSelectJourneyStop(stops.indexOf(st));
    });
  sg.append('circle').attr('r', 8.5);
  sg.append('text').attr('dy', '0.35em').text((_, idx) => String(idx + 1));
}

export function render2DPins(stage, activeTrace, quiz) {
  stage.pinGroup.selectAll('*').remove();
  if (Array.isArray(activeTrace)) {
    const g = stage.pinGroup.append('g').attr('class', 'w2d-trace-pin').datum(activeTrace);
    g.append('circle').attr('r', 6);
  }
  if (!quiz) return;
  if (Array.isArray(quiz.pendingCoord)) {
    const g = stage.pinGroup.append('g').attr('class', 'w2d-quiz-guess').datum(quiz.pendingCoord);
    g.append('circle').attr('r', 6.5);
  }
  if (quiz.answered && quiz.currentItem) {
    const ans = quiz.currentItem.coord;
    const [ax, ay] = stage.projection(ans);
    for (const km of [1200, 600, 200]) {
      const [ex] = stage.projection([ans[0] + km / 111, ans[1]]);
      const r = Math.max(4, Math.abs(ex - ax));
      stage.pinGroup
        .append('circle')
        .attr('class', 'w2d-quiz-ring')
        .attr('cx', ax)
        .attr('cy', ay)
        .attr('r', r);
    }
    if (Array.isArray(quiz.lastGuessCoord)) {
      const [gx, gy] = stage.projection(quiz.lastGuessCoord);
      stage.pinGroup
        .append('line')
        .attr('class', 'w2d-quiz-err')
        .attr('x1', gx)
        .attr('y1', gy)
        .attr('x2', ax)
        .attr('y2', ay);
      stage.pinGroup
        .append('g')
        .attr('class', 'w2d-quiz-guess')
        .datum(quiz.lastGuessCoord)
        .append('circle')
        .attr('r', 5);
    }
    const ag = stage.pinGroup.append('g').attr('class', 'w2d-quiz-ans').datum(ans);
    ag.append('circle').attr('r', 6.5);
    ag.append('text').attr('dy', -10).text(quiz.currentItem.targetZh);
  }
}

export function rescale2DZoomOverlays(stage, t) {
  const inv = 1 / t.k;
  stage.cityGroup
    .selectAll('g')
    .attr('transform', (c) => `translate(${stage.projection(c.coord)}) scale(${inv})`);
  stage.corridorGroup
    .selectAll('g.w2d-pass')
    .attr('transform', (p) => `translate(${stage.projection(p.coord)}) scale(${inv}) rotate(45)`);
  stage.milestoneGroup
    .selectAll('g')
    .attr('transform', (m) => `translate(${stage.projection(m.coord)}) scale(${inv})`);
  stage.journeyGroup
    .selectAll('g.w2d-stop')
    .attr('transform', (s) => `translate(${stage.projection(s.coord)}) scale(${inv})`);
  stage.pinGroup
    .selectAll('g')
    .attr('transform', (coord) => `translate(${stage.projection(coord)}) scale(${inv})`);

  const st = stage.lastState;
  if (!st || !st.layers.polities || !st.layers.labels || st.quiz) {
    stage.labelGroup.selectAll('text').remove();
  } else {
    const occupied = [];
    const seen = new Set();
    const fontPx = stage.width < 640 ? 11 : 13.5;
    const visible = st.features
      .filter((f) => {
        if (!f._rawName || seen.has(f._rawName) || f._area * t.k * t.k < 0.0014) return false;
        const p = t.apply(stage.projection(f._center));
        const bw = Math.min(165, f._zhName.length * fontPx + 14);
        if (p[0] < 12 || p[0] > stage.width - 12 || p[1] < 12 || p[1] > stage.height - 12) {
          return false;
        }
        if (
          occupied.some((o) => Math.abs(p[0] - o.x) < (bw + o.w) * 0.5 && Math.abs(p[1] - o.y) < 22)
        ) {
          return false;
        }
        occupied.push({ x: p[0], y: p[1], w: bw });
        seen.add(f._rawName);
        return true;
      })
      .slice(0, 85);

    stage.labelGroup
      .selectAll('text')
      .data(visible, (f) => f._rawName)
      .join('text')
      .attr('class', 'w2d-label')
      .attr('x', (f) => stage.projection(f._center)[0])
      .attr('y', (f) => stage.projection(f._center)[1])
      .attr('font-size', fontPx / t.k)
      .attr('stroke-width', 3 / t.k)
      .text((f) => (f._zhName.length > 16 ? `${f._zhName.slice(0, 15)}…` : f._zhName));
  }

  if (!st || !st.layers.modernNames || st.quiz) {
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
      .text((c) => c.name);
  }
}
