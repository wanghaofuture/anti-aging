/* data.js — 全站统一数据加载层（带内存缓存） */
import { slugFromBrandFile } from './dom.js';

let cacheCatalog = null;
let cacheBrands = null;
let cachePrices = null;
let cacheRefs = null;

export function getCatalog() {
  if (cacheCatalog) return cacheCatalog;
  const raw = Array.isArray(window.FULL_CATALOG) ? window.FULL_CATALOG : [];
  cacheCatalog = raw.map((item) => ({
    ...item,
    slug: slugFromBrandFile(item.brandFile)
  }));
  return cacheCatalog;
}

export async function loadBrands() {
  if (cacheBrands) return cacheBrands;
  try {
    const res = await fetch('./data/brands.json', { cache: 'no-cache' });
    if (res.ok) {
      const list = await res.json();
      cacheBrands = list.map((b) => ({
        ...b,
        slug: slugFromBrandFile(b.brandFile)
      }));
      return cacheBrands;
    }
  } catch {}
  // Fallback aggregate from catalog.js
  const byBrand = new Map();
  getCatalog().forEach((sku) => {
    const k = sku.slug;
    if (!byBrand.has(k)) {
      byBrand.set(k, {
        brand: sku.brand,
        origin: sku.origin,
        brandFile: sku.brandFile,
        slug: k,
        skus: []
      });
    }
    byBrand.get(k).skus.push(sku);
  });
  cacheBrands = Array.from(byBrand.values()).map((b) => {
    const scores = b.skus.map((s) => Number(s.score) || 0);
    const avg = scores.reduce((a, c) => a + c, 0) / (scores.length || 1);
    return {
      ...b,
      count: b.skus.length,
      avg: Number(avg.toFixed(2)),
      min: Math.min(...scores),
      max: Math.max(...scores)
    };
  }).sort((a, b) => b.avg - a.avg);
  return cacheBrands;
}

export async function loadPrices() {
  if (cachePrices) return cachePrices;
  try {
    const res = await fetch('./data/prices.json', { cache: 'no-cache' });
    if (res.ok) {
      cachePrices = await res.json();
      return cachePrices;
    }
  } catch {}
  return { fx_rates: null, products: [] };
}

export async function loadRefsPartitioned() {
  if (cacheRefs) return cacheRefs;
  let raw = [];
  try {
    const res = await fetch('./data/refs.json', { cache: 'no-cache' });
    if (res.ok) raw = await res.json();
  } catch {}
  if (window.DERefsFilter && typeof window.DERefsFilter.partitionRefs === 'function') {
    const part = window.DERefsFilter.partitionRefs(Array.isArray(raw) ? raw : []);
    cacheRefs = {
      raw,
      relevant: part.relevant || [],
      excluded: part.excluded || [],
      auto: part.auto || []
    };
  } else {
    cacheRefs = { raw, relevant: raw, excluded: [], auto: [] };
  }
  return cacheRefs;
}

export function findSkuById(id) {
  const cat = getCatalog();
  return cat.find((x) => String(x.id) === String(id)) || null;
}

export function findDupesFor(target, limit = 4) {
  if (!target) return [];
  const eng = window.DEInteraction;
  const tCost = Number(target.monthly_cost) || 0;
  const tMechs = eng ? eng.extractMechanisms(target).mechanisms : [];
  const tTags = new Set(target.tags || []);
  const tPrimary = tMechs[0] || '';
  const isCream = /霜|乳/.test(target.name || '');

  const cands = getCatalog()
    .filter((c) => c.id !== target.id && (Number(c.monthly_cost) || 0) < tCost * 0.88)
    .map((c) => {
      const cMechs = eng ? eng.extractMechanisms(c).mechanisms : [];
      const shared = tMechs.filter((m) => cMechs.includes(m));
      const union = new Set([...tMechs, ...cMechs]).size || 1;
      const mechJaccard = shared.length / union;
      const primaryHit = tPrimary && cMechs.includes(tPrimary) ? 1 : 0;
      const sameCat = isCream === /霜|乳/.test(c.name || '');
      const slotMatch = target.slot === c.slot || target.slot === 'both' || c.slot === 'both';
      const cTags = c.tags || [];
      const tagHits = cTags.filter((t) => tTags.has(t)).length;
      const tagUnion = new Set([...tTags, ...cTags]).size || 1;

      let sim = mechJaccard * 42 + primaryHit * 20 + (sameCat ? 22 : 4) + (slotMatch ? 6 : 0) + (tagHits / tagUnion) * 10;
      if (!sameCat && shared.length === 0) sim *= 0.25;
      sim = Math.min(99, Math.max(0, Math.round(sim)));

      let tier = '入门省钱';
      if (sim >= 64 && sameCat && (Number(c.score) || 0) >= (Number(target.score) || 0) - 0.8) tier = '高度平替';
      else if (sim >= 44 && shared.length >= 1 && sameCat) tier = '同机制平替';
      else if (sim >= 38 && shared.length >= 1 && !sameCat) tier = '跨剂型替代';

      const annualSave = Math.max(0, Math.round((tCost - (Number(c.monthly_cost) || 0)) * 12));
      return { sku: c, sim, tier, shared, annualSave };
    })
    .filter((r) => r.sim >= 28)
    .sort((a, b) => b.sim - a.sim || b.annualSave - a.annualSave);

  return cands.slice(0, limit);
}

export function scoreDimsOf(sku) {
  if (sku && sku.score_dims) {
    return [
      Math.round((Number(sku.score_dims.ev) || 0) * 10),
      Math.round((Number(sku.score_dims.syn) || 0) * 10),
      Math.round((Number(sku.score_dims.use) || 0) * 10),
      Math.round((Number(sku.score_dims.val) || 0) * 10)
    ];
  }
  const base = Math.min(95, Math.max(55, Math.round((Number(sku?.score) || 7.5) * 10)));
  const val = Math.min(95, Math.max(50, Math.round(98 - (Number(sku?.monthly_cost) || 200) / 25)));
  return [base, base, base, val];
}
