/* kernel.js — 响应式 AI-OS 状态内核（完全兼容既有本地记录） */
import { auditItems } from './chemistry.js';

export const PROXY_URL = 'https://anti-aging-proxy.netlify.app/.netlify/functions/gemini';

export const KEYS = {
  SHELF:   'de_my_shelf_v1',
  PROFILE: 'de_user_profile_v1',
  SCANS:   'de_skin_history_v1',
  CYCLE:   'de_cycle_log_v1',
  THREADS: 'da_v4_threads_v1',
  AI_CFG:  'de_ai_live_cfg'
};

export const SKIN_MAP = { norm: '中性', dry: '偏干', oily: '偏油', combo: '混合', sens: '敏感/屏障薄' };
export const TOL_MAP  = { beginner: '新手', mid: '中阶', high: '高阶' };
export const FLAG_MAP = { preg: '孕期/哺乳期', drug: '处方药期', acute: '急性泛红期', proc: '医美 14 天内' };

const read = (k, fb) => {
  try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
};

export function toast(msg) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

const initShelf   = Array.isArray(read(KEYS.SHELF, [])) ? read(KEYS.SHELF, []) : [];
const initProfile = read(KEYS.PROFILE, { skinType: 'combo', tolerance: 'mid', redFlags: [] });
const initScans   = Array.isArray(read(KEYS.SCANS, [])) ? read(KEYS.SCANS, []) : [];
const initCycle   = read(KEYS.CYCLE, {}) || {};
const initThreads = Array.isArray(read(KEYS.THREADS, [])) ? read(KEYS.THREADS, []) : [];

const state = {
  route: { space: 'hub', param: '' },
  shelf: initShelf,
  profile: initProfile,
  scans: initScans,
  cycle: initCycle,
  threads: initThreads,
  audit: auditItems(initShelf, initProfile, initScans),
  monthlyCost: initShelf.reduce((s, x) => s + (Number(x.monthly_cost) || 0), 0)
};

const subs = new Set();
const emit = () => subs.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });

const syncDerived = () => {
  state.audit = auditItems(state.shelf, state.profile, state.scans);
  state.monthlyCost = state.shelf.reduce((s, x) => s + (Number(x.monthly_cost) || 0), 0);
};

export const getState = () => state;
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };

export const Kernel = {
  setRoute(space, param = '') {
    state.route = { space, param };
    emit();
  },

  addSku(sku) {
    if (!sku || !sku.name) return false;
    const id = String(sku.id || `${sku.brand}_${sku.name}`);
    if (state.shelf.some((x) => String(x.id) === id || (x.name === sku.name && x.brand === sku.brand))) {
      toast(`已在护肤柜：${sku.name}`);
      return false;
    }
    const pao = /原型\s*VC|左旋|L-AA/i.test(sku.actives || '') ? 3 : (/视黄|A醇|A醛|Retin/i.test(sku.actives || '') ? 6 : 12);
    state.shelf = [{
      id,
      brand: sku.brand || '单品',
      name: sku.name,
      actives: sku.actives || '',
      slot: sku.slot || 'both',
      monthly_cost: Number(sku.monthly_cost) || 0,
      unit: sku.unit || '',
      score: sku.score || null,
      ev: sku.ev || '',
      paoMonths: pao,
      openedAt: new Date().toISOString().slice(0, 10)
    }, ...state.shelf];
    write(KEYS.SHELF, state.shelf);
    syncDerived();
    emit();
    toast(`已加入护肤柜：${sku.name}`);
    return true;
  },

  removeSku(id) {
    state.shelf = state.shelf.filter((x) => String(x.id) !== String(id));
    write(KEYS.SHELF, state.shelf);
    syncDerived();
    emit();
    toast('已移出护肤柜');
  },

  setSkuSlot(id, slot) {
    state.shelf = state.shelf.map((x) => String(x.id) === String(id) ? { ...x, slot } : x);
    write(KEYS.SHELF, state.shelf);
    syncDerived();
    emit();
  },

  updateProfile(patch) {
    state.profile = { ...state.profile, ...patch };
    write(KEYS.PROFILE, state.profile);
    syncDerived();
    emit();
  },

  pushScan(scan) {
    state.scans = [...state.scans, scan].slice(-60);
    write(KEYS.SCANS, state.scans);
    syncDerived();
    emit();
  },

  toggleCycle(wk, day, period) {
    const k = `${wk}_${day}_${period}`;
    state.cycle = { ...state.cycle, [k]: !state.cycle[k] };
    write(KEYS.CYCLE, state.cycle);
    emit();
  },

  saveTurn(turn) {
    state.threads = [...state.threads, turn].slice(-24);
    write(KEYS.THREADS, state.threads);
    emit();
  },

  clearThreads() {
    state.threads = [];
    write(KEYS.THREADS, []);
    emit();
  },

  getAiCfg() {
    const c = read(KEYS.AI_CFG, {}) || {};
    return { provider: c.provider || 'none', model: c.model || '', baseUrl: c.baseUrl || '', apiKey: c.apiKey || '' };
  },

  setAiCfg(cfg) {
    write(KEYS.AI_CFG, cfg);
  },

  exportBackup() {
    const payload = { exportedAt: new Date().toISOString(), keys: {} };
    Object.values(KEYS).forEach((k) => { const v = localStorage.getItem(k); if (v) payload.keys[k] = v; });
    return JSON.stringify(payload, null, 2);
  },

  importBackup(raw) {
    const obj = JSON.parse(raw);
    const map = obj.keys || obj;
    Object.entries(map).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
    state.shelf = read(KEYS.SHELF, []);
    state.profile = read(KEYS.PROFILE, { skinType: 'combo', tolerance: 'mid', redFlags: [] });
    state.scans = read(KEYS.SCANS, []);
    state.cycle = read(KEYS.CYCLE, {});
    state.threads = read(KEYS.THREADS, []);
    syncDerived();
    emit();
  },

  wipeAll() {
    Object.values(KEYS).forEach((k) => { try { localStorage.removeItem(k); } catch {} });
    state.shelf = [];
    state.profile = { skinType: 'combo', tolerance: 'mid', redFlags: [] };
    state.scans = [];
    state.cycle = {};
    state.threads = [];
    syncDerived();
    emit();
  }
};
