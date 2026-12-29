/* chemistry.js — 配方协同、冲突检测与红线审计引擎 */

export function auditItems(items = [], profile = {}, scans = []) {
  const eng = window.DEInteraction;
  if (!eng || !Array.isArray(items) || !items.length) {
    return { score: 0, tier: 'safe', issues: [], synergies: [], am: [], pmWeek: [] };
  }
  const latest = scans.length ? scans[scans.length - 1] : null;
  const prev = scans.length > 1 ? scans[scans.length - 2] : null;
  const ctx = {
    skinType: profile.skinType || 'combo',
    tolerance: profile.tolerance || 'mid',
    redFlags: Array.isArray(profile.redFlags) ? profile.redFlags : [],
    skinTrend: latest ? {
      red: Number(latest.red) || 0,
      deltaRed: prev ? (Number(latest.red) || 0) - (Number(prev.red) || 0) : 0
    } : null
  };
  try {
    const a = eng.auditRoutine(items, ctx) || {};
    const s = eng.buildSchedule(items, ctx) || {};
    return {
      score: Number(a.score || a.riskScore || 0),
      tier: a.tier || a.level || 'safe',
      issues: a.issues || a.conflicts || [],
      synergies: a.synergies || [],
      am: s.am || [],
      pmWeek: s.pmWeek || s.week || []
    };
  } catch {
    return { score: 0, tier: 'safe', issues: [], synergies: [], am: [], pmWeek: [] };
  }
}

export function checkPair(a, b, profile = {}) {
  const eng = window.DEInteraction;
  if (!eng || !a || !b) return null;
  try {
    return eng.analyzePair(a, b, {
      skinType: profile.skinType || 'combo',
      tolerance: profile.tolerance || 'mid',
      redFlags: profile.redFlags || []
    });
  } catch {
    return null;
  }
}

export const getMechanisms = () => window.DEInteraction?.MECHANISMS || [];
