/* view-home.js — 首页：3秒直达决策入口 */
import { getCatalog, loadBrands, loadRefsPartitioned } from '../core/data.js';
import { getState } from '../core/store.js';
import { esc, gradeClass, shortGrade, slotLabel } from '../core/dom.js';
import { SKIN_TYPES, TOLERANCE_LEVELS } from '../core/config.js';
import { openPalette } from '../components/palette.js';
import { openSkuDrawer } from '../components/sku-drawer.js';
import { openAiDrawer } from '../components/ai-drawer.js';
import { icon } from '../components/icons.js';

export async function renderHome(container) {
  const cat = getCatalog();
  const [brands, refsPart] = await Promise.all([loadBrands(), loadRefsPartitioned()]);
  const st = getState();
  const topPicks = [...cat].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || (Number(a.monthly_cost) || 0) - (Number(b.monthly_cost) || 0)).slice(0, 6);
  const conflictCnt = st.audit?.issues?.length || 0;
  const skinTxt = SKIN_TYPES[st.profile?.skinType] || '混合';
  const tolTxt = TOLERANCE_LEVELS[st.profile?.tolerance] || '中阶';

  container.innerHTML = `
    <section class="band-dark hero-home">
      <div class="container hero-home-grid">
        <div>
          <div class="eyebrow">INDEPENDENT DERMATOLOGY EVIDENCE LAB</div>
          <h1 class="hero-title">用临床证据，<br>排好你的早晚抗老方案</h1>
          <p class="hero-lead">覆盖 ${brands.length} 个主流品牌、${cat.length} 款单品统一折算 /10ml 单价与 4 维循证评分。拒绝营销话术，让冲突检测、平替测算与 AI 解读真正串联成闭环。</p>
          <button type="button" class="hero-search-trigger" id="home-search-btn">
            <span style="display:inline-flex;align-items:center;gap:10px;">${icon('search', 16)} 搜品牌、单品、成分或问题（⌘K）</span>
            <span style="font-size:12px;color:#57068C;font-weight:700;">快速直达 →</span>
          </button>
          <div class="hero-ctas">
            <a href="#/tools?tab=quiz" class="btn btn-primary">生成我的早晚方案</a>
            <a href="#/skin-ai" class="btn btn-ghost-inv">${icon('camera', 15)}<span>本地五区测肤 AI</span></a>
          </div>
        </div>
        <div>
          <div class="kpi-strip">
            <div class="kpi-cell">
              <div class="kpi-val num">${cat.length}</div>
              <div class="kpi-lbl">统一单价单品</div>
            </div>
            <div class="kpi-cell">
              <div class="kpi-val num">${brands.length}</div>
              <div class="kpi-lbl">独立品牌档案</div>
            </div>
            <div class="kpi-cell">
              <div class="kpi-val num">${(refsPart.relevant || []).length}</div>
              <div class="kpi-lbl">循证分级文献</div>
            </div>
          </div>
          <div style="margin-top:12px;font-size:12px;color:#B8A8C8;display:flex;justify-content:space-between;align-items:center;">
            <span>数据零上传 · 全程仅存本机浏览器</span>
            <button type="button" id="home-ai-btn" style="color:#FFFFFF;font-weight:700;border-bottom:1px solid #AB82C5;padding-bottom:1px;">唤起 AI 助手 →</button>
          </div>
        </div>
      </div>
    </section>

    <section class="band band-tight band-alt">
      <div class="container">
        <div class="status-strip">
          <div>
            <strong>当前档案联动：</strong>${esc(skinTxt)} · ${esc(tolTxt)} ｜ 护肤柜在用 <span class="num"><strong>${st.shelf.length}</strong></span> 款 · 预估月耗 <span class="num"><strong>¥${st.monthlyCost}</strong></span>
            ${conflictCnt > 0 ? ` · <span class="risk-badge risk-block" style="margin-left:6px;">${conflictCnt} 条冲突提醒</span>` : ''}
          </div>
          <a href="#/shelf" style="font-size:12px;font-weight:700;border-bottom:1px solid #57068C;">管理护肤柜与红线 →</a>
        </div>
      </div>
    </section>

    <section class="band">
      <div class="container home-main-grid">
        <div>
          <div class="sec-head">
            <div>
              <h2>高循证精选单品</h2>
              <p class="sec-sub">按综合循证分与月耗性价比排序，点击查看 4 维拆解与同机制平替</p>
            </div>
            <a href="#/tools?tab=catalog" style="font-size:12px;font-weight:700;border-bottom:1px solid #57068C;">查看全部 ${cat.length} 款 →</a>
          </div>
          <div class="grid-hairline-2">
            ${topPicks.map((p) => `
              <article class="brand-tile" data-sku="${esc(p.id)}">
                <div class="bt-top">
                  <div style="min-width:0;">
                    <div class="eyebrow">${esc(p.brand)}</div>
                    <div class="bt-name" style="margin-top:4px;">${esc(p.name)}</div>
                  </div>
                  <div class="bt-score num">${esc(p.score)}</div>
                </div>
                <div style="font-size:12px;color:#6D6D6D;">${esc(p.actives)}</div>
                <div class="bt-meta" style="margin-top:auto;padding-top:6px;border-top:1px solid #E6E0EC;">
                  <span style="display:inline-flex;gap:6px;align-items:center;">
                    <span class="grade-badge ${gradeClass(p.ev)}">${esc(shortGrade(p.ev))}</span>
                    <span>${esc(slotLabel(p.slot))}</span>
                  </span>
                  <span class="num" style="font-weight:700;color:#111114;">${esc(p.unit)} · ¥${esc(p.monthly_cost)}/月</span>
                </div>
              </article>
            `).join('')}
          </div>
        </div>

        <aside>
          <div class="sec-head">
            <div>
              <h2>核心决策工作台</h2>
              <p class="sec-sub">各模块共享同一份肤质与护肤柜数据</p>
            </div>
          </div>
          <div style="border-top:1px solid #14101A;">
            <a class="tool-rail-item" href="#/tools?tab=pk">
              <div>
                <div class="tri-num">01 · COMPARE</div>
                <div class="tri-title">双品 PK 雷达对比</div>
                <div class="tri-sub">4 维分值、成分冲突与年差价一键算清</div>
              </div>
              ${icon('arrowR', 16)}
            </a>
            <a class="tool-rail-item" href="#/ingredients?tab=conflict">
              <div>
                <div class="tri-num">02 · INTERACTION</div>
                <div class="tri-title">成分冲突与 7 天排班</div>
                <div class="tri-sub">16 类活性物、26 条规则与孕期/医美红线拦截</div>
              </div>
              ${icon('arrowR', 16)}
            </a>
            <a class="tool-rail-item" href="#/ingredients?tab=inci">
              <div>
                <div class="tri-num">03 · VISION AI</div>
                <div class="tri-title">拍成分表 AI 解析 <span class="ai-mark">AI</span></div>
                <div class="tri-sub">识别刺激点、概念添加与现有护肤柜兼容性</div>
              </div>
              ${icon('arrowR', 16)}
            </a>
            <a class="tool-rail-item" href="#/dupes">
              <div>
                <div class="tri-num">04 · SAVINGS</div>
                <div class="tri-title">同机制省钱平替</div>
                <div class="tri-sub">计算机制重合度与年度节省金额</div>
              </div>
              ${icon('arrowR', 16)}
            </a>
            <a class="tool-rail-item" href="#/skin-ai">
              <div>
                <div class="tri-num">05 · OPTICAL</div>
                <div class="tri-title">本地五区光学测肤 <span class="ai-mark">AI</span></div>
                <div class="tri-sub">原图不出手机，追踪泛红/油光/暗沉变化趋势</div>
              </div>
              ${icon('arrowR', 16)}
            </a>
          </div>
        </aside>
      </div>
    </section>

    <section class="band band-alt">
      <div class="container">
        <div class="sec-head">
          <div>
            <h2>品牌循证档案</h2>
            <p class="sec-sub">所有 26 个品牌使用统一数据结构与评分口径，零样式偏差</p>
          </div>
          <a href="#/brands" style="font-size:12px;font-weight:700;border-bottom:1px solid #57068C;">浏览全部品牌 →</a>
        </div>
        <div class="grid-hairline-3">
          ${brands.slice(0, 9).map((b) => `
            <a class="brand-tile" href="#/brand/${esc(b.slug)}">
              <div class="bt-top">
                <div>
                  <div class="bt-name">${esc(b.brand)}</div>
                  <div class="bt-origin">${esc(b.origin)}</div>
                </div>
                <div class="bt-score num">${b.avg.toFixed(1)}</div>
              </div>
              <div class="score-bar"><i style="width:${Math.min(100, b.avg * 10)}%;"></i></div>
              <div class="bt-meta">
                <span>收录 <span class="num">${b.count}</span> 款</span>
                <span style="color:#57068C;font-weight:700;">查看档案 →</span>
              </div>
            </a>
          `).join('')}
        </div>
      </div>
    </section>
  `;

  container.querySelector('#home-search-btn')?.addEventListener('click', openPalette);
  container.querySelector('#home-ai-btn')?.addEventListener('click', () => openAiDrawer());
  container.querySelectorAll('[data-sku]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-sku');
      const sku = cat.find((x) => String(x.id) === id);
      if (sku) openSkuDrawer(sku);
    });
  });
}
