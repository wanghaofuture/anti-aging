/* store.js — 全局响应式状态中心（打通所有功能的严格钩稽关系） */
import { STORAGE_KEYS, FX_BASELINE } from './config.js';
import { safeJsonParse, showToast } from './dom.js';

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? safeJsonParse(raw, fallback) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// 一次性迁移旧版 de_shelf_items
function migrateLegacyShelf() {
  const legacy = readLS(STORAGE_KEYS.SHELF_LEGACY, null);
  const cur = readLS(STORAGE_KEYS.SHELF, []);
  if (Array.isArray(legacy) && legacy.length && !cur.length) {
    writeLS(STORAGE_KEYS.SHELF, legacy);
    try { localStorage.removeItem(STORAGE_KEYS.SHELF_LEGACY); } catch {}
    return legacy;
  }
  return Array.isArray(cur) ? cur : [];
}

function computeAudit(shelfItems, profile, skinHistory) {
  const eng = window.DEInteraction;
  if (!eng || !Array.isArray(shelfItems) || !shelfItems.length) {
    return { score: 0, tier: 'safe', issues: [], synergies: [], gaps: [], paused: [], am: [], pmWeek: [] };
  }
  const latestScan = Array.isArray(skinHistory) && skinHistory.length ? skinHistory[skinHistory.length - 1] : null;
  const prevScan = Array.isArray(skinHistory) && skinHistory.length > 1 ? skinHistory[skinHistory.length - 2] : null;
  const ctx = {
    skinType: profile.skinType || 'combo',
    tolerance: profile.tolerance || 'mid',
    redFlags: Array.isArray(profile.redFlags) ? profile.redFlags : [],
    skinTrend: latestScan ? {
      red: Number(latestScan.red) || 0,
      deltaRed: prevScan ? (Number(latestScan.red) || 0) - (Number(prevScan.red) || 0) : 0
    } : null
  };
  const activeItems = shelfItems.filter((x) => (x.status || 'active') !== 'wishlist');
  try {
    const audit = eng.auditRoutine(activeItems, ctx) || {};
    const sched = eng.buildSchedule(activeItems, ctx) || {};
    return {
      score: Number(audit.score || audit.riskScore || 0),
      tier: audit.tier || audit.level || 'safe',
      issues: audit.issues || audit.conflicts || [],
      synergies: audit.synergies || [],
      gaps: audit.gaps || [],
      paused: sched.paused || [],
      am: sched.am || [],
      pmWeek: sched.pmWeek || sched.week || []
    };
  } catch {
    return { score: 0, tier: 'safe', issues: [], synergies: [], gaps: [], paused: [], am: [], pmWeek: [] };
  }
}

function computeMonthlyCost(shelfItems) {
  return shelfItems
    .filter((x) => (x.status || 'active') !== 'wishlist')
    .reduce((sum, x) => sum + (Number(x.monthly_cost) || 0), 0);
}

const initShelf = migrateLegacyShelf();
const initProfile = readLS(STORAGE_KEYS.PROFILE, { skinType: 'combo', tolerance: 'mid', redFlags: [] });
const initSkinHist = readLS(STORAGE_KEYS.SKIN_HIST, []);
const initCycle = readLS(STORAGE_KEYS.CYCLE_LOG, {});
const initFx = readLS(STORAGE_KEYS.FX_CACHE, null);

const state = {
  route: { path: '/', params: {}, query: {} },
  shelf: initShelf,
  profile: initProfile,
  skinHistory: Array.isArray(initSkinHist) ? initSkinHist : [],
  cycleLog: (initCycle && typeof initCycle === 'object') ? initCycle : {},
  pkIds: ['p1', 'p37'], // 默认展示经典高关注对比（Medik8 vs 珀莱雅/或动态匹配）
  audit: computeAudit(initShelf, initProfile, initSkinHist),
  monthlyCost: computeMonthlyCost(initShelf),
  fx: (initFx && initFx.rates) ? initFx.rates : { ...FX_BASELINE },
  currency: 'CNY',
  aiContext: null,
  lastToastUndo: null
};

const listeners = new Set();

function notify() {
  const snap = getState();
  listeners.forEach((fn) => {
    try { fn(snap); } catch (e) { console.error('[Store]', e); }
  });
}

function recomputeAndPersistShelf() {
  writeLS(STORAGE_KEYS.SHELF, state.shelf);
  state.audit = computeAudit(state.shelf, state.profile, state.skinHistory);
  state.monthlyCost = computeMonthlyCost(state.shelf);
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const Actions = {
  setRoute(route) {
    state.route = route;
    notify();
  },

  addToShelf(sku, overrides = {}) {
    if (!sku || !sku.name) return false;
    const id = String(sku.id || `${sku.brand || 'custom'}_${sku.name}`);
    const exists = state.shelf.find((x) => String(x.id || '') === id || (x.name === sku.name && x.brand === sku.brand));
    if (exists) {
      showToast(`已在护肤柜中：${sku.name}`);
      return false;
    }
    const entry = {
      id,
      brand: sku.brand || '自定义',
      name: sku.name,
      actives: sku.actives || '',
      use: sku.use || '',
      slot: sku.slot || 'both',
      monthly_cost: Number(sku.monthly_cost) || 0,
      unit: sku.unit || '',
      retail: sku.retail || '',
      score: sku.score || null,
      ev: sku.ev || '',
      brandFile: sku.brandFile || '',
      status: overrides.status || 'active',
      openedAt: overrides.openedAt || new Date().toISOString().slice(0, 10),
      paoMonths: overrides.paoMonths || guessPaoMonths(sku)
    };
    state.shelf = [entry, ...state.shelf];
    recomputeAndPersistShelf();
    notify();
    showToast(`已加入护肤柜：${entry.name}`);
    return true;
  },

  removeFromShelf(id) {
    const idx = state.shelf.findIndex((x) => String(x.id || x.name) === String(id));
    if (idx === -1) return;
    const removed = state.shelf[idx];
    state.shelf = state.shelf.filter((_, i) => i !== idx);
    recomputeAndPersistShelf();
    notify();
    showToast(`已移出：${removed.name}`, '撤销', () => {
      state.shelf = [removed, ...state.shelf];
      recomputeAndPersistShelf();
      notify();
    });
  },

  toggleShelfStatus(id) {
    state.shelf = state.shelf.map((x) => {
      if (String(x.id || x.name) !== String(id)) return x;
      return { ...x, status: (x.status || 'active') === 'wishlist' ? 'active' : 'wishlist' };
    });
    recomputeAndPersistShelf();
    notify();
  },

  updateShelfSlot(id, slot) {
    state.shelf = state.shelf.map((x) => (String(x.id || x.name) === String(id) ? { ...x, slot } : x));
    recomputeAndPersistShelf();
    notify();
  },

  updateProfile(partial) {
    state.profile = { ...state.profile, ...partial };
    writeLS(STORAGE_KEYS.PROFILE, state.profile);
    state.audit = computeAudit(state.shelf, state.profile, state.skinHistory);
    notify();
  },

  addSkinScan(scan) {
    const next = [...state.skinHistory, scan].slice(-60);
    state.skinHistory = next;
    writeLS(STORAGE_KEYS.SKIN_HIST, next);
    state.audit = computeAudit(state.shelf, state.profile, state.skinHistory);
    notify();
  },

  toggleCycleCheck(weekKey, dayIdx, period) {
    const key = `${weekKey}_${dayIdx}_${period}`;
    const next = { ...state.cycleLog };
    next[key] = !next[key];
    state.cycleLog = next;
    writeLS(STORAGE_KEYS.CYCLE_LOG, next);
    notify();
  },

  setPkPair(idA, idB) {
    state.pkIds = [idA, idB];
    notify();
  },

  setFx(rates) {
    state.fx = { ...FX_BASELINE, ...rates };
    notify();
  },

  setCurrency(cur) {
    state.currency = cur;
    notify();
  },

  setAiContext(ctx) {
    state.aiContext = ctx;
  },

  reloadAllFromStorage() {
    state.shelf = migrateLegacyShelf();
    state.profile = readLS(STORAGE_KEYS.PROFILE, { skinType: 'combo', tolerance: 'mid', redFlags: [] });
    state.skinHistory = readLS(STORAGE_KEYS.SKIN_HIST, []);
    state.cycleLog = readLS(STORAGE_KEYS.CYCLE_LOG, {});
    state.audit = computeAudit(state.shelf, state.profile, state.skinHistory);
    state.monthlyCost = computeMonthlyCost(state.shelf);
    notify();
  }
};

export function guessPaoMonths(sku) {
  const txt = `${sku?.actives || ''} ${sku?.name || ''}`;
  if (/原型\s*VC|左旋|L-AA|C E Ferulic/i.test(txt)) return 3;
  if (/视黄醛|视黄醇|A醇|A醛|Retinal|Retinol/i.test(txt)) return 6;
  return 12;
}
