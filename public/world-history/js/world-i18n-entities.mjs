// Pure fallback-safe entity localizers for World Atlas historical & paleontological catalogs.
// Preserves canonical lookup identifiers (key, id, zhName, targetKey) while overlaying localized fields.

import { formatWorldYearI18n, getWorldEnBundle, isWorldEn, trUi } from './world-i18n.mjs?v=20261247';

const CJK_RE = /[\u4e00-\u9fff]/;

const STATUTORY_ISLAND_NAMES = Object.freeze({
  diaoyu_island: 'Diaoyu Dao', chiwei_islet: 'Chiwei Yu', dongsha_islands: 'Dongsha Qundao',
  xisha_islands: 'Xisha Qundao', zhongsha_islands: 'Zhongsha Qundao', huangyan_island: 'Huangyan Dao',
  nansha_islands: 'Nansha Qundao', zengmu_ansha: 'Zengmu Ansha', taiwan_island: 'Taiwan Island, China',
});

const ROLE_EN_MAP = Object.freeze({
  思想与哲学: 'Philosophy & Thought', '科学、数学与医学': 'Science, Mathematics & Medicine',
  '制度、改革与国家治理': 'Institutions, Reform & Statecraft', '文学、史学与艺术': 'Literature, Historiography & Arts',
  '航海、地理与考古探索': 'Navigation, Geography & Exploration', '近代独立、反法西斯与当代科创': 'Modern Independence, Anti-Fascism & Innovation',
});

const MACRO_KEY_MAP = Object.freeze({
  all: ['macroAll', 'macroAllShort'], mesozoic: ['macroMesozoic', 'macroMesozoicShort'],
  prehistory: ['macroPrehistory', 'macroPrehistoryShort'], civilization: ['macroCiv', 'macroCivShort'],
});

const EVIDENCE_KIND_EN = Object.freeze({
  fossil: 'Direct Fossil Evidence', melanosome: 'Melanosome Evidence', inferred: 'Phylogenetic Inference', none: 'No Fossil Evidence',
});
const EVIDENCE_SUBJECT_EN = Object.freeze({ skeleton: 'Skeleton', feathers: 'Plumage', skin: 'Skin Scales', colour: 'Coloration' });
const EVIDENCE_TITLE_EN = Object.freeze({
  skeleton: 'Body proportions and posture reconstructed from skeletal fossils',
  feathersfossil: 'Filamentous feathers or quill knobs directly preserved in fossils',
  feathersnone: 'No feather impressions known for this taxon; reconstructed without plumage',
  feathersinferred: 'Plumage inferred from closely related feathered fossils in the same clade',
  skinfossil: 'Skin scale impressions directly preserved in fossil specimens',
  colourmelanosome: 'Pigmentation reconstructed from fossilized melanosome micro-morphology',
  colourinferred: 'Coloration scientifically inferred from biome countershading',
});

export const landmarkEventKey = (ev) => (ev ? `${ev.year}|${ev.targetKey || ''}|${ev.titleZh || ''}` : '');

export function localizeEra(era) {
  if (!era || !isWorldEn()) return era;
  const tr = getWorldEnBundle()?.eras?.[era.key];
  if (!tr) return era;
  const fq = tr.fourQuestions || {};
  const spatial = fq.spatial || fq.spatialZh || '';
  const legacy = fq.legacy || fq.legacyZh || '';
  const turningPoint = fq.turningPoint || fq.turningPointZh || '';
  const chinaMirror = fq.chinaMirror || fq.chinaMirrorZh || '';
  const milestones = (era.milestones || []).map((m, idx) => {
    const tm = tr.milestones?.[idx] || tr.milestones?.find((x) => x.year === m.year);
    return tm ? { ...m, headline: tm.headline || m.headline, site: tm.site || m.site, sourceZh: tm.source || '' } : m;
  });
  return {
    ...era, title: tr.title || era.title, badge: tr.badge || era.badge, seat: tr.seat || era.seat, summary: tr.summary || era.summary,
    fourQuestions: { spatial, legacy, turningPoint, chinaMirror, spatialZh: spatial, legacyZh: legacy, turningPointZh: turningPoint, chinaMirrorZh: chinaMirror },
    milestones,
  };
}

export function localizeMacroEpoch(epoch) {
  if (!epoch || !isWorldEn()) return epoch;
  const keys = MACRO_KEY_MAP[epoch.id];
  return keys ? { ...epoch, label: trUi(keys[0]), shortLabel: trUi(keys[1]) } : epoch;
}

export function localizeSnapshotNote(yearKey, note = null, fallbackSummary = '') {
  if (!isWorldEn()) return note || (fallbackSummary ? { headlineZh: fallbackSummary, overviewZh: fallbackSummary } : null);
  const notes = getWorldEnBundle()?.snapshotNotes;
  const yNum = Number(yearKey);
  const tr = notes?.[String(yearKey)] || (yNum >= 1949 && yNum < 1960 ? notes?.['1949_prc'] : null);
  if (!tr) return fallbackSummary ? { ...(note || {}), headline: fallbackSummary, overview: fallbackSummary, headlineZh: fallbackSummary, overviewZh: fallbackSummary } : note;
  const headline = tr.headline || fallbackSummary;
  const overview = tr.overview || fallbackSummary;
  const chinaSync = tr.chinaSync || '';
  return { ...(note || {}), headline, overview, chinaSync, headlineZh: headline, overviewZh: overview, chinaSyncZh: chinaSync };
}

export function localizePolityProfile(keyZh, profile = null) {
  if (!isWorldEn()) return profile;
  const k = keyZh || profile?.zhName || '';
  const tr = k ? getWorldEnBundle()?.polityProfiles?.[k] : null;
  if (!tr) return profile;
  const enName = tr.enName || profile?.enName || k;
  return {
    ...(profile || {}), zhName: profile?.zhName || k, enName, displayName: enName,
    span: tr.span || '', spanZh: tr.span || '', capitals: tr.capitals || '', capitalsZh: tr.capitals || '',
    institutions: tr.institutions || '', institutionsZh: tr.institutions || '', narrative: tr.narrative || '', narrativeZh: tr.narrative || '',
    primarySource: tr.primarySource || '', citations: Array.isArray(tr.citations) ? tr.citations : [],
  };
}

export function localizeLandmarkEvent(ev) {
  if (!ev || !isWorldEn()) return ev;
  const tr = getWorldEnBundle()?.landmarkEvents?.[landmarkEventKey(ev)];
  return tr ? { ...ev, title: tr.title, headline: tr.title, titleZh: tr.title, detail: tr.detail, detailZh: tr.detail, source: tr.source, sourceZh: tr.source } : ev;
}

export function localizeJourney(journey) {
  if (!journey || !isWorldEn()) return journey;
  const tr = getWorldEnBundle()?.journeys?.[journey.key];
  if (!tr) return journey;
  const roleEn = tr.role || ROLE_EN_MAP[journey.role] || (!CJK_RE.test(journey.role || '') ? journey.role : tr.civilization || '');
  const stops = (journey.stops || []).map((s, idx) => {
    const ts = tr.stops?.[idx];
    if (!ts) return s;
    const place = ts.place || ts.site || ts.title || s.siteZh;
    const label = ts.label || place;
    const modern = ts.modern || place;
    const story = ts.story || ts.note || ts.title || tr.bio || s.story;
    const quote = ts.quote && !CJK_RE.test(ts.quote) ? ts.quote : '';
    return { ...s, label, labelZh: label, place, siteZh: place, modern, modernZh: modern, title: ts.title || place, note: story, story, quote };
  });
  const nameEn = tr.nameEn || journey.nameEn || journey.nameZh;
  return {
    ...journey, origNameZh: journey.nameZh, nameEn, nameZh: nameEn, role: roleEn,
    title: tr.title || journey.titleZh, titleZh: tr.title || journey.titleZh, span: tr.span || journey.span, spanZh: tr.span || journey.spanZh,
    civilization: tr.civilization || '', civilizationZh: tr.civilization || '', bio: tr.bio || journey.bio,
    quote: tr.quote || '', quoteZh: tr.quote || '', primarySource: tr.primarySource || '', stops,
  };
}

export function localizePersonProfile(person) {
  if (!person || !isWorldEn()) return person;
  const tr = getWorldEnBundle()?.personProfiles?.[person.id];
  const nameEn = tr?.nameEn || person.nameEn || person.nameZh;
  const roleEn = tr?.role || ROLE_EN_MAP[person.role] || (!CJK_RE.test(person.role || '') ? person.role : 'Historical Figure');
  if (!tr) return { ...person, origNameZh: person.nameZh, nameEn, nameZh: nameEn, role: roleEn };
  return {
    ...person, origNameZh: person.nameZh, name: nameEn, nameEn, nameZh: nameEn, role: roleEn,
    polity: tr.polity || '', polityZh: tr.polity || '', summary: tr.summary || '', summaryZh: tr.summary || '',
    quote: tr.quote || '', quoteZh: tr.quote || '', primarySource: tr.primarySource || '', citations: Array.isArray(tr.citations) ? tr.citations : [],
  };
}

export function localizeDualComparison(dual) {
  if (!dual || !isWorldEn()) return dual;
  const tr = getWorldEnBundle()?.dualComparisons?.[dual.id];
  return tr ? { ...dual, title: tr.title, titleZh: tr.title, eastName: tr.eastName, eastNameZh: tr.eastName, westName: tr.westName, westNameZh: tr.westName, synthesis: tr.synthesis, synthesisZh: tr.synthesis, source: tr.source, sourceZh: tr.source } : dual;
}

const pickPeriodCityName = (eraNames, activeYear) => {
  const y = Number(activeYear);
  const seg = Number.isFinite(y) && Array.isArray(eraNames) ? eraNames.find((s) => y >= s.from && y <= s.to) : null;
  return seg ? seg.name : '';
};

export function localizeCity(city, activeYear) {
  if (!city) return city;
  if (!isWorldEn()) return { ...city, activeName: pickPeriodCityName(city.eraNames, activeYear) || String(city.nameZh || '').replace(/（.*$/, '') };
  const tr = getWorldEnBundle()?.cities?.[city.key];
  const eraNames = Array.isArray(tr?.eraNames) ? tr.eraNames : [];
  const fullEn = tr?.nameEn || city.nameEn || city.nameZh;
  const shortEn = String(fullEn).split(' / ')[0].replace(/\s*\(.*$/, '').trim() || fullEn;
  const activeName = pickPeriodCityName(eraNames, activeYear) || shortEn;
  return {
    ...city, origNameZh: city.nameZh, name: fullEn, nameEn: fullEn, nameZh: fullEn, activeName,
    modern: tr?.modern || shortEn, modernZh: tr?.modern || shortEn, eraNames: eraNames.length > 0 ? eraNames : city.eraNames || [],
    badge: tr?.badge || city.badge, epitaph: tr?.epitaph || city.epitaph, lore: tr?.lore || city.lore,
  };
}

export function localizePass(pass) {
  if (!pass || !isWorldEn()) return pass;
  const tr = getWorldEnBundle()?.passes?.[pass.key];
  const nameEn = tr?.nameEn || pass.nameEn || pass.nameZh;
  return { ...pass, origNameZh: pass.nameZh, name: nameEn, nameEn, nameZh: nameEn, modern: tr?.modern || nameEn, modernZh: tr?.modern || nameEn, range: tr?.range || '', rangeZh: tr?.range || '', chokepoint: tr?.chokepoint || '', chokepointZh: tr?.chokepoint || '' };
}

export function localizeCorridor(corridor) {
  if (!corridor || !isWorldEn()) return corridor;
  const tr = getWorldEnBundle()?.corridors?.[corridor.key || corridor.id];
  const name = tr?.name || tr?.title || corridor.title;
  return { ...corridor, name, title: name, summary: tr?.summary || corridor.summary };
}

export function localizeIsland(island) {
  if (!island || !isWorldEn()) return island;
  const tr = getWorldEnBundle()?.islands?.[island.key];
  const name = tr?.name || STATUTORY_ISLAND_NAMES[island.key] || island.nameZh;
  return { ...island, origNameZh: island.nameZh, name, nameEn: name, nameZh: name, group: tr?.group || '', groupZh: tr?.group || '', note: tr?.note || '', noteZh: tr?.note || '', source: tr?.source || '', sourceZh: tr?.source || '' };
}

function buildDinoEvidenceTagsEn(ev, trEv) {
  if (!ev) return [];
  const tags = ['skeleton', 'feathers', 'skin', 'colour'].filter((k) => Boolean(ev[k])).map((k) => ({
    subjectZh: (k === 'colour' && trEv?.colourSubject) || EVIDENCE_SUBJECT_EN[k], kind: ev[k] === 'melanosome' ? 'fossil' : ev[k],
    labelZh: EVIDENCE_KIND_EN[ev[k]] || '', titleZh: EVIDENCE_TITLE_EN[k === 'skeleton' ? k : `${k}${ev[k]}`] || '',
  }));
  for (const x of trEv?.extra || []) {
    if (x.subject && !CJK_RE.test(x.subject)) tags.push({ subjectZh: x.subject, kind: x.kind || 'fossil', labelZh: EVIDENCE_KIND_EN[x.kind] || 'Direct Fossil Evidence', titleZh: x.title || '' });
  }
  return tags;
}

export function localizeDinosaur(dino) {
  if (!dino || !isWorldEn()) return dino;
  const tr = getWorldEnBundle()?.dinosaurs?.[dino.id];
  const nameEn = tr?.nameEn || (dino.latinName ? dino.latinName.split(' ')[0] : dino.nameZh);
  const tHot = tr?.teaching?.hotspots || [];
  const hotspots = (dino.hotspots || []).map((h, idx) => {
    const th = tHot[idx] || tHot.find((x) => (x.id || x.part) === h.part);
    const title = th?.title || th?.label || h.part;
    const detail = th?.detail || th?.note || '';
    return { ...h, title, label: title, labelZh: title, detail, note: detail, noteZh: detail };
  });
  return {
    ...dino, origNameZh: dino.nameZh, name: nameEn, nameEn, nameZh: nameEn,
    period: tr?.period || '', periodZh: tr?.period || '', diet: tr?.diet || '', dietZh: tr?.diet || '',
    locality: tr?.locality || '', localityZh: tr?.locality || '', formation: tr?.formation || '', formationZh: tr?.formation || '',
    discoverer: tr?.discoverer || '', discovererZh: tr?.discoverer || '',
    anatomyHighlights: Array.isArray(tr?.anatomyHighlights) ? tr.anatomyHighlights : [],
    summary: tr?.summary || '', summaryZh: tr?.summary || '', primarySource: tr?.primarySource || '',
    citations: Array.isArray(tr?.citations) ? tr.citations : [], hotspots,
    evidenceTags: buildDinoEvidenceTagsEn(dino.evidence, tr?.teaching?.evidence),
  };
}

export function localizeFeaturedTour(tour) {
  if (!tour || !isWorldEn()) return tour;
  const tr = getWorldEnBundle()?.featuredTours?.[tour.id];
  return tr ? { ...tour, title: tr.title || tour.title, sub: tr.sub || tour.sub } : tour;
}

export function localizeQuizItem(item, index = 0) {
  if (!item || !isWorldEn()) return item;
  const tr = getWorldEnBundle()?.quizBank?.[item.id || item.key || String(index)];
  const answerName = tr?.answerName || tr?.target || item.targetZh;
  const modern = tr?.modern || (tr?.hint && tr.hint !== tr.prompt ? tr.hint : answerName);
  const isPromptClue = Boolean(tr?.prompt && (!tr.hint || tr.hint === tr.modern) && !/^Pin\s/i.test(tr.prompt));
  const clue = tr?.clue || (isPromptClue ? tr.prompt : tr?.hint || tr?.prompt || item.clue);
  const prompt = isPromptClue ? trUi('quizPrompt', { year: formatWorldYearI18n(item.year), target: answerName })
    : tr?.prompt || trUi('quizPrompt', { year: formatWorldYearI18n(item.year), target: answerName });
  return { ...item, origTargetZh: item.targetZh, answerName, target: answerName, targetZh: answerName, modern, modernZh: modern, hint: clue, clue, prompt };
}
