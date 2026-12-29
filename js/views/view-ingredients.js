/* view-ingredients.js — 配方百科、冲突检测、拍成分表 AI 与防晒计算 */
import { getCatalog } from '../core/data.js';
import { getState } from '../core/store.js';
import { esc } from '../core/dom.js';
import { askGemini, buildUserContextText } from '../core/ai.js';
import { icon } from '../components/icons.js';

export function renderIngredients(container, route) {
  let tab = ['wiki', 'conflict', 'inci', 'spf'].includes(route.query?.tab) ? route.query.tab : 'wiki';
  const cat = getCatalog();
  const mechs = (window.DEInteraction?.MECHANISMS) || [];
  let cfA = cat[0]?.id || 'p1';
  let cfB = cat[10]?.id || 'p11';
  let spfOnce = 1.0;
  let spfTimes = 2;
  let inciOut = '';

  const paintWiki = () => `
    <div class="grid-hairline-3">
      ${mechs.map((m) => `
        <div class="card" style="border:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div style="font-size:15px;font-weight:800;color:#111114;">${esc(m.label || m.name || m.id)}</div>
            <span class="grade-badge ${m.irritancy >= 3 ? 'risk-block' : (m.irritancy >= 1.5 ? 'grade-b' : 'grade-c')} num">刺激 ${m.irritancy}</span>
          </div>
          <div style="font-size:12px;color:#6D6D6D;">建议时段：<strong>${m.slotPref === 'am' ? '日间优先' : (m.slotPref === 'pm' ? '夜间优先' : '早晚通用')}</strong> ｜ 孕期：${m.pregLevel === 'block' ? '禁用' : (m.pregLevel === 'caution' ? '谨慎' : '通常安全')}</div>
          <div class="score-bar"><i style="width:${Math.min(100, Math.max(8, (Number(m.irritancy) || 0) * 20))}%;"></i></div>
        </div>
      `).join('')}
    </div>
  `;

  const paintConflict = () => {
    const a = cat.find((x) => String(x.id) === String(cfA)) || cat[0];
    const b = cat.find((x) => String(x.id) === String(cfB)) || cat[1];
    const res = window.DEInteraction ? window.DEInteraction.analyzePair(a, b) : null;
    const st = getState();
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <h3 style="font-size:17px;">双单品即时冲突检测</h3>
          <div class="field">
            <label for="cf-a">单品 A</label>
            <select id="cf-a">${cat.map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(a.id) ? ' selected' : ''}>${esc(p.brand)} · ${esc(p.name)}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label for="cf-b">单品 B</label>
            <select id="cf-b">${cat.map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(b.id) ? ' selected' : ''}>${esc(p.brand)} · ${esc(p.name)}</option>`).join('')}</select>
          </div>
          ${res ? `
            <div class="callout${res.score >= 60 ? ' is-warn' : ''}">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <strong>${res.score >= 85 ? '红线拦截' : (res.score >= 60 ? '高刺激风险' : (res.score >= 35 ? '建议错峰' : '温和可叠涂'))}</strong>
                <span class="num" style="font-weight:800;">风险分 ${res.score}</span>
              </div>
              <div>${esc(res.summary || res.advice || '未检测到明显强冲突。')}</div>
            </div>
          ` : ''}
        </div>

        <div class="card card-muted">
          <h3 style="font-size:17px;">我的护肤柜实时体检</h3>
          <div style="font-size:13px;color:#6D6D6D;">当前在用 <strong>${st.shelf.length}</strong> 款 ｜ 风险总分 <strong class="num" style="color:#57068C;">${st.audit?.score || 0}</strong></div>
          ${(st.audit?.issues || []).length ? st.audit.issues.map((it) => `
            <div class="callout is-warn" style="font-size:12.5px;">${esc(it.msg || it.summary || it.title || JSON.stringify(it))}</div>
          `).join('') : '<div class="callout" style="font-size:12.5px;">当前护肤柜暂无明显强冲突（如有新增红线请在「我的护肤柜」更新档案）。</div>'}
          <a href="#/shelf" class="btn btn-sm">前往护肤柜查看 7 天排班 →</a>
        </div>
      </div>
    `;
  };

  const paintInci = () => `
    <div class="grid-2" style="align-items:start;">
      <div class="card">
        <div class="eyebrow">MULTIMODAL INCI PARSER</div>
        <h3 style="font-size:18px;">拍成分表 AI 解析 <span class="ai-mark">AI</span></h3>
        <p style="font-size:13px;color:#6D6D6D;">上传产品背面全成分表照片，自动识别核心活性、刺激风险点、概念添加及与你当前护肤柜的兼容性。</p>
        <input type="file" id="inci-file" accept="image/*" />
        <div style="font-size:11px;color:#6D6D6D;">图片仅在本次解析时通过加密代理转发，不会保存在站内或仓库中。</div>
      </div>
      <div class="card card-muted" style="min-height:200px;">
        <div class="eyebrow">ANALYSIS OUTPUT</div>
        <div id="inci-out" style="font-size:13px;line-height:1.68;white-space:pre-wrap;">${inciOut ? esc(inciOut) : '请选择一张成分表照片开始解析。'}</div>
      </div>
    </div>
  `;

  const paintSpf = () => {
    const day = spfOnce * spfTimes;
    const month = day * 30;
    const days50 = day > 0 ? Math.round(50 / day) : 0;
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <h3 style="font-size:17px;">防晒用量与空瓶周期计算</h3>
          <div class="form-row">
            <div class="field">
              <label for="spf-once">单次全脸用量（g/ml）</label>
              <input type="number" id="spf-once" step="0.1" min="0.2" max="3" value="${spfOnce}" />
              <span class="field-hint">面部标准约 0.9–1.2g（一元硬币厚度）</span>
            </div>
            <div class="field">
              <label for="spf-times">每日涂抹/补涂次数</label>
              <input type="number" id="spf-times" step="1" min="1" max="6" value="${spfTimes}" />
            </div>
          </div>
        </div>
        <div class="kpi-strip">
          <div class="kpi-cell"><div class="kpi-val num">${day.toFixed(1)} g</div><div class="kpi-lbl">日均消耗量</div></div>
          <div class="kpi-cell"><div class="kpi-val num">${month.toFixed(0)} g</div><div class="kpi-lbl">月均消耗量</div></div>
          <div class="kpi-cell"><div class="kpi-val num">${days50} 天</div><div class="kpi-lbl">50ml 预计用完</div></div>
        </div>
      </div>
    `;
  };

  const paint = () => {
    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">INGREDIENTS & INTERACTIONS</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">配方百科与冲突检测</h1>
          <p style="font-size:13px;color:#D6CBE0;">16 类活性机制、26 条协同/冲突规则、拍成分表 AI 解析与防晒用量计算。</p>
        </div>
      </section>
      <nav class="ws-bar" aria-label="配方百科标签">
        <div class="container ws-bar-inner">
          <button type="button" class="ws-tab${tab === 'wiki' ? ' is-active' : ''}" data-tab="wiki"><span class="ws-num">01</span>成分速查</button>
          <button type="button" class="ws-tab${tab === 'conflict' ? ' is-active' : ''}" data-tab="conflict"><span class="ws-num">02</span>冲突检测</button>
          <button type="button" class="ws-tab${tab === 'inci' ? ' is-active' : ''}" data-tab="inci"><span class="ws-num">03</span>拍成分表 <span class="ai-mark">AI</span></button>
          <button type="button" class="ws-tab${tab === 'spf' ? ' is-active' : ''}" data-tab="spf"><span class="ws-num">04</span>防晒计算</button>
        </div>
      </nav>
      <section class="band"><div class="container">
        ${tab === 'wiki' ? paintWiki() : tab === 'conflict' ? paintConflict() : tab === 'inci' ? paintInci() : paintSpf()}
      </div></section>
    `;

    container.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => { tab = b.getAttribute('data-tab'); paint(); });
    });
    container.querySelector('#cf-a')?.addEventListener('change', (e) => { cfA = e.target.value; paint(); });
    container.querySelector('#cf-b')?.addEventListener('change', (e) => { cfB = e.target.value; paint(); });
    container.querySelector('#spf-once')?.addEventListener('input', (e) => { spfOnce = Number(e.target.value) || 0.9; paint(); });
    container.querySelector('#spf-times')?.addEventListener('input', (e) => { spfTimes = Number(e.target.value) || 1; paint(); });
    container.querySelector('#inci-file')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const out = container.querySelector('#inci-out');
      out.textContent = '正在读取图片并调用 AI 解析成分表…';
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.split(',')[1] || '';
          const res = await askGemini({
            prompt: '请解析这张护肤品成分表：1) 核心功效成分及大致排位 2) 潜在刺激/致敏/酸碱冲突点 3) 疑似概念添加提示 4) 早晚使用建议与是否适合当前护肤柜。',
            context: buildUserContextText('INCI 成分表图片解析'),
            imageBase64: b64,
            mimeType: f.type || 'image/jpeg'
          });
          inciOut = res.reply;
          out.textContent = res.reply;
        } catch (err) {
          out.textContent = `解析失败（${err.message || '网络异常'}），可稍后重试或用右下角 AI 助手。`;
        }
      };
      reader.readAsDataURL(f);
    });
  };

  paint();
}
