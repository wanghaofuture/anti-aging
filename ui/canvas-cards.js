/* canvas-cards.js — v5.0 杂志级横向决策条带渲染器（彻底摒弃死板方框） */
import { esc, dimsOf, slotZh, gradeShort } from '../engine/knowledge.js';

function radarSvg(dimsA, dimsB, labelA = 'A', labelB = 'B') {
  const cx = 110, cy = 92, r = 60;
  const labels = ['循证', '协同', '肤感', '性价比'];
  const pt = (idx, val) => {
    const ang = -Math.PI / 2 + (idx * Math.PI) / 2;
    const rr = (Math.max(10, Math.min(100, val)) / 100) * r;
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  };
  const poly = (dims) => dims.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');
  const grid = [0.33, 0.66, 1].map((f) => {
    const pts = [0, 1, 2, 3].map((i) => pt(i, f * 100).map((n) => n.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#E5E0EB" stroke-width="1"/>`;
  }).join('');
  const axes = [0, 1, 2, 3].map((i) => {
    const [x, y] = pt(i, 100);
    const [lx, ly] = pt(i, 128);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#D5CFE0" stroke-width="1"/>`
      + `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="11" fill="#5E5869">${labels[i]}</text>`;
  }).join('');

  return `<svg viewBox="0 0 220 198" width="220" height="198" aria-label="四维雷达对比" style="display:block;margin:0 auto;">
    ${grid}${axes}
    <polygon points="${poly(dimsA)}" fill="rgba(87,6,140,0.14)" stroke="#57068C" stroke-width="1.5"/>
    <polygon points="${poly(dimsB)}" fill="rgba(11,7,17,0.08)" stroke="#0B0711" stroke-width="1.5" stroke-dasharray="3 2"/>
    <g font-size="10.5" fill="#16121C">
      <rect x="28" y="182" width="10" height="2" fill="#57068C"/><text x="43" y="186">${esc(labelA.slice(0, 10))}</text>
      <rect x="122" y="182" width="10" height="2" fill="#0B0711"/><text x="137" y="186">${esc(labelB.slice(0, 10))}</text>
    </g>
  </svg>`;
}

function skuStripRow(sku, scoreLabel, metaRight) {
  return `<div class="ed-row">
    <div class="ed-score num">${esc(scoreLabel)}</div>
    <div>
      <div class="ed-brand">${esc(sku.brand)}${sku.origin ? ` · ${esc(sku.origin)}` : ''}</div>
      <div class="ed-name">${esc(sku.name)}</div>
    </div>
    <div class="ed-act">${esc(sku.actives || '核心活性详见档案')}</div>
    <div class="ed-cost num">${metaRight}</div>
    <div class="ed-actions">
      <button type="button" class="btn btn-sm" data-action="open-sku" data-id="${esc(sku.id)}">档案</button>
      <button type="button" class="btn btn-sm btn-dark" data-action="add-sku" data-id="${esc(sku.id)}">+ 入柜</button>
    </div>
  </div>`;
}

export function renderCard(card) {
  if (!card || !card.type) return '';

  if (card.type === 'note') {
    return `<div class="notice"><strong>${esc(card.title || '解析说明')}</strong> — ${esc(card.text || '')}</div>`;
  }

  if (card.type === 'skus') {
    return `<div class="editorial-list">
      ${(card.items || []).map((s) => skuStripRow(s, s.score ?? '—', Number(s.monthly_cost) ? `月耗 ¥${Number(s.monthly_cost)}` : esc(s.unit || '—'))).join('')}
    </div>`;
  }

  if (card.type === 'routine') {
    return `<div class="editorial-list">
      ${(card.picks || []).map((p) => skuStripRow(p.sku, p.sku.score ?? '—', esc(p.label))).join('')}
    </div>`;
  }

  if (card.type === 'dupes') {
    const t = card.target;
    return `<div style="display:flex;flex-direction:column;gap:14px;">
      <div class="notice">基准参照：<strong>${esc(t.brand)} · ${esc(t.name)}</strong>（月耗参考 ¥${Number(t.monthly_cost) || 0}）</div>
      ${(card.dupes || []).length
        ? `<div class="editorial-list">${card.dupes.map((d) => skuStripRow(d.sku, `${d.sim}%`, `年省约 ¥${d.annualSave}`)).join('')}</div>`
        : '<div class="notice">站内暂无月耗更低的同机制替代款。</div>'}
    </div>`;
  }

  if (card.type === 'pk') {
    const { a, b, pair } = card;
    const da = dimsOf(a), db = dimsOf(b);
    const pairWarn = pair && pair.issues && pair.issues.length
      ? `<div class="notice dark">${esc(pair.issues[0].title || '叠涂提示')} — ${esc(pair.issues[0].msg || pair.issues[0].advice || '')}</div>`
      : '<div class="notice">两者常规剂量下无强机制冲突，新成分建议分时段建立耐受。</div>';
    return `<div style="display:flex;flex-direction:column;gap:14px;">
      <div class="pk-box">
        <div>${radarSvg(da, db, a.brand, b.brand)}</div>
        <div style="display:flex;flex-direction:column;gap:16px;justify-content:center;">
          <table class="h-table">
            <thead><tr><th>对照维度</th><th class="r">${esc(a.brand)}</th><th class="r">${esc(b.brand)}</th></tr></thead>
            <tbody>
              <tr><td>综合评分</td><td class="r num"><strong>${esc(a.score ?? '—')}</strong></td><td class="r num"><strong>${esc(b.score ?? '—')}</strong></td></tr>
              <tr><td>月耗参考</td><td class="r num">¥${Number(a.monthly_cost) || 0}</td><td class="r num">¥${Number(b.monthly_cost) || 0}</td></tr>
              <tr><td>使用时段</td><td class="r">${slotZh(a.slot)}</td><td class="r">${slotZh(b.slot)}</td></tr>
              <tr><td>证据等级</td><td class="r">${gradeShort(a.ev)}</td><td class="r">${gradeShort(b.ev)}</td></tr>
            </tbody>
          </table>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-sm" data-action="open-sku" data-id="${esc(a.id)}">查看 A</button>
            <button type="button" class="btn btn-sm" data-action="open-sku" data-id="${esc(b.id)}">查看 B</button>
            <button type="button" class="btn btn-sm btn-dark" data-action="add-sku" data-id="${esc(a.id)}">+ A 入柜</button>
            <button type="button" class="btn btn-sm btn-dark" data-action="add-sku" data-id="${esc(b.id)}">+ B 入柜</button>
          </div>
        </div>
      </div>
      ${pairWarn}
    </div>`;
  }

  if (card.type === 'audit') {
    const issues = card.audit?.issues || [];
    return `<div style="border-top:1px solid var(--obsidian);padding-top:20px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
        <div style="font-size:15px;font-weight:500;color:var(--obsidian);">护肤柜在用 ${card.shelfCount} 款 · 月耗约 ¥${card.monthlyCost}</div>
        <div class="num" style="font-size:28px;font-weight:300;color:var(--violet);">风险指数 ${card.audit?.score ?? 0}</div>
      </div>
      ${issues.length ? `<div style="display:flex;flex-direction:column;gap:8px;">
        ${issues.slice(0, 5).map((it) => `<div class="notice ${it.level === 'high' ? 'dark' : ''}">
          <span class="tag ${it.level === 'high' ? 'v' : 'd'}" style="margin-right:8px;">${it.level === 'high' ? '高危' : '提示'}</span>
          <strong>${esc(it.title || it.rule || '兼容提示')}</strong> — ${esc(it.msg || it.advice || '')}
        </div>`).join('')}
      </div>` : '<div class="notice">当前护肤柜未检测到明显强冲突，可点击进入处方护肤柜细调早晚频次。</div>'}
      <div style="margin-top:16px;"><a href="#/cabinet" class="btn btn-dark">进入处方护肤柜</a></div>
    </div>`;
  }

  if (card.type === 'refs') {
    return `<div class="editorial-list">
      ${(card.items || []).map((r, i) => `<div class="ed-row" style="grid-template-columns:56px minmax(0,1fr) 120px;">
        <div class="ed-brand num">${esc(r.id || String(i + 1).padStart(2, '0'))}</div>
        <div>
          <div class="ed-name" style="font-size:15px;">${esc(r.title || r.cn || '')}</div>
          <div class="ed-act" style="margin-top:4px;">${esc(r.journal || r.tier || '')}</div>
        </div>
        <div class="ed-actions">${r.pmid ? `<a class="btn btn-sm" href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}/" target="_blank" rel="noopener">PubMed</a>` : ''}</div>
      </div>`).join('')}
    </div>`;
  }

  return '';
}
