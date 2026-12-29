/* intelligence.js — 真正的 AI 原生编排器（意图路由 + 决策画布卡片 + 实时 LLM RAG） */
import { PROXY_URL, SKIN_MAP, TOL_MAP, FLAG_MAP, getState } from './kernel.js';
import { getCatalog, getRefs, findSku, findDupes, matchCatalog } from './knowledge.js';
import { checkPair } from './chemistry.js';

function buildContext(query) {
  const st = getState();
  const p = st.profile || {};
  const shelf = st.shelf.slice(0, 10).map((x) => `${x.brand} ${x.name}(${x.slot})`).join('；') || '空';
  const scan = st.scans.length ? st.scans[st.scans.length - 1] : null;
  const matched = matchCatalog(query, 6).map((x) => `- ${x.brand} ${x.name}｜${x.actives}｜${x.score}分｜${x.unit}｜月耗¥${x.monthly_cost}`).join('\n');

  return [
    `【用户档案】肤质:${SKIN_MAP[p.skinType] || '混合'} 耐受:${TOL_MAP[p.tolerance] || '中阶'} 红线:${(p.redFlags || []).map((f) => FLAG_MAP[f] || f).join('、') || '无'}`,
    `【护肤柜(${st.shelf.length}款/¥${st.monthlyCost}月/冲突${st.audit.issues.length}条)】${shelf}`,
    scan ? `【最近光学趋势(非医疗诊断)】泛红${scan.red}/油光${scan.oil}/纹理${scan.tex}/暗沉${scan.dull}/ITA°${scan.ita}` : '',
    matched ? `【站内关联单品】\n${matched}` : ''
  ].filter(Boolean).join('\n');
}

async function callLLM({ prompt, context, imageBase64 = '', mimeType = '' }) {
  const cfg = (await import('./kernel.js')).Kernel.getAiCfg();
  const sys = '你是「循证肌研所」首席抗衰老循证顾问。回答要极度精炼、直给结论、条理清晰（3-5行要点），结合用户肤质和护肤柜数据，严禁编造浓度、官方价或PMID，孕期/处方药/急性期务必提醒安全红线。';

  if (!imageBase64 && cfg.provider === 'gemini' && cfg.apiKey) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model || 'gemini-3.8-flash')}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ parts: [{ text: `${context}\n\n问题：${prompt}` }] }] })
    });
    if (r.ok) {
      const d = await r.json();
      const txt = (d?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought && p.text).map((p) => p.text).join('');
      if (txt) return txt;
    }
  }

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 16000);
  try {
    const payload = { prompt: String(prompt).slice(0, 6000), context: String(context).slice(0, 12000) };
    if (imageBase64) { payload.imageBase64 = imageBase64; payload.mimeType = mimeType || 'image/jpeg'; }
    const res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      signal: ac.signal
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.reply) throw new Error('返回为空');
    return data.reply;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function runIntentCanvas(query, image = null) {
  const q = String(query || '').trim();
  const st = getState();
  const cat = getCatalog();
  const cards = [];

  // 1) Local Deterministic Intent Classification -> Immediate Structured Canvas Cards
  if (image) {
    // Vision INCI mode
    cards.push({ type: 'note', title: '成分表视觉解析', text: '已随问题附带图片发送至加密多模态模型，识别核心活性、刺激风险与护肤柜兼容性。' });
  } else if (/冲突|体检|兼容|能一起|叠涂|护肤柜/.test(q)) {
    cards.push({ type: 'audit', audit: st.audit, shelfCount: st.shelf.length, monthlyCost: st.monthlyCost });
  } else if (/平替|省钱|替代/.test(q)) {
    const hit = cat.find((p) => q.includes(p.name.split(' ')[0]) || (p.name.includes('黑绷带') && q.includes('黑绷带')) || (p.name.includes('C E Ferulic') && /cef|修丽可/i.test(q)))
      || [...cat].sort((a, b) => (Number(b.monthly_cost) || 0) - (Number(a.monthly_cost) || 0))[0];
    cards.push({ type: 'dupes', target: hit, dupes: findDupes(hit, 4) });
  } else if (/对比|pk|还是|vs/i.test(q)) {
    const parts = q.split(/vs|对比|还是|和/i).map((x) => x.trim()).filter(Boolean);
    const a = findSku(parts[0]) || findSku('Crystal Retinal') || cat[0];
    const b = findSku(parts[1]) || findSku('适乐肤') || cat.find((x) => x.id !== a.id) || cat[1];
    cards.push({ type: 'pk', a, b, pair: checkPair(a, b, st.profile) });
  } else if (/方案|早晚|搭配|推荐|怎么配/.test(q)) {
    const flags = st.profile.redFlags || [];
    const ok = cat.filter((x) => !(flags.includes('preg') && /视黄|A醇|A醛|Retin/i.test(x.actives)))
      .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    const picks = [
      { label: '日间抗氧化 / 提亮', sku: ok.find((x) => x.slot === 'am' && !/防晒|SPF/i.test(x.name)) || ok[0] },
      { label: '日间广谱防晒', sku: ok.find((x) => /防晒|SPF/i.test(`${x.name} ${(x.tags || []).join(' ')}`)) },
      { label: '夜间核心抗老 / 修护', sku: ok.find((x) => x.slot === 'pm') || ok[1] }
    ].filter((r) => r.sku);
    cards.push({ type: 'routine', picks });
  } else if (/文献|研究|pubmed|论文/i.test(q)) {
    const refs = await getRefs();
    cards.push({ type: 'refs', items: (refs.relevant || []).filter((r) => r.pmid).slice(0, 4) });
  } else {
    const hits = matchCatalog(q, 4);
    if (hits.length) cards.push({ type: 'skus', items: hits });
  }

  // 2) Live Gemini Verdict (graceful fallback if offline)
  const localSummary = buildLocalFallback(q, cards, st);
  let reply = localSummary;
  let isLive = false;
  try {
    reply = await callLLM({
      prompt: q || '请解析这张护肤品成分表并评估刺激风险与早晚搭配建议',
      context: buildContext(q),
      imageBase64: image?.b64 || '',
      mimeType: image?.mime || ''
    });
    isLive = true;
  } catch {
    reply = localSummary;
  }

  return {
    id: Date.now().toString(36),
    query: q || '成分表图片解析',
    reply,
    isLive,
    cards
  };
}

function buildLocalFallback(q, cards, st) {
  if (cards[0]?.type === 'audit') {
    const n = st.audit.issues.length;
    return n ? `已基于你的护肤柜（${st.shelf.length} 款）与肤质档案完成即时校验，发现 ${n} 条冲突或红线提醒，请按下方卡片调整早晚频次。`
      : `当前护肤柜（${st.shelf.length} 款）未检测到明显机制强冲突，整体风险分 ${st.audit.score}。`;
  }
  if (cards[0]?.type === 'dupes') {
    const d = cards[0].dupes[0];
    return d ? `已匹配「${cards[0].target.name}」的同机制替代方案，首选「${d.sku.brand} · ${d.sku.name}」，机制重合度 ${d.sim}%，预估每年可省 ¥${d.annualSave}。` : '暂未找到更低月耗的同机制替代品。';
  }
  if (cards[0]?.type === 'pk') {
    const { a, b } = cards[0];
    const diff = Math.round(((Number(a.monthly_cost) || 0) - (Number(b.monthly_cost) || 0)) * 12);
    return `已完成「${a.brand}」与「${b.brand}」的 4 维雷达与叠涂兼容对比：${diff > 0 ? `B 每年约省 ¥${diff}` : (diff < 0 ? `A 每年约省 ¥${Math.abs(diff)}` : '两者月耗持平')}。`;
  }
  if (cards[0]?.type === 'routine') {
    return `已根据你的肤质（${SKIN_MAP[st.profile.skinType] || '混合'}）与安全红线生成早晚核心闭环方案，点击卡片即可一键入柜。`;
  }
  if (cards[0]?.type === 'skus') {
    return `在站内 137 款单品中为你匹配到 ${cards[0].items.length} 款高相关性单品（按评分与预算筛选）。当前为离线知识引擎结果，联网后将同步生成 AI 深度分析。`;
  }
  return '当前处于本地知识模式（联网代理暂不可用）。你可以继续浏览品牌图鉴、测算平替、做本地光学测肤或查看冲突检测。';
}
