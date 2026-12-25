// Shell layout helpers aligning the China workspace with the YaYaExplore list/map pattern.
// On desktop the China search box docks at the top of the left chronicle panel (same place as
// the world search); on narrow screens it returns to the map overlay so mobile keeps it visible.

const DESKTOP_QUERY = '(min-width: 901px)';

function dockChinaSearch(isDesktop) {
  const box = document.getElementById('map-search-box');
  const pane = document.getElementById('chronicle-pane');
  const frame = document.getElementById('viewport-frame');
  if (!box || !pane || !frame) return;
  if (isDesktop && box.parentElement !== pane) {
    pane.prepend(box);
    box.classList.add('is-docked');
  } else if (!isDesktop && box.parentElement !== frame) {
    const anchor = document.getElementById('map-key');
    frame.insertBefore(box, anchor || null);
    box.classList.remove('is-docked');
  }
}

export function mountChinaSearchDock() {
  const mq = window.matchMedia(DESKTOP_QUERY);
  dockChinaSearch(mq.matches);
  mq.addEventListener('change', (e) => dockChinaSearch(e.matches));
}
