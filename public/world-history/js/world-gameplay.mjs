// Jiangshan-mode Gameplay for World Atlas: 72 Primary-Quoted Person Chronicles & Multi-Stop Routes (点人溯事)
// composed with WorldQuizRunner (舆图寻址挑战).

import { WORLD_JOURNEYS } from './world-journeys-data.mjs?v=20261247';
import { formatWorldYear, greatCircleKm } from './world-data-service.mjs?v=20261247';
import { computeAdaptiveJourneyZoom, resolveStopShortLabel } from './world-journey-layout.mjs?v=20261247';
import { WorldQuizRunner } from './world-quiz.mjs?v=20261247';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

export class WorldGameplayController {
  constructor(hooks) {
    this.hooks = hooks;
    this.journey = null;
    this.journeyTimer = null;
    this.quizRunner = new WorldQuizRunner({
      ...hooks,
      onBeforeQuizStart: () => {
        this.closeJourney();
        hooks.onCloseGenealogy();
      },
    });
  }

  get quiz() {
    return this.quizRunner.quiz;
  }

  startQuiz() {
    this.quizRunner.start();
  }

  stopQuiz() {
    this.quizRunner.stop();
  }

  previewQuizGuess(coord) {
    this.quizRunner.previewGuess(coord);
  }

  findPerson(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    return (
      WORLD_JOURNEYS.find(
        (j) =>
          j.key === q ||
          j.key.toLowerCase() === q ||
          j.nameZh.toLowerCase().includes(q) ||
          (j.nameEn && j.nameEn.toLowerCase().includes(q)) ||
          j.titleZh.toLowerCase().includes(q),
      ) || null
    );
  }

  openPerson(personOrKey, stopIdx = 0) {
    const profile = typeof personOrKey === 'string' ? this.findPerson(personOrKey) : personOrKey;
    if (!profile) return null;
    this.stopQuiz();
    this.stopJourneyAutoplay();
    this.hooks.onCloseGenealogy?.();
    const clampedIdx = Math.max(0, Math.min(profile.stops.length - 1, Number(stopIdx) || 0));
    let totalKm = 0;
    for (let i = 0; i < profile.stops.length - 1; i += 1) {
      totalKm += greatCircleKm(profile.stops[i].coord, profile.stops[i + 1].coord);
    }
    this.journey = {
      kind: 'person',
      key: profile.key,
      role: profile.role || '',
      titleZh: profile.titleZh,
      nameZh: profile.nameZh,
      spanZh: profile.spanZh,
      bio: profile.bio,
      quoteZh: profile.quoteZh || '',
      quoteIsSummary: Boolean(profile.quoteIsSummary),
      primarySource: profile.primarySource || '',
      chinaPersonKey: profile.chinaPersonKey || null,
      stops: profile.stops,
      activeIdx: clampedIdx,
      totalKm: Math.round(totalKm),
      focusZoom: computeAdaptiveJourneyZoom(profile.stops),
      playing: false,
    };
    this._syncJourneyStop(true);
    return this.journey;
  }

  openCustomRoute(stops, titleZh = '自定义跨时空探索路线') {
    if (!Array.isArray(stops) || stops.length < 2) return null;
    this.stopQuiz();
    this.stopJourneyAutoplay();
    this.hooks.onCloseGenealogy?.();
    let totalKm = 0;
    for (let i = 0; i < stops.length - 1; i += 1) {
      totalKm += greatCircleKm(stops[i].coord, stops[i + 1].coord);
    }
    this.journey = {
      kind: 'custom',
      key: 'custom',
      role: '',
      titleZh,
      nameZh: '多站路线',
      spanZh: `${formatWorldYear(stops[0].year)} — ${formatWorldYear(stops[stops.length - 1].year)}`,
      bio: `共 ${stops.length} 站 · 球面大圆折算总里程约 ${Math.round(totalKm).toLocaleString()} 公里`,
      quoteZh: '',
      primarySource: '',
      chinaPersonKey: null,
      stops,
      activeIdx: 0,
      totalKm: Math.round(totalKm),
      focusZoom: computeAdaptiveJourneyZoom(stops),
      playing: false,
    };
    this._syncJourneyStop(true);
    return this.journey;
  }

  selectStop(idx, moveCamera = true) {
    if (!this.journey) return;
    this.journey.activeIdx = Math.max(0, Math.min(this.journey.stops.length - 1, idx));
    this._syncJourneyStop(moveCamera, true);
  }

  stepStop(delta) {
    if (!this.journey) return;
    const next = this.journey.activeIdx + delta;
    if (next < 0 || next >= this.journey.stops.length) {
      this.stopJourneyAutoplay();
      return;
    }
    this.selectStop(next, true);
  }

  toggleJourneyAutoplay() {
    if (!this.journey) return;
    if (this.journey.playing) {
      this.stopJourneyAutoplay();
      return;
    }
    this.journey.playing = true;
    if (this.journey.activeIdx >= this.journey.stops.length - 1) this.journey.activeIdx = 0;
    this._renderJourneyCard();
    this.journeyTimer = setInterval(() => {
      if (!this.journey || this.journey.activeIdx >= this.journey.stops.length - 1) {
        this.stopJourneyAutoplay();
        return;
      }
      this.stepStop(1);
    }, 2600);
  }

  stopJourneyAutoplay() {
    if (this.journeyTimer) {
      clearInterval(this.journeyTimer);
      this.journeyTimer = null;
    }
    if (this.journey) {
      this.journey.playing = false;
      this._renderJourneyCard();
    }
  }

  closeJourney() {
    this.stopJourneyAutoplay();
    this.journey = null;
    document.getElementById('w-journey-card')?.classList.add('is-hidden');
    this.hooks.onStateChanged();
  }

  _syncJourneyStop(moveCamera, preserve3DZoom = false) {
    if (!this.journey) return;
    const st = this.journey.stops[this.journey.activeIdx];
    this._renderJourneyCard();
    const zoom = this.journey.focusZoom || computeAdaptiveJourneyZoom(this.journey.stops);
    this.hooks.onJumpAndFocus(st.year, moveCamera ? st.coord : null, zoom, { preserve3DZoom });
  }

  _renderJourneyCard() {
    if (typeof document === 'undefined') return;
    const card = document.getElementById('w-journey-card');
    if (!card || !this.journey) return;
    card.classList.remove('is-hidden');
    card.replaceChildren();

    const j = this.journey;
    const st = j.stops[j.activeIdx];

    const top = el('div', 'wj-head');
    const meta = el('div', 'wj-title-wrap');
    const rolePrefix = j.role ? `${j.role} · ` : '';
    meta.append(
      el('span', 'wj-kicker', `点人溯事 · ${rolePrefix}全程约 ${j.totalKm.toLocaleString()} km`),
      el('strong', 'wj-title', j.titleZh),
    );
    const close = el('button', 'wj-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', '关闭人物行迹');
    close.onclick = () => this.closeJourney();
    top.append(meta, close);
    card.append(top);

    const pills = el('div', 'wj-stops');
    j.stops.forEach((item, idx) => {
      const b = el(
        'button',
        `wj-stop-pill${idx === j.activeIdx ? ' is-active' : ''}`,
        `${idx + 1}. ${resolveStopShortLabel(item)}`,
      );
      b.type = 'button';
      b.onclick = () => this.selectStop(idx, true);
      pills.append(b);
    });
    card.append(pills);

    const body = el('div', 'wj-body');
    body.append(
      el('div', 'wj-stop-meta', `${formatWorldYear(st.year)} · ${st.siteZh}（今 ${st.modernZh || st.siteZh}）`),
      el('p', 'wj-story', st.story || j.bio),
    );
    if (st.quote) body.append(el('blockquote', 'wj-quote', st.quote));
    if (j.quoteZh && j.primarySource) {
      const citeText = j.quoteIsSummary
        ? `史料与实证提要：${j.quoteZh} — ${j.primarySource}`
        : `原典铭记：“${j.quoteZh}” — ${j.primarySource}`;
      body.append(el('div', 'w-cite-item', citeText));
    }
    card.append(body);

    const nav = el('div', 'wj-nav');
    const prev = el('button', 'wj-btn', '‹ 上一站');
    prev.type = 'button';
    prev.disabled = j.activeIdx <= 0;
    prev.onclick = () => this.stepStop(-1);

    const play = el('button', 'wj-btn wj-btn-play', j.playing ? '暂停巡礼' : '自动巡礼');
    play.type = 'button';
    play.onclick = () => this.toggleJourneyAutoplay();

    const next = el('button', 'wj-btn', '下一站 ›');
    next.type = 'button';
    next.disabled = j.activeIdx >= j.stops.length - 1;
    next.onclick = () => this.stepStop(1);

    nav.append(prev, play, next);
    if (j.chinaPersonKey) {
      const cn = el('button', 'wj-btn wj-btn-cn', '中国详图行迹 ↗');
      cn.type = 'button';
      cn.onclick = () => this.hooks.onOpenChinaPerson(j.chinaPersonKey);
      nav.append(cn);
    }
    card.append(nav);
  }
}
