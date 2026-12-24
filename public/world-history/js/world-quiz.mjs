// 10-Round Blind-Pin World Locate Challenge (舆图寻址挑战) matching Jiangshan quiz mechanics.

import { WORLD_QUIZ_BANK } from './world-passes-corridors.mjs?v=20261223';
import { formatWorldYear, greatCircleKm } from './world-data-service.mjs?v=20261223';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

export function evaluateWorldRank(score) {
  if (score >= 860) return '寰宇太史令 · 万国舆图大家';
  if (score >= 700) return '星海领航使 · 博通五洲';
  if (score >= 520) return '万国职方郎中 · 熟谙山海';
  if (score >= 320) return '远洋书记官 · 初识寰球';
  return '新晋航海学徒 · 待启新程';
}

export class WorldQuizRunner {
  constructor(hooks) {
    this.hooks = hooks;
    this.quiz = null;
  }

  start() {
    this.hooks.onBeforeQuizStart();
    const shuffled = [...WORLD_QUIZ_BANK].sort(() => Math.random() - 0.5).slice(0, 10);
    this.quiz = {
      deck: shuffled,
      index: 0,
      score: 0,
      distances: [],
      pendingCoord: null,
      lastGuessCoord: null,
      answered: false,
      finished: false,
      get currentItem() {
        return this.deck[this.index] || null;
      },
    };
    this._presentRound();
  }

  stop() {
    if (!this.quiz) return;
    this.quiz = null;
    const card = document.getElementById('w-challenge-card');
    if (card) card.classList.add('is-hidden');
    this.hooks.onStateChanged();
  }

  previewGuess(coord) {
    if (!this.quiz || this.quiz.answered || this.quiz.finished) return;
    this.quiz.pendingCoord = coord;
    this._renderCard();
    this.hooks.onStateChanged();
  }

  confirmGuess() {
    const q = this.quiz;
    if (!q || q.answered || !Array.isArray(q.pendingCoord)) return;
    const cur = q.currentItem;
    const km = Math.round(greatCircleKm(q.pendingCoord, cur.coord));
    const pts = km <= 200 ? 100 : km <= 600 ? 80 : km <= 1200 ? 55 : km <= 2000 ? 25 : 0;
    q.answered = true;
    q.lastGuessCoord = q.pendingCoord;
    q.pendingCoord = null;
    q.lastKm = km;
    q.lastPts = pts;
    q.score += pts;
    q.distances.push(km);
    this._renderCard();
    this.hooks.onJumpAndFocus(cur.year, cur.coord, 2.2);
  }

  nextRound() {
    const q = this.quiz;
    if (!q) return;
    if (q.index + 1 >= q.deck.length) {
      q.finished = true;
      this._submitScore(q);
      this._renderCard();
      return;
    }
    q.index += 1;
    q.answered = false;
    q.pendingCoord = null;
    q.lastGuessCoord = null;
    this._presentRound();
  }

  _presentRound() {
    const cur = this.quiz.currentItem;
    this._renderCard();
    this.hooks.onJumpAndFocus(cur.year, [20, 22], 1.05);
  }

  async _submitScore(q) {
    if (typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname)) return;
    const avg = q.distances.reduce((acc, v) => acc + v, 0) / Math.max(1, q.distances.length);
    try {
      await fetch('/api/atlas/quiz-scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientKey: 'browser-explorer',
          scope: 'world',
          dim: this.hooks.getDimension(),
          score: q.score,
          avgDistanceKm: Number(avg.toFixed(1)),
          rankTitle: evaluateWorldRank(q.score),
        }),
        signal: AbortSignal.timeout(5000),
      });
    } catch (_) {
      // Optional telemetry endpoint
    }
  }

  _renderCard() {
    const card = document.getElementById('w-challenge-card');
    if (!card || !this.quiz) return;
    card.classList.remove('is-hidden');
    card.replaceChildren();
    const q = this.quiz;

    const top = el('div', 'wc-top');
    top.append(
      el('span', 'wc-pill', '寰宇寻址'),
      el('span', 'wc-step', q.finished ? '十题完卷' : `第 ${q.index + 1} / ${q.deck.length} 题`),
      el('strong', 'wc-score', `得分 ${q.score}`)
    );
    const close = el('button', 'wj-close', '×');
    close.type = 'button';
    close.onclick = () => this.stop();
    top.append(close);
    card.append(top);

    if (q.finished) {
      const avg = Math.round(
        q.distances.reduce((a, b) => a + b, 0) / Math.max(1, q.distances.length)
      );
      const rank = evaluateWorldRank(q.score);
      card.append(
        el('div', 'wc-rank', `授封官阶：${rank}`),
        el('p', 'wc-summary', `总分 ${q.score} / 1000 · 平均球面误差 ${avg} 公里`)
      );
      const replay = el('button', 'wc-action-btn', '再开一局挑战');
      replay.type = 'button';
      replay.onclick = () => this.start();
      card.append(replay);
      return;
    }

    const cur = q.currentItem;
    card.append(
      el('div', 'wc-prompt', `请在舆图或 3D 地球上标定【${formatWorldYear(cur.year)}】的「${cur.targetZh}」`),
      el('div', 'wc-clue', `史事形势线索：${cur.clue}`)
    );

    const actions = el('div', 'wc-actions');
    if (!q.answered) {
      if (Array.isArray(q.pendingCoord)) {
        const confirmBtn = el('button', 'wc-action-btn', '确认落针判分');
        confirmBtn.type = 'button';
        confirmBtn.onclick = () => this.confirmGuess();
        actions.append(confirmBtn);
      } else {
        actions.append(el('span', 'wc-hint', '点击地图或旋转 3D 地球落针预览'));
      }
    } else {
      const verdict = el(
        'span',
        'wc-verdict',
        `误差 ${q.lastKm} km（+${q.lastPts} 分）· 答案：${cur.targetZh}（今 ${cur.modernZh}）`
      );
      const nextBtn = el(
        'button',
        'wc-action-btn',
        q.index + 1 >= q.deck.length ? '查看封号成绩 ›' : '下一题 ›'
      );
      nextBtn.type = 'button';
      nextBtn.onclick = () => this.nextRound();
      actions.append(verdict, nextBtn);
    }
    card.append(actions);
  }
}
