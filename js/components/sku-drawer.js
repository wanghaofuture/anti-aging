/* sku-drawer.js — 单品循证详情滑出抽屉（4 维评分、同机制平替、入柜与 AI 追问） */
import { openDrawer, closeDrawer } from './drawer.js';
import { Actions } from '../core/store.js';
import { findDupesFor, scoreDimsOf } from '../core/data.js';
import { esc, gradeClass, shortGrade, slotLabel } from '../core/dom.js';
import { navigate } from '../core/router.js';
import { openAiDrawer } from './ai-drawer.js';
import { icon } from './icons.js';

export function openSkuDrawer(sku) {
  if (!sku) return;
  const dims = scoreDimsOf(sku);
  const dimLabels = ['临床循证 45%', '配方协同 25%', '场景依从 15%', '性价比 15%'];
  const dupes = findDupesFor(sku, 3);
  const estBadge = sku.is_estimate ? '<span class="grade-badge grade-d">参考估算</span>' : '<span class="grade-badge grade-c">公开规格</span>';

  const bodyHtml = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
      <span class="grade-badge ${gradeClass(sku.ev)}">${esc(shortGrade(sku.ev))}</span>
      <span class="grade-badge grade-d">${esc(slotLabel(sku.slot))}</span>
      ${estBadge}
      <span style="margin-left:auto;font-size:26px;font-weight:800;color:#57068C;" class="num">${esc(sku.score)}<span style="font-size:12px;color:#6D6D6D;font-weight:600;"> /10</span></span>
    </div>

    <div class="kpi-strip" style="margin-bottom:18px;">
      <div class="kpi-cell" style="padding:12px;">
        <div class="kpi-val" style="font-size:18px;">${esc(sku.unit || '—')}</div>
        <div class="kpi-lbl">统一折算单价</div>
      </div>
      <div class="kpi-cell" style="padding:12px;">
        <div class="kpi-val" style="font-size:18px;">¥${esc(sku.monthly_cost || '—')}</div>
        <div class="kpi-lbl">参考月耗</div>
      </div>
      <div class="kpi-cell" style="padding:12px;">
        <div class="kpi-val" style="font-size:18px;">${esc(sku.months || '—')} 月</div>
        <div class="kpi-lbl">单瓶可用周期</div>
      </div>
    </div>

    <div style="border-top:1px solid #D6D6D6;padding-top:14px;margin-bottom:18px;">
      <div class="eyebrow" style="margin-bottom:8px;">4 维循证拆解</div>
      ${dims.map((val, i) => `
        <div style="display:grid;grid-template-columns:102px 1fr 40px;gap:10px;align-items:center;margin-bottom:8px;font-size:12px;">
          <span style="color:#6D6D6D;font-weight:600;">${dimLabels[i]}</span>
          <div class="score-bar"><i style="width:${Math.min(100, val)}%;"></i></div>
          <span class="num" style="text-align:right;font-weight:700;color:#111114;">${(val / 10).toFixed(1)}</span>
        </div>
      `).join('')}
    </div>

    <div style="border-top:1px solid #D6D6D6;padding-top:14px;margin-bottom:18px;font-size:13px;display:flex;flex-direction:column;gap:8px;">
      <div><strong>核心活性：</strong>${esc(sku.actives || '—')}</div>
      <div><strong>适配诉求：</strong>${esc(sku.use || '—')}</div>
      <div><strong>循证备注：</strong>${esc(sku.ev || '—')}</div>
      <div><strong>参考规格：</strong><span class="num">${esc(sku.retail || '—')}</span></div>
    </div>

    ${dupes.length ? `
      <div style="border-top:1px solid #D6D6D6;padding-top:14px;">
        <div class="eyebrow" style="margin-bottom:10px;">同机制更省钱替代</div>
        ${dupes.map((d) => `
          <div style="padding:10px 0;border-bottom:1px solid #E6E0EC;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12.5px;">
            <div style="min-width:0;">
              <div style="font-weight:700;color:#111114;">${esc(d.sku.brand)} · ${esc(d.sku.name)}</div>
              <div style="color:#6D6D6D;margin-top:2px;">${esc(d.tier)} · 重合度 <span class="num">${d.sim}%</span> · 省 <span class="num" style="color:#57068C;font-weight:700;">¥${d.annualSave}/年</span></div>
            </div>
            <button type="button" class="btn btn-sm" data-pk-dupe="${esc(d.sku.id)}">PK</button>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;

  const footHtml = `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
      <button type="button" class="btn btn-primary" id="sku-add-shelf">${icon('plus', 14)}<span>入护肤柜</span></button>
      <button type="button" class="btn" id="sku-go-pk">${icon('swap', 14)}<span>双品 PK</span></button>
      <button type="button" class="btn btn-dark" id="sku-ask-ai">${icon('spark', 14)}<span>问 AI</span></button>
    </div>
  `;

  openDrawer({
    title: sku.name,
    subtitle: `${sku.brand} · ${sku.series || sku.origin || ''}`,
    obsidian: true,
    bodyHtml,
    footHtml,
    onMount(host) {
      host.querySelector('#sku-add-shelf')?.addEventListener('click', () => {
        Actions.addToShelf(sku);
      });
      host.querySelector('#sku-go-pk')?.addEventListener('click', () => {
        closeDrawer();
        Actions.setPkPair(sku.id, dupes[0]?.sku?.id || (sku.id === 'p1' ? 'p37' : 'p1'));
        navigate(`#/tools?tab=pk&a=${encodeURIComponent(sku.id)}&b=${encodeURIComponent(dupes[0]?.sku?.id || '')}`);
      });
      host.querySelector('#sku-ask-ai')?.addEventListener('click', () => {
        openAiDrawer({
          focusText: `正在查看：${sku.brand} ${sku.name}（${sku.actives}，评分 ${sku.score}，单价 ${sku.unit}）`,
          initialPrompt: `结合我的肤质和护肤柜，帮我客观评估「${sku.brand} ${sku.name}」是否值得买，有没有冲突风险或更值替代？`
        });
      });
      host.querySelectorAll('[data-pk-dupe]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dupeId = btn.getAttribute('data-pk-dupe');
          closeDrawer();
          Actions.setPkPair(sku.id, dupeId);
          navigate(`#/tools?tab=pk&a=${encodeURIComponent(sku.id)}&b=${encodeURIComponent(dupeId)}`);
        });
      });
    }
  });
}
