/* views.js — 五大克制工作空间（AI 中枢 / 品牌图鉴 / 护肤柜 / 光学测肤 / 循证与隐私） */
import { SKIN_MAP, TOL_MAP, FLAG_MAP, getState } from '../engine/kernel.js';
import { getCatalog, getBrands, getRefs, esc, slotZh, gradeShort } from '../engine/knowledge.js';
import { OPTICAL_DISCLAIMER } from '../engine/optics.js';
import { renderCard } from './canvas-cards.js';

const INTENTS = [
  { idx: '01', txt: '体检我的护肤柜冲突', q: '请帮我体检当前护肤柜的成分冲突与红线风险' },
  { idx: '02', txt: '黑绷带有哪些同机制平替', q: '黑绷带有哪些同机制平替，能省多少钱' },
  { idx: '03', txt: 'Crystal Retinal 对比 适乐肤', q: 'Crystal Retinal 对比 适乐肤' },
  { idx: '04', txt: '帮我配一套早晚抗老方案', q: '帮我根据当前肤质配一套早晚抗老核心方案' }
];

const iconClip = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>`;
const iconArrow = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 5l7 7-7 7"/></svg>`;

function composerHtml(draftImage, isBusy) {
  return `<div class="composer-wrap">
    <div class="composer atelier-frame atelier-corner-b">
      ${draftImage ? `<div class="attach-chip"><span>已附加图片：${esc(draftImage.name)}</span><button type="button" data-action="clear-img" aria-label="移除图片">×</button></div>` : ''}
      <textarea id="ai-input" rows="2" placeholder="输入抗老问题、单品对比、预算条件，或附带成分表图片…" aria-label="向循证 AI 提问"></textarea>
      <div class="composer-bar">
        <div class="composer-tools">
          <button type="button" class="icon-btn" data-action="pick-ai-img">${iconClip}<span>成分表图片</span></button>
          <input id="ai-file" type="file" accept="image/*" hidden />
          <a href="#/optical" class="icon-btn"><span>本地光学测肤</span></a>
        </div>
        <button type="button" id="ai-send" class="send-btn" ${isBusy ? 'disabled' : ''}>
          <span>${isBusy ? '解析中…' : '执行'}</span>${iconArrow}
        </button>
      </div>
    </div>
  </div>`;
}

export function renderHub({ draftImage, isBusy }) {
  const st = getState();
  const cat = getCatalog();
  if (!st.threads.length) {
    return `<section class="hub-empty">
      <div class="hub-eyebrow">DERMA ATELIER · AI-NATIVE</div>
      <h1 class="hub-title">少即是多，<br><strong>以循证重建护肤决策</strong></h1>
      <p class="hub-sub">用自然语言描述需求，即刻生成可交互的决策画布：成分排班、同机制平替、4 维对比雷达与文献佐证。</p>
      ${composerHtml(draftImage, isBusy)}
      <div class="intent-row">
        ${INTENTS.map((it) => `<button type="button" class="intent-btn" data-action="run-intent" data-q="${esc(it.q)}">
          <div class="intent-idx num">${it.idx}</div>
          <div class="intent-txt">${esc(it.txt)}</div>
        </button>`).join('')}
      </div>
      <div class="hub-telemetry num">
        <span><strong>26</strong>品牌档案</span>
        <span><strong>${cat.length}</strong>实测单品</span>
        <span><strong>${st.shelf.length}</strong>护肤柜在用</span>
        <span><strong>${st.audit.issues.length}</strong>当前冲突</span>
      </div>
    </section>`;
  }

  const turns = st.threads.map((t) => `<div style="display:flex;flex-direction:column;gap:14px;">
    <div class="turn-user">${esc(t.query)}</div>
    <div class="turn-ai">
      <div class="ai-head"><span class="pulse-dot"></span><span>${t.isLive ? 'GEMINI 实时循证结论' : '本地知识引擎即时解析'}</span></div>
      <div class="ai-prose">${esc(t.reply)}</div>
      ${(t.cards || []).map((c) => renderCard(c)).join('')}
    </div>
  </div>`).join('');

  return `<section style="padding-bottom:12px;">
    <div style="max-width:860px;margin:0 auto 18px;display:flex;justify-content:space-between;align-items:center;">
      <div class="space-eyebrow" style="margin:0;">决策画布对话</div>
      <button type="button" class="btn btn-sm" data-action="clear-threads">新建画布</button>
    </div>
    <div class="stream">${turns}</div>
    ${composerHtml(draftImage, isBusy)}
  </section>`;
}

export async function renderAtlas(slug, ui) {
  const brands = await getBrands();
  const cat = getCatalog();

  if (slug) {
    const b = brands.find((x) => x.slug === slug);
    if (!b) {
      return `<div class="notice">未找到对应品牌档案。<a href="#/atlas" class="btn btn-sm" style="margin-left:10px;">返回图鉴</a></div>`;
    }
    const items = cat.filter((x) => x.slug === slug).sort((a, c) => (Number(c.score) || 0) - (Number(a.score) || 0));
    const maxScore = items.length ? Math.max(...items.map((x) => Number(x.score) || 0)) : b.max;
    const minScore = items.length ? Math.min(...items.map((x) => Number(x.score) || 0)) : b.min;

    return `<section>
      <div class="space-head">
        <div>
          <div class="space-eyebrow"><a href="#/atlas" style="text-decoration:underline;">品牌图鉴</a> / ${esc(b.origin || 'ARCHIVE')}</div>
          <h1 class="space-title">${esc(b.brand)}</h1>
          <p class="space-sub">点击任意单品行打开侧栏档案，查看四维评分、证据等级与一键入柜。</p>
        </div>
        <button type="button" class="btn btn-primary" data-action="ask-brand" data-brand="${esc(b.brand)}">向 AI 提问该品牌</button>
      </div>

      <div class="kpi-line num">
        <div><div class="kpi-big">${items.length}</div><div class="kpi-lbl">收录单品</div></div>
        <div><div class="kpi-big" style="color:var(--violet);">${Number(b.avg).toFixed(2)}</div><div class="kpi-lbl">品牌均分</div></div>
        <div><div class="kpi-big">${Number(maxScore).toFixed(1)}</div><div class="kpi-lbl">最高单品</div></div>
        <div><div class="kpi-big">${Number(minScore).toFixed(1)}</div><div class="kpi-lbl">最低单品</div></div>
      </div>

      <div style="overflow-x:auto;">
        <table class="h-table">
          <thead>
            <tr>
              <th>单品与核心活性</th>
              <th>时段</th>
              <th>证据</th>
              <th class="r">单价参考</th>
              <th class="r">月耗</th>
              <th class="r">评分</th>
              <th class="r">操作</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((s) => `<tr class="row-click" data-action="open-sku" data-id="${esc(s.id)}">
              <td>
                <div style="font-weight:600;color:var(--obsidian);">${esc(s.name)}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${esc(s.actives || '—')}</div>
              </td>
              <td><span class="tag tint">${slotZh(s.slot)}</span></td>
              <td><span class="tag">${gradeShort(s.ev)}</span></td>
              <td class="r num" style="color:var(--muted);">${esc(s.unit || '—')}</td>
              <td class="r num">${Number(s.monthly_cost) ? `¥${Number(s.monthly_cost)}` : '—'}</td>
              <td class="r num" style="font-weight:600;color:var(--violet);">${esc(s.score ?? '—')}</td>
              <td class="r" onclick="event.stopPropagation()">
                <button type="button" class="btn btn-sm btn-primary" data-action="add-sku" data-id="${esc(s.id)}">+ 入柜</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>`;
  }

  const q = (ui.atlasQuery || '').trim().toLowerCase();
  const sort = ui.atlasSort || 'avg';
  const filtered = brands
    .filter((b) => !q || `${b.brand} ${b.origin}`.toLowerCase().includes(q))
    .sort((a, b) => sort === 'count' ? (b.count - a.count) : (b.avg - a.avg));

  return `<section>
    <div class="space-head">
      <div>
        <div class="space-eyebrow">BRAND ATLAS · ${brands.length} ARCHIVES</div>
        <h1 class="space-title">品牌图鉴</h1>
        <p class="space-sub">横跨 ${brands.length} 个品牌、${cat.length} 款循证单品，统一采用 45/25/15/15 四维加权体系。</p>
      </div>
    </div>

    <div class="filter-strip">
      <input id="atlas-q" class="ctrl-inp" type="search" value="${esc(ui.atlasQuery || '')}" placeholder="检索品牌名或国家…" style="min-width:240px;" />
      <div class="pills">
        <button type="button" class="pill ${sort === 'avg' ? 'active' : ''}" data-action="atlas-sort" data-val="avg">按均分排序</button>
        <button type="button" class="pill ${sort === 'count' ? 'active' : ''}" data-action="atlas-sort" data-val="count">按单品数排序</button>
      </div>
    </div>

    <div class="matrix-3">
      ${filtered.map((b) => `<a href="#/atlas/${encodeURIComponent(b.slug)}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <div>
            <div style="font-size:11px;color:var(--subtle);letter-spacing:0.08em;">${esc(b.origin || 'GLOBAL')}</div>
            <div style="font-size:16px;font-weight:600;color:var(--obsidian);margin-top:3px;">${esc(b.brand)}</div>
          </div>
          <div class="num" style="font-size:24px;font-weight:300;color:var(--violet);line-height:1;">${Number(b.avg).toFixed(1)}</div>
        </div>
        <div class="hair-bar"><i style="width:${Math.min(100, Math.round((Number(b.avg) || 0) * 10))}%"></i></div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);" class="num">
          <span>${b.count} 款单品</span>
          <span>区间 ${Number(b.min).toFixed(1)} – ${Number(b.max).toFixed(1)}</span>
        </div>
      </a>`).join('')}
    </div>
  </section>`;
}

export function renderCabinet() {
  const st = getState();
  const p = st.profile || { skinType: 'combo', tolerance: 'mid', redFlags: [] };
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const amList = st.shelf.filter((x) => x.slot === 'am' || x.slot === 'both');
  const pmList = st.shelf.filter((x) => x.slot === 'pm' || x.slot === 'both');
  const issues = st.audit?.issues || [];

  return `<section>
    <div class="space-head">
      <div>
        <div class="space-eyebrow">CABINET & SCHEDULE</div>
        <h1 class="space-title">我的护肤柜</h1>
        <p class="space-sub">实时联动冲突排班引擎、开封 PAO 提醒与 7 日早晚打卡。</p>
      </div>
      <a href="#/atlas" class="btn">+ 从图鉴添加单品</a>
    </div>

    <div class="kpi-line num">
      <div><div class="kpi-big">${st.shelf.length}</div><div class="kpi-lbl">在用单品</div></div>
      <div><div class="kpi-big">¥${st.monthlyCost}</div><div class="kpi-lbl">月耗估算</div></div>
      <div><div class="kpi-big" style="color:${issues.length ? 'var(--violet)' : 'var(--obsidian)'};">${issues.length}</div><div class="kpi-lbl">冲突与红线</div></div>
      <div><div class="kpi-big">${st.audit?.score ?? 0}</div><div class="kpi-lbl">综合风险分</div></div>
    </div>

    <div class="atelier-frame atelier-corner-b" style="padding:18px;margin-bottom:24px;">
      <div class="cc-brand" style="margin-bottom:10px;">肤质与安全红线</div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">
        <label style="font-size:12px;color:var(--muted);">肤质
          <select id="prof-skin" class="ctrl-sel" style="margin-left:6px;">
            ${Object.entries(SKIN_MAP).map(([k, v]) => `<option value="${k}" ${p.skinType === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label style="font-size:12px;color:var(--muted);">耐受度
          <select id="prof-tol" class="ctrl-sel" style="margin-left:6px;">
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
    </div>

    ${issues.length ? `<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:24px;">
      ${issues.map((it) => `<div class="notice ${it.level === 'high' ? 'dark' : ''}">
        <span class="tag ${it.level === 'high' ? 'violet' : 'tint'}" style="margin-right:8px;">${it.level === 'high' ? '高危红线' : '搭配提示'}</span>
        <strong>${esc(it.title || it.rule || '兼容提示')}</strong> — ${esc(it.msg || it.advice || '')}
      </div>`).join('')}
    </div>` : (st.shelf.length ? '<div class="notice" style="margin-bottom:24px;">当前护肤柜未检测到强冲突。建议晚间活性保持隔日建立耐受。</div>' : '')}

    <div style="margin-bottom:28px;">
      <div class="cc-brand" style="margin-bottom:10px;">在用单品清单（${st.shelf.length}）</div>
      ${st.shelf.length ? `<div style="overflow-x:auto;">
        <table class="h-table">
          <thead><tr><th>单品</th><th>时段</th><th>开封/PAO</th><th class="r">月耗</th><th class="r">移除</th></tr></thead>
          <tbody>
            ${st.shelf.map((x) => `<tr>
              <td><div style="font-weight:600;color:var(--obsidian);">${esc(x.brand)} · ${esc(x.name)}</div><div style="font-size:12px;color:var(--muted);">${esc(x.actives || '')}</div></td>
              <td>
                <select class="ctrl-sel" data-action="set-slot" data-id="${esc(x.id)}" style="min-height:30px;font-size:12px;">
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
      </div>` : '<div class="notice">护肤柜目前为空。前往 <a href="#/atlas" style="text-decoration:underline;color:var(--violet);">品牌图鉴</a> 或在 AI 中枢提问即可一键入柜。</div>'}
    </div>

    <div>
      <div class="cc-brand" style="margin-bottom:10px;">7 日早晚打卡（AM ${amList.length} / PM ${pmList.length}）</div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;overflow-x:auto;">
        ${days.map((d, i) => {
          const amOn = !!st.cycle[`w1_${i}_am`];
          const pmOn = !!st.cycle[`w1_${i}_pm`];
          return `<div style="border:1px solid var(--hairline-2);background:var(--paper);padding:10px 8px;text-align:center;">
            <div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${d}</div>
            <button type="button" class="pill ${amOn ? 'active' : ''}" style="width:100%;margin-bottom:4px;min-height:28px;font-size:11px;" data-action="toggle-cycle" data-wk="w1" data-day="${i}" data-p="am">早</button>
            <button type="button" class="pill ${pmOn ? 'active' : ''}" style="width:100%;min-height:28px;font-size:11px;" data-action="toggle-cycle" data-wk="w1" data-day="${i}" data-p="pm">晚</button>
          </div>`;
        }).join('')}
      </div>
    </div>
  </section>`;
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

  return `<section>
    <div class="space-head">
      <div>
        <div class="space-eyebrow">LOCAL OPTICAL LAB</div>
        <h1 class="space-title">本地光学测肤</h1>
        <p class="space-sub">纯浏览器端 CIE L*a*b* 与 ITA° 四区像素采样，照片永不上传至任何服务器。</p>
      </div>
    </div>

    <div class="optical-grid">
      <div>
        <div id="opt-drop" class="drop-zone" role="button" tabindex="0" aria-label="点击或拖拽上传面部照片">
          ${opt.previewUrl
            ? `<img id="opt-preview" src="${opt.previewUrl}" alt="四区采样预览" />`
            : `<div style="padding:24px;">
                <div style="font-size:11px;letter-spacing:0.16em;color:#AB82C5;margin-bottom:8px;">LOCAL SANDBOX</div>
                <div style="font-size:15px;font-weight:500;">点击或拖入面部照片</div>
                <div style="font-size:12px;color:#8E8699;margin-top:6px;">支持 JPG / PNG / WebP · 全程离线分析</div>
              </div>`}
        </div>
        <input id="opt-file" type="file" accept="image/*" hidden />
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-action="pick-opt-img">${opt.previewUrl ? '更换照片' : '选择照片'}</button>
          ${latest ? `<button type="button" class="btn" data-action="ask-optical">送入 AI 综合解读</button>` : ''}
        </div>
        ${opt.error ? `<div class="notice dark" style="margin-top:12px;">${esc(opt.error)}</div>` : ''}
      </div>

      <div class="atelier-frame atelier-corner-b" style="padding:22px;">
        <div class="cc-brand">光学趋势读数</div>
        ${latest ? `
          <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--hairline);padding:10px 0 14px;margin-bottom:6px;">
            <div>
              <div style="font-size:20px;font-weight:500;color:var(--obsidian);">${esc(latest.itaLabel || '趋势记录')}</div>
              <div style="font-size:12px;color:var(--muted);">采样日期 ${esc(latest.dt || '')}</div>
            </div>
            <div class="num" style="font-size:28px;font-weight:300;color:var(--violet);">ITA° ${latest.ita}</div>
          </div>
          ${rows.map((r) => `<div class="opt-row">
            <span style="color:var(--muted);">${r.lbl}</span>
            <div class="hair-bar"><i style="width:${r.v}%"></i></div>
            <span class="num r" style="font-weight:600;color:var(--obsidian);">${r.v}</span>
          </div>`).join('')}
        ` : `<div style="padding:28px 0;color:var(--muted);font-size:13px;">上传正面自然光照片后，系统会在额头、T 区与双颊绘制紫色取样框，生成表面光学趋势指数并自动同步至 AI 上下文。</div>`}
        <div class="notice" style="margin-top:16px;">${OPTICAL_DISCLAIMER}</div>
      </div>
    </div>

    ${st.scans.length > 1 ? `<div style="margin-top:28px;">
      <div class="cc-brand" style="margin-bottom:10px;">历史趋势记录（最近 ${Math.min(8, st.scans.length)} 次）</div>
      <div style="overflow-x:auto;">
        <table class="h-table num">
          <thead><tr><th>日期</th><th class="r">ITA°</th><th class="r">泛红</th><th class="r">油光</th><th class="r">纹理</th><th class="r">暗沉</th></tr></thead>
          <tbody>
            ${[...st.scans].reverse().slice(0, 8).map((s) => `<tr><td>${esc(s.dt)}</td><td class="r">${s.ita}</td><td class="r">${s.red}</td><td class="r">${s.oil}</td><td class="r">${s.tex}</td><td class="r">${s.dull}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>` : ''}
  </section>`;
}

export async function renderEvidence() {
  const refs = await getRefs();
  return `<section>
    <div class="space-head">
      <div>
        <div class="space-eyebrow">EVIDENCE & PRIVACY</div>
        <h1 class="space-title">循证文献与隐私</h1>
        <p class="space-sub">透明化评分权重、PubMed 文献核验与完全本地化的数据备份。</p>
      </div>
      <button type="button" class="btn btn-primary" data-action="open-ai-cfg">模型与接口设置</button>
    </div>

    <div class="kpi-line num">
      <div><div class="kpi-big">${refs.relevant.length}</div><div class="kpi-lbl">采纳文献</div></div>
      <div><div class="kpi-big">${refs.excluded.length}</div><div class="kpi-lbl">已过滤条目</div></div>
      <div><div class="kpi-big" style="color:var(--violet);">45/25/15/15</div><div class="kpi-lbl">四维权重</div></div>
      <div><div class="kpi-big">100%</div><div class="kpi-lbl">本地存储隐私</div></div>
    </div>

    <div class="notice" style="margin-bottom:24px;">
      综合评分公式：<strong>Score = 0.45 × 循证 + 0.25 × 协同 + 0.15 × 肤感 + 0.15 × 性价比</strong>。所有用户档案、护肤柜与光学测肤趋势仅保存在当前浏览器 <code>localStorage</code> 中；绝不上传原图。
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:28px;">
      <button type="button" class="btn" data-action="export-backup">导出本地备份 JSON</button>
      <button type="button" class="btn" data-action="import-backup">导入备份 JSON</button>
      <input id="backup-file" type="file" accept=".json,application/json" hidden />
      <button type="button" class="btn" data-action="wipe-all">清空本地记录</button>
    </div>

    <div class="cc-brand" style="margin-bottom:10px;">参考文献列表（${refs.relevant.length}）</div>
    <div style="overflow-x:auto;">
      <table class="h-table">
        <thead><tr><th>编号</th><th>文献标题</th><th>期刊/分级</th><th class="r">PMID</th></tr></thead>
        <tbody>
          ${refs.relevant.slice(0, 40).map((r, i) => `<tr>
            <td class="num" style="color:var(--violet);font-weight:600;">${esc(r.id || String(i + 1).padStart(2, '0'))}</td>
            <td><div style="color:var(--obsidian);font-weight:500;">${esc(r.title || r.cn || '—')}</div></td>
            <td style="font-size:12px;color:var(--muted);">${esc(r.journal || r.tier || '—')}</td>
            <td class="r num">${r.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}/" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--violet);">${esc(r.pmid)}</a>` : '—'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}
