/* ai.js — 统一 AI 代理客户端、BYOK 兜底与站内 RAG 上下文引擎 */
import { AI_PROXY_URL, STORAGE_KEYS, SKIN_TYPES, TOLERANCE_LEVELS, RED_FLAGS } from './config.js';
import { safeJsonParse } from './dom.js';
import { getState } from './store.js';
import { getCatalog, loadRefsPartitioned } from './data.js';

export function getAiConfig() {
  try {
    const cfg = safeJsonParse(localStorage.getItem(STORAGE_KEYS.AI_CFG) || '{}', {});
    return {
      provider: cfg.provider || 'none',
      model: cfg.model || '',
      baseUrl: cfg.baseUrl || '',
      apiKey: cfg.apiKey || ''
    };
  } catch {
    return { provider: 'none', model: '', baseUrl: '', apiKey: '' };
  }
}

export function saveAiConfig(cfg) {
  try {
    localStorage.setItem(STORAGE_KEYS.AI_CFG, JSON.stringify(cfg));
  } catch {}
}

export function buildUserContextText(extraFocus = '') {
  const st = getState();
  const p = st.profile || {};
  const skinTxt = SKIN_TYPES[p.skinType] || '混合';
  const tolTxt = TOLERANCE_LEVELS[p.tolerance] || '中阶';
  const flagsTxt = (p.redFlags || []).map((f) => RED_FLAGS[f] || f).join('、') || '无';
  const shelfNames = (st.shelf || [])
    .filter((x) => (x.status || 'active') !== 'wishlist')
    .slice(0, 12)
    .map((x) => `${x.brand} ${x.name}（${x.slot || 'both'}）`)
    .join('；') || '暂未入柜';

  const latestScan = st.skinHistory?.length ? st.skinHistory[st.skinHistory.length - 1] : null;
  const scanTxt = latestScan
    ? `最近本地光学趋势（仅像素表面估算，非医疗诊断）：泛红${latestScan.red ?? '—'}/油光${latestScan.oil ?? '—'}/纹理${latestScan.tex ?? '—'}/暗沉${latestScan.dull ?? '—'}`
    : '暂无本地测肤记录';

  const conflictCnt = st.audit?.issues?.length || 0;
  return [
    `【用户肤质档案】肤质：${skinTxt}｜耐受：${tolTxt}｜特殊红线：${flagsTxt}`,
    `【当前在用护肤柜】共 ${st.shelf.length} 款，月耗约 ¥${st.monthlyCost}，当前冲突提示 ${conflictCnt} 条：${shelfNames}`,
    `【肤况记录】${scanTxt}`,
    extraFocus ? `【当前关注焦点】${extraFocus}` : ''
  ].filter(Boolean).join('\n');
}

export async function buildCatalogRag(query) {
  const q = String(query || '').toLowerCase();
  const cat = getCatalog();
  const tokens = q.split(/[\s,，、。/]+/).filter((t) => t.length >= 2);
  const scored = cat.map((item) => {
    const hay = `${item.brand} ${item.name} ${item.actives} ${item.use} ${(item.tags || []).join(' ')}`.toLowerCase();
    let s = 0;
    tokens.forEach((t) => { if (hay.includes(t)) s += 3; });
    if (q && hay.includes(q)) s += 5;
    return { item, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);

  const refsData = await loadRefsPartitioned();
  const refHits = (refsData.relevant || []).filter((r) => {
    const h = `${r.title || ''} ${r.summary || ''} ${r.pathway || ''}`.toLowerCase();
    return tokens.some((t) => h.includes(t));
  }).slice(0, 3);

  const skuTxt = scored.map(({ item }) =>
    `- ${item.brand} · ${item.name}｜成分：${item.actives}｜评分：${item.score}｜单价：${item.unit}｜月耗：¥${item.monthly_cost}`
  ).join('\n');
  const refTxt = refHits.map((r) =>
    `- [${r.id}] ${r.title}${r.pmid ? ` (PMID:${r.pmid})` : ''}${r.summary ? `：${r.summary}` : ''}`
  ).join('\n');

  return [
    skuTxt ? `【站内匹配单品】\n${skuTxt}` : '',
    refTxt ? `【站内匹配文献】\n${refTxt}` : ''
  ].filter(Boolean).join('\n\n');
}

async function callByok({ prompt, context, cfg }) {
  const systemMsg = '你是「循证肌研所」独立抗衰老护肤循证助手。请基于科学文献和用户肤质/护肤柜给出简洁、克制、可执行的中文回答；严禁编造具体浓度、官方售价或 PMID，涉及处方药/孕期/急性炎症务必提醒谨慎或就医。';
  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemMsg }] },
        contents: [{ parts: [{ text: `${context ? context + '\n\n' : ''}${prompt}` }] }]
      })
    });
    if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
    if (!text) throw new Error('Gemini 返回为空');
    return { reply: text, source: `BYOK · ${model}` };
  }
  if (cfg.provider === 'openai') {
    const base = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = cfg.model || 'gpt-4o-mini';
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user', content: `${context ? context + '\n\n' : ''}${prompt}` }
        ]
      })
    });
    if (!res.ok) throw new Error(`OpenAI API HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('接口返回为空');
    return { reply: text, source: `BYOK · ${model}` };
  }
  throw new Error('未启用自定义接口');
}

export async function askGemini({ prompt, context = '', imageBase64 = '', mimeType = '', retries = 1, timeoutMs = 24000 }) {
  const cfg = getAiConfig();
  if (!imageBase64 && cfg.provider !== 'none' && cfg.apiKey) {
    try {
      return await callByok({ prompt, context, cfg });
    } catch (e) {
      console.warn('[AI] BYOK failed, falling back to proxy:', e.message);
    }
  }

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const payload = {
        prompt: String(prompt || '').slice(0, 6000),
        context: String(context || '').slice(0, 14000)
      };
      if (imageBase64) {
        payload.imageBase64 = imageBase64;
        payload.mimeType = mimeType || 'image/jpeg';
      }
      const res = await fetch(AI_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload),
        signal: ac.signal
      });
      clearTimeout(timer);
      if (!res.ok) {
        const retryable = [429, 500, 502, 503, 504].includes(res.status);
        lastErr = new Error(`HTTP ${res.status}`);
        if (retryable && attempt < retries) continue;
        throw lastErr;
      }
      const data = await res.json();
      if (!data || !data.reply) throw new Error('AI 代理返回为空');
      return { reply: data.reply, source: data.model || 'Gemini Proxy', truncated: !!data.truncated };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) continue;
    }
  }
  throw lastErr || new Error('AI 服务暂时不可用');
}

export async function searchPubmedLive(query) {
  const q = encodeURIComponent(`${query} skincare OR dermatology OR photoaging`);
  const sUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=5&sort=pub_date&term=${q}`;
  const res = await fetch(sUrl);
  if (!res.ok) return [];
  const data = await res.json();
  const ids = data?.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const sumRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`);
  if (!sumRes.ok) return [];
  const sum = await sumRes.json();
  return ids.map((id) => {
    const it = sum?.result?.[id];
    if (!it) return null;
    return { pmid: id, title: it.title, journal: it.fulljournalname || it.source, pubdate: it.pubdate, url: `https://pubmed.ncbi.nlm.nih.gov/${id}/` };
  }).filter(Boolean);
}

export function loadAiHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AI_HIST);
    const list = raw ? safeJsonParse(raw, []) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveAiHistory(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.AI_HIST, JSON.stringify((list || []).slice(-30)));
  } catch {}
}
