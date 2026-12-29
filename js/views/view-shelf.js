/* view-shelf.js — 我的护肤柜、实时冲突/月耗、7天打卡与肤质红线档案 */
import { Actions, getState } from '../core/store.js';
import { SKIN_TYPES, TOLERANCE_LEVELS, RED_FLAGS } from '../core/config.js';
import { esc, slotLabel } from '../core/dom.js';
import { icon } from '../components/icons.js';

function currentWeekKey() {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function renderShelf(container, route) {
  let tab = ['items', 'cycle', 'profile'].includes(route.query?.tab) ? route.query.tab : 'items';

  const paintItems = (st) => {
    const am = st.shelf.filter((x) => x.slot === 'am' || x.slot === 'both');
    const pm = st.shelf.filter((x) => x.slot === 'pm' || x.slot === 'both');
    const issues = st.audit?.issues || [];

    const laneHtml = (list, label) => list.length ? list.map((it) => `
      <div class="shelf-item">
        <div style="min-width:0;">
          <div style="font-size:14px;font-weight:700;color:#111114;">${esc(it.brand)} · ${esc(it.name)}</div>
          <div style="font-size:12px;color:#6D6D6D;margin-top:3px;">${esc(it.actives || '自定义单品')} · <span class="num">¥${esc(it.monthly_cost || 0)}/月 · PAO ${esc(it.paoMonths || 12)} 月</span></div>
          <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
            <select data-slot-id="${esc(it.id)}" style="width:auto;min-height:30px;padding:2px 8px;font-size:12px;">
              <option value="am"${it.slot === 'am' ? ' selected' : ''}>日间</option>
              <option value="pm"${it.slot === 'pm' ? ' selected' : ''}>夜间</option>
              <option value="both"${(!it.slot || it.slot === 'both') ? ' selected' : ''}>早晚通用</option>
            </select>
            <button type="button" class="btn btn-sm" data-del="${esc(it.id)}" style="min-height:30px;">${icon('trash', 13)}<span>移出</span></button>
          </div>
        </div>
      </div>
    `).join('') : '<div style="padding:20px 16px;font-size:12.5px;color:#6D6D6D;">该时段暂未放入单品。</div>';

    return `
      ${issues.length ? `
        <div style="margin-bottom:18px;display:flex;flex-direction:column;gap:8px;">
          ${issues.map((it) => `<div class="callout is-warn">${icon('alert', 14)} <strong>冲突/红线提醒：</strong>${esc(it.msg || it.summary || it.title || '')}</div>`).join('')}
        </div>
      ` : ''}
      <div class="shelf-lanes">
        <div class="shelf-lane">
          <div class="shelf-lane-head"><span>AM 日间流程</span><span class="num">${am.length} 款</span></div>
          ${laneHtml(am, 'AM')}
        </div>
        <div class="shelf-lane">
          <div class="shelf-lane-head"><span>PM 夜间流程</span><span class="num">${pm.length} 款</span></div>
          ${laneHtml(pm, 'PM')}
        </div>
      </div>
      ${!st.shelf.length ? `<div class="empty-state" style="margin-top:18px;"><div>护肤柜还是空的，可以从品牌档案、决策工具或平替页一键加入。</div><a href="#/tools?tab=quiz" class="btn btn-primary">去生成推荐方案 →</a></div>` : ''}
    `;
  };

  const paintCycle = (st) => {
    const wk = currentWeekKey();
    const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    return `
      <div style="margin-bottom:14px;font-size:13px;color:#6D6D6D;">当前周期：<strong class="num">${wk}</strong>（点击格内按钮记录早晚打卡，仅存本机浏览器）</div>
      <div class="cycle-grid">
        ${days.map((d, i) => {
          const amDone = !!st.cycleLog[`${wk}_${i}_am`];
          const pmDone = !!st.cycleLog[`${wk}_${i}_pm`];
          return `
            <div class="cycle-day">
              <div style="font-size:12px;font-weight:700;color:#111114;">${d}</div>
              <button type="button" class="btn btn-sm${amDone ? ' btn-primary' : ''}" data-cyc="${i}:am">${amDone ? '✓ 早间' : '早间'}</button>
              <button type="button" class="btn btn-sm${pmDone ? ' btn-primary' : ''}" data-cyc="${i}:pm">${pmDone ? '✓ 夜间' : '夜间'}</button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  };

  const paintProfile = (st) => {
    const p = st.profile || {};
    const flags = p.redFlags || [];
    return `
      <div class="card" style="max-width:720px;">
        <h3 style="font-size:18px;">肤质与特殊红线档案</h3>
        <p style="font-size:13px;color:#6D6D6D;">修改后将实时联动全站的冲突检测、智能方案、7 天排班与 AI 问答上下文。</p>
        <div class="field">
          <label>肤质类型</label>
          <div class="chip-row">
            ${Object.entries(SKIN_TYPES).map(([k, l]) => `<button type="button" class="chip${p.skinType === k ? ' is-active' : ''}" data-skin="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>活性耐受阶梯</label>
          <div class="chip-row">
            ${Object.entries(TOLERANCE_LEVELS).map(([k, l]) => `<button type="button" class="chip${p.tolerance === k ? ' is-active' : ''}" data-tol="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>特殊安全红线（可多选，触发自动拦截）</label>
          <div class="chip-row">
            ${Object.entries(RED_FLAGS).map(([k, l]) => `<button type="button" class="chip${flags.includes(k) ? ' is-active' : ''}" data-flag="${k}">${l}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
  };

  const paint = () => {
    const st = getState();
    const conflictCnt = st.audit?.issues?.length || 0;
    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">PERSONAL REGIMEN & AUDIT</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">我的护肤柜</h1>
          <div class="kpi-strip" style="margin-top:18px;">
            <div class="kpi-cell"><div class="kpi-val num">${st.shelf.length}</div><div class="kpi-lbl">在用单品数</div></div>
            <div class="kpi-cell"><div class="kpi-val num">¥${st.monthlyCost}</div><div class="kpi-lbl">预估月均开销</div></div>
            <div class="kpi-cell"><div class="kpi-val num">${conflictCnt}</div><div class="kpi-lbl">实时冲突提醒</div></div>
          </div>
        </div>
      </section>
      <nav class="ws-bar" aria-label="护肤柜视图">
        <div class="container ws-bar-inner">
          <button type="button" class="ws-tab${tab === 'items' ? ' is-active' : ''}" data-tab="items"><span class="ws-num">01</span>在用护肤柜</button>
          <button type="button" class="ws-tab${tab === 'cycle' ? ' is-active' : ''}" data-tab="cycle"><span class="ws-num">02</span>7 天打卡</button>
          <button type="button" class="ws-tab${tab === 'profile' ? ' is-active' : ''}" data-tab="profile"><span class="ws-num">03</span>肤质与红线档案</button>
        </div>
      </nav>
      <section class="band"><div class="container">
        ${tab === 'items' ? paintItems(st) : tab === 'cycle' ? paintCycle(st) : paintProfile(st)}
      </div></section>
    `;

    container.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => { tab = b.getAttribute('data-tab'); paint(); });
    });
    container.querySelectorAll('[data-del]').forEach((b) => {
      b.addEventListener('click', () => { Actions.removeFromShelf(b.getAttribute('data-del')); paint(); });
    });
    container.querySelectorAll('[data-slot-id]').forEach((sel) => {
      sel.addEventListener('change', () => { Actions.updateShelfSlot(sel.getAttribute('data-slot-id'), sel.value); paint(); });
    });
    container.querySelectorAll('[data-cyc]').forEach((b) => {
      b.addEventListener('click', () => {
        const [d, p] = b.getAttribute('data-cyc').split(':');
        Actions.toggleCycleCheck(currentWeekKey(), Number(d), p);
        paint();
      });
    });
    container.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => { Actions.updateProfile({ skinType: b.getAttribute('data-skin') }); paint(); });
    });
    container.querySelectorAll('[data-tol]').forEach((b) => {
      b.addEventListener('click', () => { Actions.updateProfile({ tolerance: b.getAttribute('data-tol') }); paint(); });
    });
    container.querySelectorAll('[data-flag]').forEach((b) => {
      b.addEventListener('click', () => {
        const f = b.getAttribute('data-flag');
        const cur = new Set(getState().profile?.redFlags || []);
        if (cur.has(f)) cur.delete(f); else cur.add(f);
        Actions.updateProfile({ redFlags: Array.from(cur) });
        paint();
      });
    });
  };

  paint();
}
