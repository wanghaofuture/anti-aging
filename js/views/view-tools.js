/* view-tools.js — 决策工具 4 标签工作台（方案 / 全库筛选 / 双品PK / 库外AI评估） */
import { getCatalog, findSkuById, scoreDimsOf } from '../core/data.js';
import { Actions, getState } from '../core/store.js';
import { esc, gradeClass, shortGrade, slotLabel } from '../core/dom.js';
import { SKIN_TYPES, TOLERANCE_LEVELS, RED_FLAGS } from '../core/config.js';
import { openDrawer, closeDrawer } from '../components/drawer.js';
import { openSkuDrawer } from '../components/sku-drawer.js';
import { askGemini, buildUserContextText } from '../core/ai.js';
import { icon } from '../components/icons.js';

function drawRadarSvg(dimsA, dimsB) {
  const labels = ['循证 45%', '协同 25%', '依从 15%', '性价比 15%'];
  const cx = 130, cy = 122, r = 82;
  const pt = (i, val) => {
    const ang = -Math.PI / 2 + i * (Math.PI / 2);
    const rr = (Math.max(0, Math.min(100, val)) / 100) * r;
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  };
  const poly = (arr) => arr.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');
  const rings = [0.25, 0.5, 0.75, 1].map((f) => {
    const p = [0, 1, 2, 3].map((i) => pt(i, f * 100).map((n) => n.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${p}" fill="none" stroke="#E6E0EC" stroke-width="1"/>`;
  }).join('');
  const axes = labels.map((lbl, i) => {
    const [x, y] = pt(i, 100);
    const [lx, ly] = pt(i, 124);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#D6CBE0" stroke-width="1"/>
            <text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#6D6D6D">${lbl}</text>`;
  }).join('');
  return `
    <svg viewBox="0 0 260 244" width="260" height="244" aria-label="4 维雷达对比图" style="margin:0 auto;">
      ${rings}${axes}
      <polygon points="${poly(dimsA)}" fill="rgba(87,6,140,0.18)" stroke="#57068C" stroke-width="2"/>
      <polygon points="${poly(dimsB)}" fill="rgba(171,130,197,0.22)" stroke="#702B9D" stroke-width="2" stroke-dasharray="4 3"/>
    </svg>
  `;
}

export function renderTools(container, route) {
  const cat = getCatalog();
  let tab = ['quiz', 'catalog', 'pk', 'ext'].includes(route.query?.tab) ? route.query.tab : 'quiz';

  // Catalog filter state
  let catQ = '';
  let catSlot = 'all';
  let catSort = 'score';

  // PK state
  const st = getState();
  let pkA = route.query?.a || st.pkIds[0] || cat[0]?.id;
  let pkB = route.query?.b || st.pkIds[1] || cat[1]?.id;

  // Ext AI state
  let extName = route.query?.q || '';
  let extResult = '';

  // Quiz state
  let quizBudget = 'bal';
  let quizOut = null;

  const switchTab = (nextTab, focusId = '') => {
    tab = nextTab;
    paint();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (focusId) {
      setTimeout(() => {
        const el = container.querySelector(`#${focusId}`);
        if (el) { try { el.focus({ preventScroll: true }); } catch { el.focus(); } }
      }, 120);
    }
  };

  const openPkPicker = (slot) => {
    let mq = '';
    let mf = 'all';
    const renderModalList = (host) => {
      const listEl = host.querySelector('#pk-pick-list');
      const cntEl = host.querySelector('#pk-pick-cnt');
      const filtered = cat.filter((p) => {
        const hay = `${p.brand} ${p.name} ${p.actives} ${p.use} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (mq && !hay.includes(mq.toLowerCase())) return false;
        if (mf !== 'all') return hay.includes(mf.toLowerCase());
        return true;
      }).sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
      cntEl.textContent = `共 ${filtered.length} 款`;
      listEl.innerHTML = filtered.slice(0, 60).map((p) => `
        <button type="button" class="pal-item" data-pick="${esc(p.id)}">
          <div style="min-width:0;text-align:left;">
            <div class="pal-item-title">${esc(p.brand)} · ${esc(p.name)}</div>
            <div class="pal-item-sub">${esc(p.actives)}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;" class="num">
            <div style="font-weight:800;color:#57068C;">${esc(p.score)}</div>
            <div style="font-size:11px;color:#6D6D6D;">¥${esc(p.monthly_cost)}/月</div>
          </div>
        </button>
      `).join('') || '<div class="empty-state" style="margin:16px;">站内未找到匹配单品，点击下方按钮让 AI 评估库外产品。</div>';

      listEl.querySelectorAll('[data-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-pick');
          if (slot === 'A') pkA = id; else pkB = id;
          Actions.setPkPair(pkA, pkB);
          closeDrawer();
          paint();
        });
      });
    };

    openDrawer({
      title: `选择产品 ${slot}`,
      subtitle: '支持按品牌、产品名、别称或活性成分检索',
      bodyHtml: `
        <input type="search" id="pk-pick-q" placeholder="如 黑绷带 / A醇 / 玻色因 / CEF…" style="margin-bottom:10px;" />
        <div class="chip-row" style="margin-bottom:12px;">
          ${['all', '维 A', '维 C', '玻色因', '胜肽', '修护', '防晒'].map((k) => `<button type="button" class="chip${k === 'all' ? ' is-active' : ''}" data-mf="${k}">${k === 'all' ? '全部' : k}</button>`).join('')}
        </div>
        <div id="pk-pick-list" style="border-top:1px solid #D6D6D6;"></div>
      `,
      footHtml: `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span id="pk-pick-cnt" style="font-size:12px;color:#6D6D6D;" class="num"></span>
          <button type="button" class="btn btn-sm btn-primary" id="pk-go-ext-btn">库里没找到？去让 AI 评估库外产品 →</button>
        </div>
      `,
      onMount(host) {
        const qi = host.querySelector('#pk-pick-q');
        qi.addEventListener('input', () => { mq = qi.value.trim(); renderModalList(host); });
        host.querySelectorAll('[data-mf]').forEach((b) => {
          b.addEventListener('click', () => {
            host.querySelectorAll('[data-mf]').forEach((x) => x.classList.remove('is-active'));
            b.classList.add('is-active');
            mf = b.getAttribute('data-mf');
            renderModalList(host);
          });
        });
        // Guaranteed working jump directly to tab 04 + prefill query + focus
        host.querySelector('#pk-go-ext-btn').addEventListener('click', () => {
          extName = (qi.value || '').trim();
          closeDrawer();
          switchTab('ext', 'ext-name-inp');
        });
        renderModalList(host);
        setTimeout(() => qi.focus(), 60);
      }
    });
  };

  const paintQuiz = () => {
    const p = getState().profile || {};
    const flags = p.redFlags || [];
    const cap = quizBudget === 'val' ? 220 : (quizBudget === 'bal' ? 500 : 9999);
    const compute = () => {
      const ok = cat.filter((x) => {
        if ((Number(x.monthly_cost) || 0) > cap) return false;
        if (flags.includes('preg') && /视黄|A醇|A醛|Retin/i.test(x.actives)) return false;
        if ((flags.includes('acute') || flags.includes('proc')) && /高浓|原型\s*VC|果酸|水杨酸|视黄/i.test(x.actives)) return false;
        return true;
      }).sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || (Number(a.monthly_cost) || 0) - (Number(b.monthly_cost) || 0));
      const am = ok.find((x) => x.slot === 'am' && !/防晒|SPF/i.test(x.name)) || ok.find((x) => x.slot === 'both');
      const spf = ok.find((x) => /防晒|SPF/i.test(`${x.name} ${(x.tags || []).join(' ')}`));
      const pm = ok.find((x) => x.slot === 'pm' && x.id !== am?.id) || ok.find((x) => x.slot === 'both' && x.id !== am?.id);
      return [
        { lbl: '日间核心', item: am },
        { lbl: '广谱防晒', item: spf },
        { lbl: '夜间修护/抗老', item: pm }
      ].filter((r) => r.item);
    };
    const recs = quizOut || compute();
    const totalMo = recs.reduce((s, r) => s + (Number(r.item.monthly_cost) || 0), 0);

    return `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <div class="eyebrow">USER PROFILE SYNCED</div>
          <h3 style="font-size:18px;">基于你的肤质与预算自动匹配</h3>
          <div style="font-size:13px;color:#6D6D6D;">
            当前肤质：<strong>${esc(SKIN_TYPES[p.skinType] || '混合')}</strong> ｜ 耐受：<strong>${esc(TOLERANCE_LEVELS[p.tolerance] || '中阶')}</strong><br>
            特殊红线：<strong>${esc(flags.map((f) => RED_FLAGS[f] || f).join('、') || '无')}</strong>
          </div>
          <div class="field">
            <label>单品月耗预算档位</label>
            <div class="chip-row">
              ${[['val', '精简省钱 ≤ ¥220/月'], ['bal', '均衡进阶 ≤ ¥500/月'], ['all', '不限预算']].map(([k, l]) => `
                <button type="button" class="chip${quizBudget === k ? ' is-active' : ''}" data-qb="${k}">${l}</button>
              `).join('')}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            <a href="#/shelf?tab=profile" class="btn btn-sm">调整肤质与红线档案</a>
            <button type="button" class="btn btn-sm btn-primary" id="quiz-add-all">一键全部加入护肤柜</button>
          </div>
        </div>

        <div class="card card-muted">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="font-size:16px;">推荐早晚基础闭环</h3>
            <span class="num" style="font-size:13px;font-weight:800;color:#57068C;">合计约 ¥${totalMo}/月</span>
          </div>
          <div style="border-top:1px solid #D6D6D6;">
            ${recs.map((r) => `
              <div style="padding:12px 0;border-bottom:1px solid #E6E0EC;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="min-width:0;">
                  <div class="eyebrow">${esc(r.lbl)}</div>
                  <div style="font-size:14px;font-weight:700;color:#111114;margin-top:2px;">${esc(r.item.brand)} · ${esc(r.item.name)}</div>
                  <div style="font-size:12px;color:#6D6D6D;">${esc(r.item.actives)} · <span class="num">${esc(r.item.score)}分 · ¥${esc(r.item.monthly_cost)}/月</span></div>
                </div>
                <button type="button" class="btn btn-sm" data-sku="${esc(r.item.id)}">详情</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  };

  const paintCatalog = () => {
    const list = cat.filter((p) => {
      if (catSlot !== 'all' && p.slot !== catSlot) return false;
      if (catQ) {
        const hay = `${p.brand} ${p.name} ${p.actives} ${p.use} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(catQ.toLowerCase())) return false;
      }
      return true;
    }).sort((a, b) => catSort === 'score' ? (Number(b.score) || 0) - (Number(a.score) || 0) : (Number(a.monthly_cost) || 9999) - (Number(b.monthly_cost) || 9999));

    return `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;margin-bottom:16px;align-items:center;">
        <div class="chip-row">
          ${[['all', '全部'], ['am', '日间'], ['pm', '夜间'], ['both', '早晚通用']].map(([k, l]) => `<button type="button" class="chip${catSlot === k ? ' is-active' : ''}" data-cs="${k}">${l}</button>`).join('')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <input type="search" id="cat-q" value="${esc(catQ)}" placeholder="筛品牌 / 成分 / 功效…" style="width:210px;min-height:36px;" />
          <select id="cat-sort" style="width:130px;min-height:36px;">
            <option value="score"${catSort === 'score' ? ' selected' : ''}>评分最高</option>
            <option value="cost"${catSort === 'cost' ? ' selected' : ''}>月耗最低</option>
          </select>
        </div>
      </div>
      <div class="tbl-wrap desk-only-tbl">
        <table class="h-table">
          <thead><tr><th>品牌 · 单品</th><th>核心活性</th><th>时段</th><th>循证</th><th class="col-num">单价</th><th class="col-num">月耗</th><th class="col-num">评分</th><th>操作</th></tr></thead>
          <tbody>
            ${list.slice(0, 80).map((p) => `
              <tr class="is-click" data-sku="${esc(p.id)}">
                <td><strong>${esc(p.brand)}</strong> · ${esc(p.name)}</td>
                <td style="color:#6D6D6D;max-width:220px;">${esc(p.actives)}</td>
                <td>${esc(slotLabel(p.slot))}</td>
                <td><span class="grade-badge ${gradeClass(p.ev)}">${esc(shortGrade(p.ev))}</span></td>
                <td class="col-num num">${esc(p.unit)}</td>
                <td class="col-num num">¥${esc(p.monthly_cost)}</td>
                <td class="col-num num" style="color:#57068C;font-weight:800;">${esc(p.score)}</td>
                <td><button type="button" class="btn btn-sm" data-add="${esc(p.id)}">+ 入柜</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="mob-cards">
        ${list.slice(0, 50).map((p) => `
          <div class="mob-card-row" data-sku="${esc(p.id)}">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <strong>${esc(p.brand)} · ${esc(p.name)}</strong>
              <span class="num" style="color:#57068C;font-weight:800;">${esc(p.score)}</span>
            </div>
            <div style="font-size:12px;color:#6D6D6D;">${esc(p.actives)}</div>
            <div style="display:flex;justify-content:space-between;font-size:12px;">
              <span>${esc(shortGrade(p.ev))} · ${esc(slotLabel(p.slot))}</span>
              <span class="num">${esc(p.unit)} · ¥${esc(p.monthly_cost)}/月</span>
            </div>
          </div>
        `).join('')}
      </div>
      ${!list.length ? `<div class="empty-state"><div>站内未找到匹配单品。</div><button type="button" class="btn btn-primary" id="cat-go-ext">去让 AI 评估库外产品 →</button></div>` : ''}
    `;
  };

  const paintPk = () => {
    const a = findSkuById(pkA) || cat[0];
    const b = findSkuById(pkB) || cat[1];
    const dA = scoreDimsOf(a);
    const dB = scoreDimsOf(b);
    const yearDiff = Math.round(((Number(a.monthly_cost) || 0) - (Number(b.monthly_cost) || 0)) * 12);
    const pairInfo = window.DEInteraction ? window.DEInteraction.analyzePair(a, b) : null;

    return `
      <div class="pk-slots">
        <button type="button" class="pk-slot" id="pk-slot-a">
          <div style="min-width:0;">
            <div class="eyebrow">产品 A</div>
            <div style="font-size:15px;font-weight:800;color:#111114;margin-top:4px;">${esc(a.brand)} · ${esc(a.name)}</div>
            <div style="font-size:12px;color:#6D6D6D;margin-top:3px;" class="num">${esc(a.score)} 分 · ¥${esc(a.monthly_cost)}/月 · ${esc(a.unit)}</div>
          </div>
          <span class="btn btn-sm">更换</span>
        </button>
        <button type="button" class="pk-swap" id="pk-swap-btn" title="互换 A/B" aria-label="互换">⇄</button>
        <button type="button" class="pk-slot is-b" id="pk-slot-b">
          <div style="min-width:0;">
            <div class="eyebrow" style="color:#702B9D;">产品 B</div>
            <div style="font-size:15px;font-weight:800;color:#111114;margin-top:4px;">${esc(b.brand)} · ${esc(b.name)}</div>
            <div style="font-size:12px;color:#6D6D6D;margin-top:3px;" class="num">${esc(b.score)} 分 · ¥${esc(b.monthly_cost)}/月 · ${esc(b.unit)}</div>
          </div>
          <span class="btn btn-sm">更换</span>
        </button>
      </div>

      <div class="pk-compare-grid">
        <div class="pk-radar-box">
          ${drawRadarSvg(dA, dB)}
          <div style="display:flex;justify-content:center;gap:14px;font-size:11px;font-weight:700;margin-top:6px;">
            <span style="color:#57068C;">■ 产品 A</span>
            <span style="color:#702B9D;">┄ 产品 B</span>
          </div>
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;">
            <h3 style="font-size:16px;">核心差异与年差价判决</h3>
            <span class="grade-badge grade-c num">${yearDiff === 0 ? '月耗持平' : (yearDiff > 0 ? `B 每年省 ¥${yearDiff}` : `A 每年省 ¥${Math.abs(yearDiff)}`)}</span>
          </div>
          <div class="tbl-wrap">
            <table class="h-table">
              <thead><tr><th>维度</th><th>产品 A</th><th>产品 B</th></tr></thead>
              <tbody>
                <tr><td>综合评分</td><td class="num"><strong>${esc(a.score)}</strong></td><td class="num"><strong>${esc(b.score)}</strong></td></tr>
                <tr><td>统一单价</td><td class="num">${esc(a.unit)}</td><td class="num">${esc(b.unit)}</td></tr>
                <tr><td>参考月耗</td><td class="num">¥${esc(a.monthly_cost)}</td><td class="num">¥${esc(b.monthly_cost)}</td></tr>
                <tr><td>核心活性</td><td>${esc(a.actives)}</td><td>${esc(b.actives)}</td></tr>
                <tr><td>建议时段</td><td>${esc(slotLabel(a.slot))}</td><td>${esc(slotLabel(b.slot))}</td></tr>
              </tbody>
            </table>
          </div>
          ${pairInfo ? `<div class="callout${pairInfo.score >= 60 ? ' is-warn' : ''}" style="margin-top:10px;font-size:12.5px;"><strong>叠涂兼容检测（风险分 ${pairInfo.score}）：</strong>${esc(pairInfo.summary || pairInfo.advice || '无明显机制冲突，按肤质耐受控制频率即可。')}</div>` : ''}
        </div>
      </div>
    `;
  };

  const paintExt = () => `
    <div class="grid-2" style="align-items:start;">
      <div class="card">
        <div class="eyebrow">OUT-OF-CATALOG AI EVALUATION</div>
        <h3 style="font-size:18px;">库外产品 AI 评估 <span class="ai-mark">AI</span></h3>
        <p style="font-size:13px;color:#6D6D6D;">输入任意未收录产品名，我会联动站内相近单品与你的肤质档案生成客观对比评估（严禁编造浓度或官方定价）。</p>
        <div class="field">
          <label for="ext-name-inp">品牌或产品名称（必填）</label>
          <input id="ext-name-inp" type="text" value="${esc(extName)}" placeholder="例如：珀莱雅红宝石精华 3.0 / OLAY 超红瓶" />
        </div>
        <button type="button" class="btn btn-primary" id="ext-run-btn">${icon('spark', 15)}<span>开始 AI 深度评估</span></button>
      </div>
      <div class="card card-muted" style="min-height:220px;">
        <div class="eyebrow">EVALUATION RESULT</div>
        <div id="ext-out" style="font-size:13px;line-height:1.7;white-space:pre-wrap;color:#111114;">${extResult ? esc(extResult) : '等待输入产品名称并点击评估。'}</div>
      </div>
    </div>
  `;

  const paint = () => {
    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">DECISION WORKBENCH</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">决策工具台</h1>
          <p style="font-size:13px;color:#D6CBE0;">方案问卷、全库筛选、双品 PK 与库外评估在同一工作台即时切换，共享你的肤质档案。</p>
        </div>
      </section>
      <nav class="ws-bar" aria-label="决策工具标签">
        <div class="container ws-bar-inner">
          <button type="button" class="ws-tab${tab === 'quiz' ? ' is-active' : ''}" data-tab="quiz"><span class="ws-num">01</span>智能方案</button>
          <button type="button" class="ws-tab${tab === 'catalog' ? ' is-active' : ''}" data-tab="catalog"><span class="ws-num">02</span>品库筛选</button>
          <button type="button" class="ws-tab${tab === 'pk' ? ' is-active' : ''}" data-tab="pk"><span class="ws-num">03</span>双品 PK</button>
          <button type="button" class="ws-tab${tab === 'ext' ? ' is-active' : ''}" data-tab="ext"><span class="ws-num">04</span>库外评估 <span class="ai-mark">AI</span></button>
        </div>
      </nav>
      <section class="band">
        <div class="container">
          ${tab === 'quiz' ? paintQuiz() : tab === 'catalog' ? paintCatalog() : tab === 'pk' ? paintPk() : paintExt()}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => switchTab(b.getAttribute('data-tab')));
    });

    // Quiz bindings
    container.querySelectorAll('[data-qb]').forEach((b) => {
      b.addEventListener('click', () => { quizBudget = b.getAttribute('data-qb'); quizOut = null; paint(); });
    });
    container.querySelector('#quiz-add-all')?.addEventListener('click', () => {
      const cap = quizBudget === 'val' ? 220 : (quizBudget === 'bal' ? 500 : 9999);
      const ok = cat.filter((x) => (Number(x.monthly_cost) || 0) <= cap).sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
      const picks = [
        ok.find((x) => x.slot === 'am' && !/防晒|SPF/i.test(x.name)) || ok[0],
        ok.find((x) => /防晒|SPF/i.test(`${x.name} ${(x.tags || []).join(' ')}`)),
        ok.find((x) => x.slot === 'pm') || ok[1]
      ].filter(Boolean);
      picks.forEach((p) => Actions.addToShelf(p));
    });

    // Catalog bindings
    container.querySelectorAll('[data-cs]').forEach((b) => {
      b.addEventListener('click', () => { catSlot = b.getAttribute('data-cs'); paint(); });
    });
    container.querySelector('#cat-sort')?.addEventListener('change', (e) => { catSort = e.target.value; paint(); });
    const cq = container.querySelector('#cat-q');
    cq?.addEventListener('input', (e) => {
      catQ = e.target.value;
      const pos = e.target.selectionStart;
      paint();
      const n = container.querySelector('#cat-q');
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} }
    });
    container.querySelector('#cat-go-ext')?.addEventListener('click', () => {
      extName = catQ;
      switchTab('ext', 'ext-name-inp');
    });

    // PK bindings
    container.querySelector('#pk-slot-a')?.addEventListener('click', () => openPkPicker('A'));
    container.querySelector('#pk-slot-b')?.addEventListener('click', () => openPkPicker('B'));
    container.querySelector('#pk-swap-btn')?.addEventListener('click', () => {
      const t = pkA; pkA = pkB; pkB = t;
      Actions.setPkPair(pkA, pkB);
      paint();
    });

    // Ext AI bindings
    container.querySelector('#ext-run-btn')?.addEventListener('click', async () => {
      const inp = container.querySelector('#ext-name-inp');
      const out = container.querySelector('#ext-out');
      const name = (inp?.value || '').trim();
      if (!name) { inp?.focus(); return; }
      extName = name;
      out.textContent = '正在结合站内竞品与你的肤质档案生成评估…';
      try {
        const res = await askGemini({
          prompt: `请客观评估库外护肤品「${name}」，输出 4 部分：1) 核心机制与定位 2) 潜在刺激/冲突风险 3) 与站内同路径竞品对比 4) 是否值得买结论。严禁编造具体浓度、官方售价或 PMID。`,
          context: buildUserContextText(name)
        });
        extResult = res.reply;
        out.textContent = res.reply;
      } catch (err) {
        out.textContent = `评估暂不可用（${err.message || '网络异常'}），请稍后重试或点击右下角 AI 助手配置自有 Key。`;
      }
    });

    // Shared SKU drawer / add
    container.querySelectorAll('[data-add]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const sku = findSkuById(b.getAttribute('data-add'));
        if (sku) Actions.addToShelf(sku);
      });
    });
    container.querySelectorAll('[data-sku]').forEach((el) => {
      el.addEventListener('click', () => {
        const sku = findSkuById(el.getAttribute('data-sku'));
        if (sku) openSkuDrawer(sku);
      });
    });
  };

  paint();
}
