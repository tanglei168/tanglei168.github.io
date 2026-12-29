// World macro-regions, homeland label anchors, modern country labels, and 100% Chinese polity lexicon runtime.

export const WORLD_REGIONS = Object.freeze([
  { id: 'eastAsia', name: '东亚与东南亚', color: '#b55239', center: [112, 29], zoom: 2.35 },
  { id: 'southAsia', name: '南亚次大陆', color: '#b67d2d', center: [78, 21], zoom: 3.1 },
  { id: 'westAsia', name: '西亚·中亚·北亚', color: '#5c6f8c', center: [56, 39], zoom: 2.15 },
  { id: 'europe', name: '欧洲与地中海', color: '#4d7358', center: [15, 48], zoom: 2.9 },
  { id: 'africa', name: '非洲大陆', color: '#a86048', center: [20, 4], zoom: 2.25 },
  { id: 'northAmerica', name: '北美洲与中美洲', color: '#3f7678', center: [-97, 36], zoom: 2.15 },
  { id: 'southAmerica', name: '南美洲与安第斯', color: '#8b7745', center: [-63, -17], zoom: 2.35 },
  { id: 'oceania', name: '大洋洲与太平洋', color: '#78668a', center: [144, -21], zoom: 2.3 },
]);

export const WORLD_CONTINENTS = Object.freeze([
  { id: 'asia', name: '亚洲', shortName: '亚洲', center: [88, 31], zoom: 1.95 },
  { id: 'europe', name: '欧洲', shortName: '欧洲', center: [15, 50], zoom: 2.75 },
  { id: 'africa', name: '非洲', shortName: '非洲', center: [20, 3], zoom: 2.2 },
  { id: 'northAmerica', name: '北美洲', shortName: '北美', center: [-97, 37], zoom: 2.05 },
  { id: 'southAmerica', name: '南美洲', shortName: '南美', center: [-62, -17], zoom: 2.25 },
  { id: 'oceania', name: '大洋洲', shortName: '大洋洲', center: [142, -23], zoom: 2.25 },
  { id: 'antarctica', name: '南极洲', shortName: '南极', center: [0, -76], zoom: 1.85 },
]);

export const POLITY_CONTINENT_OVERRIDES = Object.freeze({
  '中华人民共和国': 'asia',
  '中华民国': 'asia',
  '中国': 'asia',
  '俄罗斯': 'europe',
  '苏联': 'europe',
  '俄罗斯帝国': 'europe',
  '莫斯科沙皇国': 'europe',
  '莫斯科大公国': 'europe',
  '莫斯科公国': 'europe',
  '罗马帝国': 'europe',
  '罗马共和国': 'europe',
  '西罗马帝国': 'europe',
  '东罗马帝国': 'europe',
  '拜占庭帝国（东罗马）': 'europe',
  '拜占庭帝国': 'europe',
  '拜占庭': 'europe',
  '亚历山大帝国': 'europe',
  '土耳其': 'asia',
  '奥斯曼帝国': 'asia',
  '阿拉伯帝国': 'asia',
  '倭马亚王朝（白衣大食）': 'asia',
  '倭马亚王朝': 'asia',
  '阿拔斯王朝（黑衣大食）': 'asia',
  '阿拔斯王朝': 'asia',
  '波斯阿契美尼德帝国': 'asia',
  '安息帝国（帕提亚）': 'asia',
  '萨珊波斯帝国': 'asia',
  '萨珊波斯': 'asia',
  '埃及': 'africa',
  '古埃及': 'africa',
  '托勒密埃及': 'africa',
  '托勒密王朝': 'africa',
  '迦太基': 'africa',
  '波利尼西亚航海群体': 'oceania',
  '巴布亚原住民': 'oceania',
});

// Curated homeland centroids preventing overseas islands/territories from pulling labels into oceans
export const POLITY_LABEL_ANCHORS = Object.freeze({
  '中华人民共和国': [104.2, 35.8],
  '中华民国': [106.5, 33.8],
  '中国': [104.2, 35.8],
  '莫斯科沙皇国': [42.0, 56.5],
  '拜占庭帝国（东罗马）': [28.97, 41.01],
  '清朝': [106.5, 36.2],
  '明朝': [111.5, 32.5],
  '元朝': [108.0, 38.0],
  '宋朝': [111.5, 31.5],
  '南宋': [113.5, 28.5],
  '唐朝': [106.5, 29.5],
  '隋朝': [111.5, 28.8],
  '汉朝': [111.5, 28.6],
  '西汉': [107.2, 29.2],
  '东汉': [111.5, 28.6],
  '秦朝': [110.5, 28.8],
  '美国': [-98.5, 39.5],
  '加拿大': [-105.5, 57.5],
  '俄罗斯': [92.0, 61.5],
  '苏联': [76.0, 58.0],
  '俄罗斯帝国': [76.0, 58.0],
  '法国': [2.3, 46.6],
  '法兰西第一帝国': [3.0, 47.0],
  '英国': [-2.1, 53.6],
  '大英帝国': [-2.1, 53.6],
  '大不列颠及爱尔兰联合王国': [-3.2, 54.0],
  '西班牙': [-3.7, 40.2],
  '西班牙帝国': [-3.7, 40.2],
  '葡萄牙': [-8.0, 39.6],
  '荷兰': [5.4, 52.2],
  '丹麦': [9.5, 56.1],
  '挪威': [9.6, 61.5],
  '日本': [138.2, 36.3],
  '日本帝国': [138.2, 36.3],
  '印度尼西亚': [117.0, -2.3],
  '马来西亚': [109.2, 3.8],
  '智利': [-71.0, -33.5],
  '澳大利亚': [134.0, -25.0],
  '新西兰': [172.5, -41.5],
});

export const CORE_WORLD_NAMES = Object.freeze({
  "People's Republic of China": '中华人民共和国',
  'Republic of China': '中华民国',
  'China': '中国',
  'Qing': '清朝',
  'Qing Empire': '清朝',
  'Manchu Empire': '清朝',
  'Southern Ming': '南明',
  'Ming': '明朝',
  'Ming Chinese Empire': '明朝',
  'Ming Empire': '明朝',
  'Yuan': '元朝',
  'Great Yuan': '元朝',
  'Khanate of the Great Khan': '元朝（大汗直辖）',
  'Song Empire': '宋朝',
  'Southern Song': '南宋',
  'Liao': '辽朝',
  'Jin Dynasty': '金朝',
  'Jin Dynasty (Jurchen)': '金朝（女真）',
  'Xixia': '西夏',
  'Tang': '唐朝',
  'Tang Empire': '唐朝',
  'Sui': '隋朝',
  'Sui Empire': '隋朝',
  'Northern Wei Dynasty': '北魏',
  'Southern Dynasties (Qi & Liang)': '南朝（齐·梁）',
  'Jin': '晋朝',
  'Three Kingdoms': '三国',
  'Han': '汉朝',
  'Han Empire': '汉朝',
  'Western Han': '西汉',
  'Eastern Han': '东汉',
  'Qin': '秦朝',
  'State of Qin (Warring States)': '战国秦国',
  'Eastern Zhou (Spring and Autumn)': '东周（春秋列国）',
  'Western Zhou Dynasty': '西周',
  'Zhou': '周朝',
  'Zhou states': '东周列国',
  'Shang': '商朝',
  'Shang Dynasty': '商朝',
  'Xia': '夏朝（二里头王都文明）',
  'Erlitou': '二里头文化',
  'Taiwan': '中国台湾',
  'Hong Kong': '中国香港',
  'Macau': '中国澳门',
  'Macao': '中国澳门',
  'Tibet': '中国西藏',
  'Xinjiang': '中国新疆',
  'Roman Empire': '罗马帝国',
  'Roman Republic': '罗马共和国',
  'Byzantine Empire': '拜占庭帝国（东罗马）',
  'Ottoman Empire': '奥斯曼帝国',
  'Abbasid Caliphate': '阿拔斯王朝（黑衣大食）',
  'Umayyad Caliphate': '倭马亚王朝（白衣大食）',
  'Mongol Empire': '蒙古帝国',
  'Achaemenid Empire': '波斯阿契美尼德帝国',
  'Macedonian Empire': '马其顿亚历山大帝国',
  'Maurya Empire': '孔雀王朝',
  'Gupta Empire': '笈多王朝',
  'Mughal Empire': '莫卧儿帝国',
  'United States': '美国',
  'United States of America': '美国',
  'Russia': '俄罗斯',
  'Russian Empire': '俄罗斯帝国',
  'USSR': '苏联',
  'Soviet Union': '苏联',
  'United Kingdom': '英国',
  'France': '法国',
  'Germany': '德国',
  'Japan': '日本',
  'India': '印度',
});

let activeLexicon = { ...CORE_WORLD_NAMES };
let activePolityIndex = [];

export const WORLD_NAMES = activeLexicon;

export function setPolityLexicon(dict) {
  if (!dict || typeof dict !== 'object') return;
  activeLexicon = { ...CORE_WORLD_NAMES, ...dict };
}

export function getPolityLexicon() {
  return activeLexicon;
}

export function setPolitySearchIndex(list) {
  if (Array.isArray(list)) activePolityIndex = list;
}

export function getPolitySearchIndex() {
  return activePolityIndex;
}

export const MODERN_COUNTRY_LABELS = Object.freeze([
  { code: '156', name: '中国', coord: [104.2, 35.8] },
  { code: '356', name: '印度', coord: [78.9, 21.1] },
  { code: '392', name: '日本', coord: [138.2, 36.2] },
  { code: '643', name: '俄罗斯', coord: [95.0, 61.5] },
  { code: '364', name: '伊朗', coord: [53.7, 32.4] },
  { code: '792', name: '土耳其', coord: [35.2, 39.0] },
  { code: '818', name: '埃及', coord: [30.8, 26.8] },
  { code: '682', name: '沙特', coord: [45.1, 23.9] },
  { code: '250', name: '法国', coord: [2.2, 46.2] },
  { code: '276', name: '德国', coord: [10.4, 51.1] },
  { code: '826', name: '英国', coord: [-2.5, 54.0] },
  { code: '380', name: '意大利', coord: [12.6, 42.5] },
  { code: '724', name: '西班牙', coord: [-3.7, 40.4] },
  { code: '840', name: '美国', coord: [-98.5, 39.8] },
  { code: '124', name: '加拿大', coord: [-106.3, 56.1] },
  { code: '484', name: '墨西哥', coord: [-102.5, 23.6] },
  { code: '076', name: '巴西', coord: [-51.9, -14.2] },
  { code: '032', name: '阿根廷', coord: [-63.6, -34.6] },
  { code: '604', name: '秘鲁', coord: [-75.0, -9.2] },
  { code: '036', name: '澳大利亚', coord: [133.8, -25.3] },
  { code: '360', name: '印尼', coord: [117.0, -2.5] },
  { code: '710', name: '南非', coord: [24.7, -29.0] },
  { code: '566', name: '尼日利亚', coord: [8.7, 9.1] },
  { code: '231', name: '埃塞俄比亚', coord: [39.5, 9.1] },
]);

export function translatePolityName(rawName) {
  if (!rawName) return '未命名文化区';
  const trimmed = String(rawName).trim();
  if (!trimmed || /^unclaimed$/i.test(trimmed)) return '无主荒原与自然生境';
  return activeLexicon[trimmed] || trimmed;
}
