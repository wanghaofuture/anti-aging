/* canvas-cards.js — 决策画布交互卡片渲染器（零情绪化符号 · 纯瑞士几何与紫调） */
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
    return `<polygon points="${pts}" fill="none" stroke="#EAE6F0" stroke-width="1"/>`;
  }).join('');
  const axes = [0, 1, 2, 3].map((i) => {
    const [x, y] = pt(i, 100);
    const [lx, ly] = pt(i, 128);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#D5CFE0" stroke-width="1"/>`
      + `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="11" fill="#666070">${labels[i]}</text>`;
  }).join('');

  return `<svg viewBox="0 0 220 198" width="220" height="198" aria-label="四维雷达对比" style="display:block;margin:0 auto;">
    ${grid}${axes}
    <polygon points="${poly(dimsA)}" fill="rgba(87,6,140,0.14)" stroke="#57068C" stroke-width="1.5"/>
    <polygon points="${poly(dimsB)}" fill="rgba(14,12,18,0.08)" stroke="#0E0C12" stroke-width="1.5" stroke-dasharray="3 2"/>
    <g font-size="10.5" fill="#1C1922">
      <rect x="28" y="182" width="10" height="2" fill="#57068C"/><text x="43" y="186">${esc(labelA.slice(0, 10))}</text>
      <rect x="122" y="182" width="10" height="2" fill="#0E0C12"/><text x="137" y="186">${esc(labelB.slice(0, 10))}</text>
    </g>
  </svg>`;
}

function skuMiniCard(sku, extraTag = '') {
  const cost = Number(sku.monthly_cost) || 0;
  return `<article class="canvas-card">
    <div class="cc-top">
      <div>
        <div class="cc-brand">${esc(sku.brand)}${sku.origin ? ` · ${esc(sku.origin)}` : ''}</div>
        <div class="cc-name">${esc(sku.name)}</div>
      </div>
      <div class="cc-score num">${esc(sku.score ?? '—')}</div>
    </div>
    <div class="cc-meta">${esc(sku.actives || '核心活性详见档案')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;">
      <span class="tag tint">${slotZh(sku.slot)}</span>
      <span class="tag">${gradeShort(sku.ev)}</span>
      ${extraTag}
    </div>
    <div class="cc-foot">
      <span class="num" style="color:var(--muted);">${cost ? `月耗 ¥${cost}` : (sku.unit ? esc(sku.unit) : '详见规格')}</span>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-sm" data-action="open-sku" data-id="${esc(sku.id)}">详情</button>
        <button class="btn btn-sm btn-primary" data-action="add-sku" data-id="${esc(sku.id)}">+ 入柜</button>
      </div>
    </div>
  </article>`;
}

export function renderCard(card) {
  if (!card || !card.type) return '';

  if (card.type === 'note') {
    return `<div class="notice"><strong>${esc(card.title || '分析说明')}</strong>：${esc(card.text || '')}</div>`;
  }

  if (card.type === 'skus') {
    return `<div class="canvas-grid">${(card.items || []).map((s) => skuMiniCard(s)).join('')}</div>`;
  }

  if (card.type === 'routine') {
    return `<div class="canvas-grid">${(card.picks || []).map((p) =>
      skuMiniCard(p.sku, `<span class="tag obsidian">${esc(p.label)}</span>`)
    ).join('')}</div>`;
  }

  if (card.type === 'dupes') {
    const t = card.target;
    const rows = (card.dupes || []).map((d) => `
      <div class="canvas-card">
        <div class="cc-top">
          <div>
            <div class="cc-brand">${esc(d.sku.brand)} · ${esc(d.tier)}</div>
            <div class="cc-name">${esc(d.sku.name)}</div>
          </div>
          <div class="cc-score num" style="color:var(--violet);">${d.sim}%</div>
        </div>
        <div class="cc-meta">${esc(d.sku.actives || '')}</div>
        <div class="hair-bar"><i style="width:${d.sim}%"></i></div>
        <div class="cc-foot">
          <span class="num" style="color:var(--obsidian);font-weight:600;">年省约 ¥${d.annualSave}</span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm" data-action="open-sku" data-id="${esc(d.sku.id)}">详情</button>
            <button class="btn btn-sm btn-primary" data-action="add-sku" data-id="${esc(d.sku.id)}">+ 入柜</button>
          </div>
        </div>
      </div>`).join('');
    return `<div style="display:flex;flex-direction:column;gap:10px;">
      <div class="notice">基准单品：<strong>${esc(t.brand)} · ${esc(t.name)}</strong>（月耗参考 ¥${Number(t.monthly_cost) || 0}）</div>
      ${rows ? `<div class="canvas-grid">${rows}</div>` : '<div class="notice">站内暂无月耗更低的同机制替代款。</div>'}
    </div>`;
  }

  if (card.type === 'pk') {
    const { a, b, pair } = card;
    const da = dimsOf(a), db = dimsOf(b);
    const pairWarn = pair && pair.issues && pair.issues.length
      ? `<div class="notice dark">${esc(pair.issues[0].title || '叠涂提示')}：${esc(pair.issues[0].msg || pair.issues[0].advice || '')}</div>`
      : '<div class="notice">两者在常规剂量下无明显强机制冲突，仍建议新成分分时段建立耐受。</div>';
    return `<div style="display:flex;flex-direction:column;gap:10px;">
      <div class="pk-wrap">
        <div>${radarSvg(da, db, a.brand, b.brand)}</div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <table class="h-table">
            <thead><tr><th>维度</th><th class="r">${esc(a.brand)}</th><th class="r">${esc(b.brand)}</th></tr></thead>
            <tbody>
              <tr><td>综合评分</td><td class="r num"><strong>${esc(a.score ?? '—')}</strong></td><td class="r num"><strong>${esc(b.score ?? '—')}</strong></td></tr>
              <tr><td>月耗参考</td><td class="r num">¥${Number(a.monthly_cost) || 0}</td><td class="r num">¥${Number(b.monthly_cost) || 0}</td></tr>
              <tr><td>建议时段</td><td class="r">${slotZh(a.slot)}</td><td class="r">${slotZh(b.slot)}</td></tr>
              <tr><td>证据等级</td><td class="r">${gradeShort(a.ev)}</td><td class="r">${gradeShort(b.ev)}</td></tr>
            </tbody>
          </table>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;">
            <button class="btn btn-sm" data-action="open-sku" data-id="${esc(a.id)}">查看 A</button>
            <button class="btn btn-sm" data-action="open-sku" data-id="${esc(b.id)}">查看 B</button>
            <button class="btn btn-sm btn-primary" data-action="add-sku" data-id="${esc(a.id)}">+ A 入柜</button>
            <button class="btn btn-sm btn-primary" data-action="add-sku" data-id="${esc(b.id)}">+ B 入柜</button>
          </div>
        </div>
      </div>
      ${pairWarn}
    </div>`;
  }

  if (card.type === 'audit') {
    const issues = card.audit?.issues || [];
    return `<div class="atelier-frame atelier-corner-b" style="padding:18px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:12px;border-bottom:1px solid var(--hairline);padding-bottom:10px;">
        <div>
          <div class="cc-brand">护肤柜实时校验</div>
          <div style="font-size:15px;font-weight:600;color:var(--obsidian);margin-top:2px;">共 ${card.shelfCount} 款单品 · 月耗约 ¥${card.monthlyCost}</div>
        </div>
        <div class="num" style="font-size:26px;font-weight:300;color:var(--violet);">风险 ${card.audit?.score ?? 0}</div>
      </div>
      ${issues.length ? `<div style="display:flex;flex-direction:column;gap:8px;">
        ${issues.slice(0, 5).map((it) => `<div style="padding:10px 12px;border:1px solid var(--hairline-2);background:var(--canvas);font-size:12.5px;">
          <span class="tag ${it.level === 'high' ? 'obsidian' : 'tint'}" style="margin-right:6px;">${it.level === 'high' ? '高危' : '提示'}</span>
          <strong>${esc(it.title || it.rule || '兼容提示')}</strong> — ${esc(it.msg || it.advice || '')}
        </div>`).join('')}
      </div>` : '<div class="notice">当前护肤柜未检测到明显强冲突，可点击下方进入护肤柜微调早晚频次。</div>'}
      <div style="margin-top:12px;display:flex;justify-content:flex-end;">
        <a href="#/cabinet" class="btn btn-sm btn-primary">打开完整护肤柜</a>
      </div>
    </div>`;
  }

  if (card.type === 'refs') {
    return `<div class="canvas-grid">
      ${(card.items || []).map((r) => `<div class="canvas-card">
        <div class="cc-brand">${esc(r.tier || 'PMID')} · ${esc(r.year || '')}</div>
        <div style="font-size:13.5px;font-weight:600;color:var(--obsidian);line-height:1.45;">${esc(r.title || r.cn || '')}</div>
        <div class="cc-meta">${esc(r.journal || r.note || '')}</div>
        <div class="cc-foot">
          <span class="num" style="color:var(--subtle);">PMID ${esc(r.pmid || '—')}</span>
          ${r.pmid ? `<a class="btn btn-sm" href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}/" target="_blank" rel="noopener">PubMed</a>` : ''}
        </div>
      </div>`).join('')}
    </div>`;
  }

  return '';
}
