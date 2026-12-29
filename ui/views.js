/* views.js — v5.0 活体策展索引四大展厅（策展主页 / 品牌档案 / 处方护肤柜 / 光学实验室 / 循证与隐私） */
import { SKIN_MAP, TOL_MAP, FLAG_MAP, getState } from '../engine/kernel.js';
import { getCatalog, getBrands, getRefs, esc, slotZh, gradeShort } from '../engine/knowledge.js';
import { OPTICAL_DISCLAIMER } from '../engine/optics.js';
import { renderCard } from './canvas-cards.js';

const iconClip = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>`;

export async function renderExhibition(ui) {
  const st = getState();
  const brands = await getBrands();
  const cat = getCatalog();
  const q = (ui.atlasQuery || '').trim().toLowerCase();
  const sort = ui.atlasSort || 'avg';
  const filtered = brands
    .filter((b) => !q || `${b.brand} ${b.origin}`.toLowerCase().includes(q))
    .sort((a, b) => sort === 'count' ? (b.count - a.count) : (b.avg - a.avg));

  const aiSection = st.threads.length ? `
    <div id="ai-stream-band" class="ai-stage-wrap">
      <section class="section-band">
        <div class="section-head">
          <div>
            <div class="eyebrow">INTELLIGENCE MONOGRAPH</div>
            <h2 class="section-h2">配方智脑研判记录</h2>
          </div>
          <div style="display:flex;gap:10px;">
            <button type="button" class="btn btn-sm" data-action="open-cmd">继续提问</button>
            <button type="button" class="btn btn-sm" data-action="clear-threads">清空记录</button>
          </div>
        </div>
        ${[...st.threads].reverse().map((t) => `<article class="ai-turn">
          <div class="ai-badge"><i></i><span>${t.isLive ? 'GEMINI 实时循证结论' : '本地知识引擎即时解析'}</span></div>
          <h3 class="ai-q">${esc(t.query)}</h3>
          <div class="ai-verdict">${esc(t.reply)}</div>
          ${(t.cards || []).map((c) => renderCard(c)).join('')}
        </article>`).join('')}
      </section>
    </div>` : '';

  return `
    <!-- ACT I: OBSIDIAN-VIOLET GALLERY OPENING CHAMBER -->
    <section class="hero-chamber">
      <div class="hero-media">
        <img src="./media/hero_obsidian.jpg" alt="极简雕塑玻璃精华" />
      </div>
      <div class="hero-inner">
        <div class="hero-copy">
          <div class="hero-kicker"><i></i><span>KLINIK V · EDITION 05</span></div>
          <h1 class="hero-h1">克制，精密，<br><strong>循证重构抗衰</strong></h1>
          <p class="hero-lead">摒弃营销噪声与冗杂榜单。向首席配方智脑提出任何护肤问题，即刻展开成分排班、同机制平替与四维科学档案。</p>

          <form id="hero-form" class="hero-ask">
            <button type="button" class="hero-ask-clip" data-action="pick-hero-img" title="附带成分表图片" aria-label="附带成分表图片">${iconClip}</button>
            <input id="hero-q" type="text" placeholder="输入问题、单品对比，或按 / 唤起智脑…" aria-label="向首席配方智脑提问" />
            <input id="hero-file" type="file" accept="image/*" hidden />
            <button type="submit" class="hero-ask-go" ${ui.isBusy ? 'disabled' : ''}>${ui.isBusy ? '研判中' : '研判 →'}</button>
          </form>

          <div class="hero-prompts">
            <button type="button" class="hero-prompt" data-action="run-intent" data-q="请帮我体检当前护肤柜的成分冲突与红线风险"><span>01</span> 冲突体检</button>
            <button type="button" class="hero-prompt" data-action="run-intent" data-q="黑绷带有哪些同机制平替，能省多少钱"><span>02</span> 黑绷带平替</button>
            <button type="button" class="hero-prompt" data-action="run-intent" data-q="Crystal Retinal 对比 适乐肤"><span>03</span> 雷达对比</button>
            <button type="button" class="hero-prompt" data-action="run-intent" data-q="帮我根据当前肤质配一套早晚抗老核心方案"><span>04</span> 早晚方案</button>
          </div>

          <div class="hero-metrics num">
            <div><div class="hm-val">${brands.length}</div><div class="hm-lbl">品牌档案</div></div>
            <div><div class="hm-val">${cat.length}</div><div class="hm-lbl">循证单品</div></div>
            <div><div class="hm-val">${st.shelf.length}</div><div class="hm-lbl">在用处方</div></div>
            <div><div class="hm-val">38</div><div class="hm-lbl">核验文献</div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ACT II: LIVE AI INTELLIGENCE MONOGRAPH (appears right below hero) -->
    ${aiSection}

    <!-- ACT III: LIVING BRAND INDEX (Swiss Exhibition Directory) -->
    <section id="index-band" class="section-band">
      <div class="section-head">
        <div>
          <div class="eyebrow">01 · THE LIVING INDEX</div>
          <h2 class="section-h2">全球品牌循证档案</h2>
        </div>
        <p class="section-desc">按统一 45/25/15/15 四维加权体系编目。点击任意一行即刻展开该品牌的完整单品专著抽屉。</p>
      </div>

      <div class="index-toolbar">
        <input id="atlas-q" class="search-hair" type="search" value="${esc(ui.atlasQuery || '')}" placeholder="检索品牌名称或国家…" />
        <div class="sort-tabs">
          <button type="button" class="sort-tab ${sort === 'avg' ? 'active' : ''}" data-action="atlas-sort" data-val="avg">按综合均分</button>
          <button type="button" class="sort-tab ${sort === 'count' ? 'active' : ''}" data-action="atlas-sort" data-val="count">按收录单品</button>
        </div>
      </div>

      <div class="brand-index">
        ${filtered.map((b, i) => `
          <div class="bi-row" role="button" tabindex="0" data-action="open-brand" data-slug="${esc(b.slug)}">
            <div class="bi-num num">${String(i + 1).padStart(2, '0')}</div>
            <div class="bi-name">${esc(b.brand)}</div>
            <div class="bi-origin">${esc(b.origin || 'GLOBAL')}</div>
            <div class="bi-bar">
              <div class="hair-bar"><i style="width:${Math.min(100, Math.round((Number(b.avg) || 0) * 10))}%"></i></div>
              <div class="bi-score num">${Number(b.avg).toFixed(1)}</div>
            </div>
            <div class="bi-cnt num">${b.count} 款</div>
            <div class="bi-arr">→</div>
          </div>`).join('')}
      </div>
    </section>

    <!-- ACT IV: ARCHITECTURAL VISUAL BREAK TO OPTICAL LAB -->
    <section class="visual-break">
      <img src="./media/lab_prisms.jpg" alt="光学棱镜折射实验" />
      <div class="visual-break-cap">
        <div class="visual-break-inner">
          <div class="eyebrow" style="color:var(--lilac);">03 · LOCAL OPTICAL LAB</div>
          <h3>光学级本地皮肤趋势采样，原图永不离开设备</h3>
          <a href="#/optical" class="btn btn-violet">进入光学实验室 →</a>
        </div>
      </div>
    </section>
  `;
}

export function renderCabinet() {
  const st = getState();
  const p = st.profile || { skinType: 'combo', tolerance: 'mid', redFlags: [] };
  const days = ['一', '二', '三', '四', '五', '六', '日'];
  const amList = st.shelf.filter((x) => x.slot === 'am' || x.slot === 'both');
  const pmList = st.shelf.filter((x) => x.slot === 'pm' || x.slot === 'both');
  const issues = st.audit?.issues || [];

  return `
    <section class="page-hero">
      <div class="page-hero-inner">
        <div>
          <div class="eyebrow" style="color:var(--lilac);">02 · PRESCRIPTION CABINET</div>
          <h1>我的处方护肤柜</h1>
          <p>实时联动冲突排班引擎、开封 PAO 倒计时与 7 日早晚打卡记录。</p>
        </div>
        <button type="button" class="btn btn-violet" data-action="run-intent" data-q="请帮我体检当前护肤柜的成分冲突与红线风险">AI 全柜体检</button>
      </div>
    </section>

    <div class="kpi-strip num" style="max-width:var(--max-w);margin:0 auto;">
      <div class="kpi-cell"><div class="kpi-n">${st.shelf.length}</div><div class="kpi-t">在用处方</div></div>
      <div class="kpi-cell"><div class="kpi-n">¥${st.monthlyCost}</div><div class="kpi-t">月耗估算</div></div>
      <div class="kpi-cell"><div class="kpi-n ${issues.length ? 'violet' : ''}">${issues.length}</div><div class="kpi-t">冲突与红线</div></div>
      <div class="kpi-cell"><div class="kpi-n">${st.audit?.score ?? 0}</div><div class="kpi-t">综合风险分</div></div>
    </div>

    <section class="section-band" style="padding-top:44px;">
      <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;padding-bottom:28px;border-bottom:1px solid var(--line);margin-bottom:32px;">
        <label style="font-size:12px;color:var(--muted);">肤质
          <select id="prof-skin" class="ctrl-sel" style="margin-left:8px;">
            ${Object.entries(SKIN_MAP).map(([k, v]) => `<option value="${k}" ${p.skinType === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label style="font-size:12px;color:var(--muted);">耐受度
          <select id="prof-tol" class="ctrl-sel" style="margin-left:8px;">
            ${Object.entries(TOL_MAP).map(([k, v]) => `<option value="${k}" ${p.tolerance === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${Object.entries(FLAG_MAP).map(([k, v]) => {
            const on = (p.redFlags || []).includes(k);
            return `<button type="button" class="pill ${on ? 'active' : ''}" data-action="toggle-flag" data-flag="${k}">${v}</button>`;
          }).join('')}
        </div>
      </div>

      ${issues.length ? `<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:32px;">
        ${issues.map((it) => `<div class="notice ${it.level === 'high' ? 'dark' : ''}">
          <span class="tag ${it.level === 'high' ? 'v' : 'd'}" style="margin-right:8px;">${it.level === 'high' ? '高危红线' : '搭配提示'}</span>
          <strong>${esc(it.title || it.rule || '兼容提示')}</strong> — ${esc(it.msg || it.advice || '')}
        </div>`).join('')}
      </div>` : ''}

      <div style="margin-bottom:44px;">
        <div class="eyebrow">ACTIVE FORMULATIONS (${st.shelf.length})</div>
        ${st.shelf.length ? `<div style="overflow-x:auto;">
          <table class="h-table">
            <thead><tr><th>单品与核心活性</th><th>时段</th><th>开封 / PAO</th><th class="r">月耗</th><th class="r">操作</th></tr></thead>
            <tbody>
              ${st.shelf.map((x) => `<tr>
                <td><div style="font-weight:500;color:var(--obsidian);">${esc(x.brand)} · ${esc(x.name)}</div><div style="font-size:12px;color:var(--muted);">${esc(x.actives || '')}</div></td>
                <td>
                  <select class="ctrl-sel" data-action="set-slot" data-id="${esc(x.id)}" style="height:30px;font-size:12px;">
                    <option value="am" ${x.slot === 'am' ? 'selected' : ''}>日间</option>
                    <option value="pm" ${x.slot === 'pm' ? 'selected' : ''}>夜间</option>
                    <option value="both" ${x.slot === 'both' ? 'selected' : ''}>早晚</option>
                  </select>
                </td>
                <td class="num" style="font-size:12px;color:var(--muted);">${esc(x.openedAt || '—')} · ${x.paoMonths || 12}M</td>
                <td class="r num">${Number(x.monthly_cost) ? `¥${Number(x.monthly_cost)}` : '—'}</td>
                <td class="r"><button type="button" class="btn btn-sm" data-action="del-sku" data-id="${esc(x.id)}">移出</button></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div class="notice">护肤柜目前为空。回到 <a href="#/" style="text-decoration:underline;color:var(--violet);">策展档案</a> 点击任意品牌即可添加单品。</div>'}
      </div>

      <div>
        <div class="eyebrow">7-DAY RITUAL LOG · AM ${amList.length} / PM ${pmList.length}</div>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;overflow-x:auto;">
          ${days.map((d, i) => {
            const amOn = !!st.cycle[`w1_${i}_am`];
            const pmOn = !!st.cycle[`w1_${i}_pm`];
            return `<div style="border-top:1px solid var(--obsidian);padding-top:10px;text-align:center;">
              <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">周${d}</div>
              <button type="button" class="pill ${amOn ? 'active' : ''}" style="width:100%;margin-bottom:4px;" data-action="toggle-cycle" data-wk="w1" data-day="${i}" data-p="am">早</button>
              <button type="button" class="pill ${pmOn ? 'active' : ''}" style="width:100%;" data-action="toggle-cycle" data-wk="w1" data-day="${i}" data-p="pm">晚</button>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

export function renderOptical(opt) {
  const st = getState();
  const latest = opt.scan || (st.scans.length ? st.scans[st.scans.length - 1] : null);
  const rows = latest ? [
    { lbl: '表面泛红', v: latest.red },
    { lbl: '油光反光', v: latest.oil },
    { lbl: '像素纹理', v: latest.tex },
    { lbl: '表面暗沉', v: latest.dull }
  ] : [];

  return `
    <section class="page-hero">
      <div class="page-hero-inner">
        <div>
          <div class="eyebrow" style="color:var(--lilac);">03 · LOCAL OPTICAL LAB</div>
          <h1>光学实验室</h1>
          <p>浏览器本地端 CIE L*a*b* 与 ITA° 四区像素采样，照片全程绝不上传。</p>
        </div>
      </div>
    </section>

    <section class="section-band" style="padding-top:48px;">
      <div class="optical-grid">
        <div>
          <div id="opt-drop" class="drop-zone" role="button" tabindex="0" aria-label="点击或拖入面部照片">
            ${opt.previewUrl
              ? `<img id="opt-preview" src="${opt.previewUrl}" alt="四区采样预览" />`
              : `<div style="padding:28px;">
                  <div style="font-size:11px;letter-spacing:0.2em;color:var(--lilac);margin-bottom:10px;">OFFLINE CALIBRATION</div>
                  <div style="font-size:18px;font-weight:300;">点击或拖入正面自然光照片</div>
                  <div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:8px;">支持 JPG / PNG / WebP · 离线像素分析</div>
                </div>`}
          </div>
          <input id="opt-file" type="file" accept="image/*" hidden />
          <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap;">
            <button type="button" class="btn btn-dark" data-action="pick-opt-img">${opt.previewUrl ? '更换照片' : '选择照片'}</button>
            ${latest ? `<button type="button" class="btn btn-violet" data-action="ask-optical">送入 AI 综合解读</button>` : ''}
          </div>
          ${opt.error ? `<div class="notice dark" style="margin-top:14px;">${esc(opt.error)}</div>` : ''}
        </div>

        <div style="border-top:1px solid var(--obsidian);padding-top:20px;">
          <div class="eyebrow">OPTICAL READOUT</div>
          ${latest ? `
            <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--line);padding-bottom:16px;margin-bottom:6px;">
              <div>
                <div style="font-size:24px;font-weight:300;color:var(--obsidian);">${esc(latest.itaLabel || '趋势记录')}</div>
                <div style="font-size:12px;color:var(--muted);">采样日期 ${esc(latest.dt || '')}</div>
              </div>
              <div class="num" style="font-size:32px;font-weight:300;color:var(--violet);">ITA° ${latest.ita}</div>
            </div>
            ${rows.map((r) => `<div class="opt-row">
              <span style="color:var(--muted);">${r.lbl}</span>
              <div class="hair-bar"><i style="width:${r.v}%"></i></div>
              <span class="num r" style="font-weight:600;color:var(--obsidian);">${r.v}</span>
            </div>`).join('')}
          ` : `<div style="padding:36px 0;color:var(--muted);font-size:14px;">上传正面自然光照片后，系统将在额头、T 区与双颊绘制紫色取样框，生成表面光学趋势指数并自动同步给首席配方智脑。</div>`}
          <div class="notice" style="margin-top:20px;">${OPTICAL_DISCLAIMER}</div>
        </div>
      </div>
    </section>
  `;
}

export async function renderEvidence() {
  const refs = await getRefs();
  return `
    <section class="page-hero">
      <div class="page-hero-inner">
        <div>
          <div class="eyebrow" style="color:var(--lilac);">04 · EVIDENCE & PRIVACY</div>
          <h1>循证文献与隐私</h1>
          <p>透明化四维加权算法、PubMed 参考文献核验与完全本地化的数据掌控。</p>
        </div>
        <button type="button" class="btn btn-violet" data-action="open-ai-cfg">模型与接口设置</button>
      </div>
    </section>

    <div class="kpi-strip num" style="max-width:var(--max-w);margin:0 auto;">
      <div class="kpi-cell"><div class="kpi-n">${refs.relevant.length}</div><div class="kpi-t">采纳文献</div></div>
      <div class="kpi-cell"><div class="kpi-n">${refs.excluded.length}</div><div class="kpi-t">过滤条目</div></div>
      <div class="kpi-cell"><div class="kpi-n violet">45/25/15/15</div><div class="kpi-t">权重比例</div></div>
      <div class="kpi-cell"><div class="kpi-n">100%</div><div class="kpi-t">本地隐私</div></div>
    </div>

    <section class="section-band" style="padding-top:44px;">
      <div class="notice" style="margin-bottom:24px;">
        <strong>评分公式</strong>：Score = 0.45 × 循证 + 0.25 × 协同 + 0.15 × 肤感 + 0.15 × 性价比。所有档案仅存于本机浏览器 <code>localStorage</code>。
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:36px;">
        <button type="button" class="btn" data-action="export-backup">导出备份 JSON</button>
        <button type="button" class="btn" data-action="import-backup">导入备份 JSON</button>
        <input id="backup-file" type="file" accept=".json,application/json" hidden />
        <button type="button" class="btn" data-action="wipe-all">清空本地记录</button>
      </div>

      <div class="eyebrow">PEER-REVIEWED REFERENCES (${refs.relevant.length})</div>
      <div style="overflow-x:auto;">
        <table class="h-table">
          <thead><tr><th>编号</th><th>文献标题</th><th>期刊 / 分级</th><th class="r">PMID</th></tr></thead>
          <tbody>
            ${refs.relevant.slice(0, 40).map((r, i) => `<tr>
              <td class="num" style="color:var(--violet);font-weight:600;">${esc(r.id || String(i + 1).padStart(2, '0'))}</td>
              <td style="color:var(--obsidian);font-weight:500;">${esc(r.title || r.cn || '—')}</td>
              <td style="font-size:12px;color:var(--muted);">${esc(r.journal || r.tier || '—')}</td>
              <td class="r num">${r.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}/" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--violet);">${esc(r.pmid)}</a>` : '—'}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}
