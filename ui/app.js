/* app.js — DERMA ATELIER v4.0 入口壳层、路由、自适应抽屉与事件总线 */
import { Kernel, getState, subscribe, toast } from '../engine/kernel.js';
import { getCatalog, findSku, dimsOf, esc, slotZh, gradeShort } from '../engine/knowledge.js';
import { runIntentCanvas } from '../engine/intelligence.js';
import { decodeAndAnalyzeImage } from '../engine/optics.js';
import { renderHub, renderAtlas, renderCabinet, renderOptical, renderEvidence } from './views.js';

const NAV = [
  { id: 'hub',      label: 'AI 中枢',  en: 'HUB',      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/></svg>' },
  { id: 'atlas',    label: '品牌图鉴', en: 'ATLAS',    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>' },
  { id: 'cabinet',  label: '护肤柜',   en: 'CABINET',  icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 7h16M6 7v13h12V7M9 4h6v3H9z"/></svg>' },
  { id: 'optical',  label: '光学测肤', en: 'OPTICAL',  icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>' },
  { id: 'evidence', label: '循证隐私', en: 'EVIDENCE', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 4h11l3 3v13H5z"/><path d="M9 11h6M9 15h4"/></svg>' }
];

const ui = {
  atlasQuery: '',
  atlasSort: 'avg',
  draftImage: null,
  isBusy: false,
  opt: { previewUrl: '', scan: null, error: '' }
};

function parseHash() {
  const raw = (location.hash || '#/').replace(/^#\/?/, '').trim();
  if (!raw) return { space: 'hub', param: '' };
  const [space, ...rest] = raw.split('/');
  const valid = ['hub', 'atlas', 'cabinet', 'optical', 'evidence'];
  if (!valid.includes(space)) return { space: 'hub', param: '' };
  return { space, param: decodeURIComponent(rest.join('/') || '') };
}

function renderChrome() {
  const st = getState();
  const cur = st.route.space;
  const rail = document.getElementById('rail');
  const topbar = document.getElementById('topbar');
  const dock = document.getElementById('dock');

  if (rail) {
    rail.innerHTML = `
      <div>
        <a href="#/" class="brand-lockup">
          <span class="monogram">DA</span>
          <div>
            <div class="brand-zh">循证肌研所</div>
            <div class="brand-en">DERMA ATELIER</div>
          </div>
        </a>
        <nav class="rail-nav">
          ${NAV.map((n) => {
            const badge = n.id === 'cabinet' && st.shelf.length
              ? `<span class="rail-badge ${st.audit.issues.length ? 'alert' : ''} num">${st.shelf.length}</span>`
              : '';
            return `<a href="#/${n.id === 'hub' ? '' : n.id}" class="rail-link ${cur === n.id ? 'active' : ''}">
              <span class="rail-link-l">${n.icon}<span>${n.label}</span></span>
              ${badge}
            </a>`;
          }).join('')}
        </nav>
      </div>
      <div class="rail-foot">
        <div class="rail-status"><span class="pulse-dot"></span><span>AI 循证代理已挂载</span></div>
        <div class="num">26 品牌 · ${getCatalog().length} 单品 · 纯本地隐私</div>
      </div>`;
  }

  const curNav = NAV.find((n) => n.id === cur) || NAV[0];
  if (topbar) {
    topbar.innerHTML = `
      <a href="#/" class="top-mob-brand">
        <span class="monogram" style="width:24px;height:24px;font-size:10px;">DA</span>
        <strong style="font-size:13px;color:var(--obsidian);">循证肌研所</strong>
      </a>
      <div class="top-crumb">
        <span>DERMA ATELIER</span><span>/</span>
        <strong>${curNav.label}${st.route.param ? ` · ${esc(st.route.param.toUpperCase())}` : ''}</strong>
      </div>
      <div class="top-right">
        <a href="#/cabinet" class="top-pill num">护肤柜 ${st.shelf.length}</a>
        <button type="button" class="top-pill dark" data-action="open-ai-cfg">接口设置</button>
      </div>`;
  }

  if (dock) {
    dock.innerHTML = NAV.map((n) => `<a href="#/${n.id === 'hub' ? '' : n.id}" class="dock-item ${cur === n.id ? 'active' : ''}">
      ${n.icon}<span>${n.label}</span>
    </a>`).join('');
  }
}

async function renderStage() {
  const st = getState();
  const stage = document.getElementById('stage');
  if (!stage) return;

  let html = '';
  if (st.route.space === 'hub') html = renderHub({ draftImage: ui.draftImage, isBusy: ui.isBusy });
  else if (st.route.space === 'atlas') html = await renderAtlas(st.route.param, ui);
  else if (st.route.space === 'cabinet') html = renderCabinet();
  else if (st.route.space === 'optical') html = renderOptical(ui.opt);
  else if (st.route.space === 'evidence') html = await renderEvidence();

  stage.innerHTML = html;
}

function openSheet(html) {
  const scrim = document.getElementById('scrim');
  const sheet = document.getElementById('sheet');
  if (!scrim || !sheet) return;
  sheet.innerHTML = html;
  scrim.hidden = false;
  sheet.hidden = false;
  document.body.classList.add('locked');
}

function closeSheet() {
  const scrim = document.getElementById('scrim');
  const sheet = document.getElementById('sheet');
  if (scrim) scrim.hidden = true;
  if (sheet) sheet.hidden = true;
  document.body.classList.remove('locked');
}

function openSkuSheet(id) {
  const sku = findSku(id);
  if (!sku) return;
  const dims = dimsOf(sku);
  const dimLabels = ['循证强度', '配方协同', '肤感耐受', '性价比'];
  openSheet(`
    <div class="sheet-head">
      <div>
        <div class="cc-brand">${esc(sku.brand)}${sku.origin ? ` · ${esc(sku.origin)}` : ''}</div>
        <h3 style="font-size:18px;margin-top:4px;">${esc(sku.name)}</h3>
      </div>
      <button type="button" class="btn btn-sm" data-action="close-sheet" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">
      <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--hairline);padding-bottom:14px;margin-bottom:16px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tint">${slotZh(sku.slot)}</span>
          <span class="tag">${gradeShort(sku.ev)}</span>
        </div>
        <div class="num" style="font-size:30px;font-weight:300;color:var(--violet);">${esc(sku.score ?? '—')}</div>
      </div>

      <div class="cc-brand" style="margin-bottom:8px;">四维循证评分</div>
      <div style="margin-bottom:18px;">
        ${dimLabels.map((lbl, i) => `<div style="display:grid;grid-template-columns:68px minmax(0,1fr) 32px;gap:10px;align-items:center;padding:6px 0;font-size:12.5px;">
          <span style="color:var(--muted);">${lbl}</span>
          <div class="hair-bar"><i style="width:${dims[i]}%"></i></div>
          <span class="num r">${dims[i]}</span>
        </div>`).join('')}
      </div>

      <div class="cc-brand" style="margin-bottom:6px;">核心活性</div>
      <p style="font-size:13px;color:var(--ink);margin-bottom:14px;">${esc(sku.actives || '—')}</p>

      <div class="cc-brand" style="margin-bottom:6px;">使用建议与规格</div>
      <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">${esc(sku.use || '按日常早晚顺序涂抹，日间务必足量防晒。')}</p>
      <div class="notice num">单价参考：${esc(sku.unit || '暂无')} · 月耗估算：${Number(sku.monthly_cost) ? `¥${Number(sku.monthly_cost)}/月` : '暂无'}</div>
    </div>
    <div class="sheet-foot" style="display:flex;gap:8px;">
      <button type="button" class="btn" style="flex:1;" data-action="ask-sku" data-id="${esc(sku.id)}">AI 深度解析</button>
      <button type="button" class="btn btn-primary" style="flex:1;" data-action="add-sku" data-id="${esc(sku.id)}">+ 加入护肤柜</button>
    </div>
  `);
}

function openAiCfgSheet() {
  const cfg = Kernel.getAiCfg();
  openSheet(`
    <div class="sheet-head dark">
      <div>
        <div style="font-size:11px;letter-spacing:0.14em;color:#AB82C5;">MODEL & PRIVACY</div>
        <h3 style="font-size:17px;margin-top:4px;">AI 接口设置</h3>
      </div>
      <button type="button" class="btn btn-sm" style="color:#fff;border-color:#57068C;" data-action="close-sheet" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body" style="display:flex;flex-direction:column;gap:14px;">
      <div class="notice">默认免配置直连站点加密 Gemini 代理。如需接入个人 API Key，仅保存于当前浏览器本地，绝不上传仓库。</div>
      <label style="font-size:12px;color:var(--muted);">模式
        <select id="cfg-provider" class="ctrl-sel" style="width:100%;margin-top:6px;">
          <option value="none" ${cfg.provider === 'none' ? 'selected' : ''}>默认免配置代理（推荐）</option>
          <option value="gemini" ${cfg.provider === 'gemini' ? 'selected' : ''}>自带 Gemini API Key</option>
        </select>
      </label>
      <label style="font-size:12px;color:var(--muted);">模型名（可选）
        <input id="cfg-model" class="ctrl-inp" value="${esc(cfg.model)}" placeholder="gemini-3.8-flash" style="width:100%;margin-top:6px;" />
      </label>
      <label style="font-size:12px;color:var(--muted);">API Key（仅存本机）
        <input id="cfg-key" type="password" class="ctrl-inp" value="${esc(cfg.apiKey)}" placeholder="AIza..." style="width:100%;margin-top:6px;" />
      </label>
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn btn-violet" style="width:100%;" data-action="save-ai-cfg">保存配置</button>
    </div>
  `);
}

async function submitQuery(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q && !ui.draftImage) return;
  if (ui.isBusy) return;
  ui.isBusy = true;
  if (getState().route.space !== 'hub') {
    location.hash = '#/';
    Kernel.setRoute('hub', '');
  }
  renderStage();
  try {
    const turn = await runIntentCanvas(q, ui.draftImage);
    ui.draftImage = null;
    Kernel.saveTurn(turn);
  } catch (err) {
    toast(`解析异常：${err.message || '请重试'}`);
  } finally {
    ui.isBusy = false;
    renderStage();
  }
}

async function handleOpticalFile(file) {
  if (!file) return;
  ui.opt.error = '';
  try {
    const { scan, previewUrl } = await decodeAndAnalyzeImage(file);
    ui.opt.scan = scan;
    ui.opt.previewUrl = previewUrl;
    Kernel.pushScan(scan);
    toast('本地光学趋势分析已完成');
  } catch (err) {
    ui.opt.error = err.message || '图片分析失败';
    toast(ui.opt.error);
  }
  renderStage();
}

function wireEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const act = el.dataset.action;

    if (act === 'open-sku') { openSkuSheet(el.dataset.id); return; }
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'open-ai-cfg') { openAiCfgSheet(); return; }
    if (act === 'add-sku') { const s = findSku(el.dataset.id); if (s) Kernel.addSku(s); return; }
    if (act === 'del-sku') { Kernel.removeSku(el.dataset.id); return; }
    if (act === 'clear-threads') { Kernel.clearThreads(); return; }
    if (act === 'clear-img') { ui.draftImage = null; renderStage(); return; }
    if (act === 'pick-ai-img') { document.getElementById('ai-file')?.click(); return; }
    if (act === 'pick-opt-img') { document.getElementById('opt-file')?.click(); return; }
    if (act === 'run-intent') { submitQuery(el.dataset.q); return; }
    if (act === 'atlas-sort') { ui.atlasSort = el.dataset.val; renderStage(); return; }

    if (act === 'ask-sku') {
      const s = findSku(el.dataset.id);
      closeSheet();
      if (s) submitQuery(`请深度解析「${s.brand} ${s.name}」的循证价值、适用肤质与搭配禁忌`);
      return;
    }
    if (act === 'ask-brand') {
      submitQuery(`请总结「${el.dataset.brand}」的核心抗老技术路线与最值得入柜的单品`);
      return;
    }
    if (act === 'ask-optical') {
      const sc = ui.opt.scan || getState().scans.slice(-1)[0];
      if (sc) submitQuery(`根据我刚测出的光学趋势（泛红${sc.red}/油光${sc.oil}/纹理${sc.tex}/暗沉${sc.dull}/ITA°${sc.ita}），结合护肤柜给我精简调整建议`);
      return;
    }
    if (act === 'toggle-flag') {
      const f = el.dataset.flag;
      const cur = new Set(getState().profile.redFlags || []);
      cur.has(f) ? cur.delete(f) : cur.add(f);
      Kernel.updateProfile({ redFlags: Array.from(cur) });
      return;
    }
    if (act === 'toggle-cycle') {
      Kernel.toggleCycle(el.dataset.wk, el.dataset.day, el.dataset.p);
      return;
    }
    if (act === 'save-ai-cfg') {
      Kernel.setAiCfg({
        provider: document.getElementById('cfg-provider')?.value || 'none',
        model: document.getElementById('cfg-model')?.value.trim() || '',
        apiKey: document.getElementById('cfg-key')?.value.trim() || ''
      });
      closeSheet();
      toast('接口设置已保存');
      return;
    }
    if (act === 'export-backup') {
      const blob = new Blob([Kernel.exportBackup()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `derma_atelier_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      toast('已导出本地备份');
      return;
    }
    if (act === 'import-backup') { document.getElementById('backup-file')?.click(); return; }
    if (act === 'wipe-all') {
      if (confirm('确定清空当前浏览器里的全部护肤柜、肤质档案、光学趋势与对话记录？')) {
        Kernel.wipeAll();
        ui.opt = { previewUrl: '', scan: null, error: '' };
        toast('已清空全部本地记录');
      }
      return;
    }
  });

  // Delegated send button & scrim close & drop zone click
  document.addEventListener('click', (e) => {
    if (e.target.closest('#ai-send')) {
      const inp = document.getElementById('ai-input');
      submitQuery(inp ? inp.value : '');
    } else if (e.target.id === 'scrim') {
      closeSheet();
    } else if (e.target.closest('#opt-drop')) {
      document.getElementById('opt-file')?.click();
    }
  });

  // Keyboard submit in composer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (e.target?.id === 'ai-input' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitQuery(e.target.value);
    }
  });

  // Form changes
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'prof-skin') Kernel.updateProfile({ skinType: t.value });
    else if (t.id === 'prof-tol') Kernel.updateProfile({ tolerance: t.value });
    else if (t.dataset?.action === 'set-slot') Kernel.setSkuSlot(t.dataset.id, t.value);
    else if (t.id === 'opt-file' && t.files?.[0]) { handleOpticalFile(t.files[0]); t.value = ''; }
    else if (t.id === 'ai-file' && t.files?.[0]) {
      const file = t.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const b64 = res.split(',')[1] || '';
        ui.draftImage = { name: file.name, b64, mime: file.type || 'image/jpeg' };
        renderStage();
      };
      reader.readAsDataURL(file);
      t.value = '';
    } else if (t.id === 'backup-file' && t.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try { Kernel.importBackup(String(reader.result || '')); toast('备份已恢复'); }
        catch { toast('备份文件格式无效'); }
      };
      reader.readAsText(t.files[0]);
      t.value = '';
    }
  });

  // Live atlas search
  document.addEventListener('input', (e) => {
    if (e.target?.id === 'atlas-q') {
      ui.atlasQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderStage().then(() => {
        const inp = document.getElementById('atlas-q');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
      });
    }
  });

  // Drag & drop on optical scanner
  document.addEventListener('dragover', (e) => {
    const dz = e.target.closest?.('#opt-drop');
    if (dz) { e.preventDefault(); dz.classList.add('drag'); }
  });
  document.addEventListener('dragleave', (e) => {
    const dz = e.target.closest?.('#opt-drop');
    if (dz) dz.classList.remove('drag');
  });
  document.addEventListener('drop', (e) => {
    const dz = e.target.closest?.('#opt-drop');
    if (dz) {
      e.preventDefault();
      dz.classList.remove('drag');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleOpticalFile(file);
    }
  });

  window.addEventListener('hashchange', () => {
    const r = parseHash();
    Kernel.setRoute(r.space, r.param);
    window.scrollTo({ top: 0 });
  });
}

function boot() {
  subscribe(() => {
    renderChrome();
    renderStage();
  });
  wireEvents();
  const r = parseHash();
  Kernel.setRoute(r.space, r.param);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=4.0').catch(() => {});
  }
}

boot();
