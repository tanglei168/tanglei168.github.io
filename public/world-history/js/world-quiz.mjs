// 10-Round Blind-Pin World Locate Challenge (舆图寻址挑战) matching Jiangshan quiz mechanics.

import { WORLD_QUIZ_BANK } from './world-passes-corridors.mjs?v=20261247';
import { greatCircleKm } from './world-data-service.mjs?v=20261247';
import { formatWorldYearI18n, isWorldEn, trUi } from './world-i18n.mjs?v=20261247';
import { localizeQuizItem } from './world-i18n-entities.mjs?v=20261247';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

export function evaluateWorldRank(score) {
  if (score >= 860) return trUi('quizRank1');
  if (score >= 700) return trUi('quizRank2');
  if (score >= 520) return trUi('quizRank3');
  if (score >= 320) return trUi('quizRank4');
  return trUi('quizRank5');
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
    document.getElementById('w-challenge-card')?.classList.add('is-hidden');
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
    } catch (err) {
      console.warn('Quiz score save skipped:', err.message);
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
      el('span', 'wc-pill', trUi('quizTitle')),
      el('span', 'wc-step', q.finished ? trUi('quizFinished') : trUi('quizStep', { cur: q.index + 1, total: q.deck.length })),
      el('strong', 'wc-score', trUi('quizScore', { score: q.score })),
    );
    const close = el('button', 'wj-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', isWorldEn() ? 'Close challenge' : '关闭');
    close.onclick = () => this.stop();
    top.append(close);
    card.append(top);

    if (q.finished) {
      const avg = Math.round(q.distances.reduce((a, b) => a + b, 0) / Math.max(1, q.distances.length));
      const rank = evaluateWorldRank(q.score);
      card.append(
        el('div', 'wc-rank', trUi('quizRankPrefix', { rank })),
        el('p', 'wc-summary', trUi('quizSummary', { score: q.score, avg })),
      );
      const replay = el('button', 'wc-action-btn', trUi('quizReplay'));
      replay.type = 'button';
      replay.onclick = () => this.start();
      card.append(replay);
      return;
    }

    const rawCur = q.currentItem;
    const cur = localizeQuizItem(rawCur, q.index);
    const promptText = cur.prompt || trUi('quizPrompt', { year: formatWorldYearI18n(cur.year), target: cur.targetZh });
    card.append(
      el('div', 'wc-prompt', promptText),
      el('div', 'wc-clue', trUi('quizClue', { clue: cur.clue })),
    );

    const actions = el('div', 'wc-actions');
    if (!q.answered) {
      if (Array.isArray(q.pendingCoord)) {
        const confirmBtn = el('button', 'wc-action-btn', trUi('quizConfirm'));
        confirmBtn.type = 'button';
        confirmBtn.onclick = () => this.confirmGuess();
        actions.append(confirmBtn);
      } else {
        actions.append(el('span', 'wc-hint', trUi('quizClickHint')));
      }
    } else {
      const verdict = el(
        'span',
        'wc-verdict',
        trUi('quizVerdict', { km: q.lastKm, pts: q.lastPts, target: cur.targetZh, modern: cur.modernZh }),
      );
      const nextBtn = el(
        'button',
        'wc-action-btn',
        trUi(q.index + 1 >= q.deck.length ? 'quizViewRank' : 'quizNext'),
      );
      nextBtn.type = 'button';
      nextBtn.onclick = () => this.nextRound();
      actions.append(verdict, nextBtn);
    }
    card.append(actions);
  }
}
