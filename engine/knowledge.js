/* knowledge.js — 领域知识层（26 品牌、137 单品、文献分区、平替与评分） */

let _cat = null;
let _brands = null;
let _refs = null;

export const slugOf = (bf = '') => String(bf).replace(/^brand_/i, '').replace(/\.html$/i, '').toLowerCase();

export const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slotZh = (s) => s === 'am' ? '日间' : (s === 'pm' ? '夜间' : '早晚');

export const gradeShort = (ev = '') => {
  const m = String(ev).match(/^([SABCD][+-]?)/i);
  if (m) return `${m[1].toUpperCase()} 级`;
  if (/meta|综述/i.test(ev)) return 'A 级';
  if (/rct|对照|双盲/i.test(ev)) return 'B 级';
  return '参考';
};

export function getCatalog() {
  if (_cat) return _cat;
  _cat = (Array.isArray(window.FULL_CATALOG) ? window.FULL_CATALOG : []).map((x) => ({
    ...x,
    slug: slugOf(x.brandFile)
  }));
  return _cat;
}

export async function getBrands() {
  if (_brands) return _brands;
  try {
    const r = await fetch('./data/brands.json', { cache: 'no-cache' });
    if (r.ok) {
      const arr = await r.json();
      _brands = arr.map((b) => ({ ...b, slug: slugOf(b.brandFile) })).sort((a, b) => b.avg - a.avg);
      return _brands;
    }
  } catch {}
  const map = new Map();
  getCatalog().forEach((s) => {
    if (!map.has(s.slug)) map.set(s.slug, { brand: s.brand, origin: s.origin, slug: s.slug, skus: [] });
    map.get(s.slug).skus.push(s);
  });
  _brands = Array.from(map.values()).map((b) => {
    const sc = b.skus.map((x) => Number(x.score) || 0);
    return {
      ...b,
      count: b.skus.length,
      avg: Number((sc.reduce((a, c) => a + c, 0) / (sc.length || 1)).toFixed(2)),
      min: Math.min(...sc),
      max: Math.max(...sc)
    };
  }).sort((a, b) => b.avg - a.avg);
  return _brands;
}

export async function getRefs() {
  if (_refs) return _refs;
  let raw = [];
  try {
    const r = await fetch('./data/refs.json', { cache: 'no-cache' });
    if (r.ok) raw = await r.json();
  } catch {}
  if (window.DERefsFilter?.partitionRefs) {
    const p = window.DERefsFilter.partitionRefs(Array.isArray(raw) ? raw : []);
    _refs = { relevant: p.relevant || [], excluded: p.excluded || [], total: raw.length };
  } else {
    _refs = { relevant: raw, excluded: [], total: raw.length };
  }
  return _refs;
}

export function findSku(query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return null;
  const cat = getCatalog();
  return cat.find((p) => String(p.id) === q)
    || cat.find((p) => p.name.toLowerCase().includes(q) || `${p.brand} ${p.name}`.toLowerCase().includes(q))
    || null;
}

export function dimsOf(sku) {
  if (sku?.score_dims) {
    return [
      Math.round((Number(sku.score_dims.ev) || 0) * 10),
      Math.round((Number(sku.score_dims.syn) || 0) * 10),
      Math.round((Number(sku.score_dims.use) || 0) * 10),
      Math.round((Number(sku.score_dims.val) || 0) * 10)
    ];
  }
  const b = Math.min(95, Math.max(55, Math.round((Number(sku?.score) || 7.5) * 10)));
  const v = Math.min(95, Math.max(50, Math.round(98 - (Number(sku?.monthly_cost) || 200) / 25)));
  return [b, b, b, v];
}

export function findDupes(target, limit = 4) {
  if (!target) return [];
  const eng = window.DEInteraction;
  const tCost = Number(target.monthly_cost) || 0;
  const tMechs = eng ? eng.extractMechanisms(target).mechanisms : [];
  const tTags = new Set(target.tags || []);
  const isCream = /霜|乳/.test(target.name || '');

  return getCatalog()
    .filter((c) => c.id !== target.id && (Number(c.monthly_cost) || 0) < tCost * 0.88)
    .map((c) => {
      const cMechs = eng ? eng.extractMechanisms(c).mechanisms : [];
      const shared = tMechs.filter((m) => cMechs.includes(m));
      const union = new Set([...tMechs, ...cMechs]).size || 1;
      const sameCat = isCream === /霜|乳/.test(c.name || '');
      const tagHits = (c.tags || []).filter((t) => tTags.has(t)).length;
      const tagUnion = new Set([...tTags, ...(c.tags || [])]).size || 1;
      let sim = (shared.length / union) * 42 + (tMechs[0] && cMechs.includes(tMechs[0]) ? 20 : 0) + (sameCat ? 22 : 4) + (tagHits / tagUnion) * 10;
      if (!sameCat && !shared.length) sim *= 0.25;
      sim = Math.min(99, Math.max(0, Math.round(sim)));
      const annualSave = Math.max(0, Math.round((tCost - (Number(c.monthly_cost) || 0)) * 12));
      return { sku: c, sim, annualSave, tier: sim >= 64 && sameCat ? '高度平替' : (shared.length ? '同机制替代' : '入门省钱') };
    })
    .filter((r) => r.sim >= 28)
    .sort((a, b) => b.sim - a.sim || b.annualSave - a.annualSave)
    .slice(0, limit);
}

export function matchCatalog(query, limit = 6) {
  const q = String(query || '').toLowerCase();
  const maxPriceMatch = q.match(/(\d{2,4})\s*(?:元|块|rmb|以内|以下|\/月)/i) || q.match(/[¥￥]\s*(\d{2,4})/);
  const budgetCap = maxPriceMatch ? Number(maxPriceMatch[1]) : 9999;
  const wantAm = /早|日间|白天|抗氧化|vc|防晒/i.test(q);
  const wantPm = /晚|夜间|a醇|a醛|视黄|抗老|修护/i.test(q);
  const tokens = q.replace(/[，。！？、,?!]+/g, ' ').split(/\s+/).filter((t) => t.length >= 2);

  return getCatalog()
    .map((p) => {
      if ((Number(p.monthly_cost) || 0) > budgetCap) return { p, s: -1 };
      const hay = `${p.brand} ${p.name} ${p.actives} ${p.use} ${(p.tags || []).join(' ')}`.toLowerCase();
      let s = 0;
      tokens.forEach((t) => { if (hay.includes(t)) s += 3; });
      if (wantAm && (p.slot === 'am' || p.slot === 'both')) s += 2;
      if (wantPm && (p.slot === 'pm' || p.slot === 'both')) s += 2;
      s += (Number(p.score) || 0) * 0.2;
      return { p, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.p);
}
