/* fx.js — 统一实时汇率服务（6小时缓存） */
import { STORAGE_KEYS, FX_BASELINE } from './config.js';
import { safeJsonParse } from './dom.js';
import { Actions } from './store.js';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export async function initFx() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FX_CACHE);
    const cached = raw ? safeJsonParse(raw, null) : null;
    if (cached && cached.rates && cached.ts && (Date.now() - cached.ts) < CACHE_TTL_MS) {
      Actions.setFx(cached.rates);
      return cached.rates;
    }
  } catch {}

  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 4000);
    const res = await fetch('https://open.er-api.com/v6/latest/CNY', { signal: ac.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates && data.rates.USD) {
        // Convert CNY->X to X->CNY multiplier
        const r = data.rates;
        const rates = {
          CNY: 1.0,
          USD: Number((1 / r.USD).toFixed(4)),
          GBP: Number((1 / (r.GBP || 0.1168)).toFixed(4)),
          EUR: Number((1 / (r.EUR || 0.136)).toFixed(4)),
          CHF: Number((1 / (r.CHF || 0.13)).toFixed(4)),
          JPY: Number((1 / (r.JPY || 24.1)).toFixed(5))
        };
        try {
          localStorage.setItem(STORAGE_KEYS.FX_CACHE, JSON.stringify({ ts: Date.now(), rates, date: new Date().toISOString().slice(0, 10) }));
        } catch {}
        Actions.setFx(rates);
        return rates;
      }
    }
  } catch {}

  try {
    const res = await fetch('./data/prices.json');
    if (res.ok) {
      const p = await res.json();
      if (p && p.fx_rates) {
        Actions.setFx(p.fx_rates);
        return p.fx_rates;
      }
    }
  } catch {}

  Actions.setFx(FX_BASELINE);
  return FX_BASELINE;
}
