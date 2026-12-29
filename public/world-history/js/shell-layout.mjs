// Shell layout helpers aligning China workspace with canonical Jiangshan 2D interactions:
// keeps #map-search-box floating at top-left of #viewport-frame and adds smooth mouse-wheel
// timeline window zoom (1x..10x) + double-click reset on China's #scrubber-rail-wrap.

import {
  createTimelineZoomState,
  panTimelineWindow,
  zoomTimelineWindow,
} from './world-timeline-zoom.mjs?v=20261239';

export function resolveInitialDimension(q) {
  return q && q.get('dim') === '2d' ? '2d' : '3d';
}

export function mountChinaSearchDock() {
  const wrap = document.querySelector('#china-workspace #scrubber-rail-wrap');
  const track = document.querySelector('#china-workspace #scrubber-track');
  const ticks = document.querySelector('#china-workspace #scrubber-ticks');
  if (!wrap || !track) return;

  let win = createTimelineZoomState();

  const applyTransform = () => {
    const span = Math.max(0.1, win.end - win.start);
    if (span >= 0.998) {
      track.style.width = '';
      track.style.marginLeft = '';
      if (ticks) {
        ticks.style.width = '';
        ticks.style.marginLeft = '';
      }
      return;
    }
    const zoom = 1 / span;
    const widthPct = `${(zoom * 100).toFixed(2)}%`;
    const offsetPct = `${(-win.start * zoom * 100).toFixed(2)}%`;
    track.style.width = widthPct;
    track.style.marginLeft = offsetPct;
    if (ticks) {
      ticks.style.width = widthPct;
      ticks.style.marginLeft = offsetPct;
    }
  };

  wrap.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = wrap.getBoundingClientRect();
      const viewFrac = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        win = panTimelineWindow(win, (e.deltaX / Math.max(1, rect.width)) * (win.end - win.start));
      } else {
        win = zoomTimelineWindow(win, viewFrac, e.deltaY, 10);
      }
      applyTransform();
    },
    { passive: false },
  );

  wrap.addEventListener('dblclick', () => {
    win = createTimelineZoomState();
    applyTransform();
  });

  const cnLayersLbl = document.getElementById('lbl-layers-btn');
  if (cnLayersLbl) {
    const syncSettingLbl = () => {
      if (cnLayersLbl.textContent === '图层') cnLayersLbl.textContent = '设置';
      else if (cnLayersLbl.textContent === '圖層') cnLayersLbl.textContent = '設置';
    };
    syncSettingLbl();
    new MutationObserver(syncSettingLbl).observe(cnLayersLbl, { childList: true, characterData: true, subtree: true });
  }
}
