/* app.js — DERMA ATELIER v5.0 活体策展壳层、悬浮指挥坞与专著抽屉 */
import { Kernel, getState, subscribe, toast } from '../engine/kernel.js';
import { getCatalog, getBrands, findSku, dimsOf, esc, slotZh, gradeShort } from '../engine/knowledge.js';
import { runIntentCanvas } from '../engine/intelligence.js';
import { decodeAndAnalyzeImage } from '../engine/optics.js';
import { renderExhibition, renderCabinet, renderOptical, renderEvidence } from './views.js';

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
  if (space === 'atlas' && rest[0]) return { space: 'hub', param: decodeURIComponent(rest[0]) };
  if (['hub', 'cabinet', 'optical', 'evidence'].includes(space)) return { space, param: '' };
  return { space: 'hub', param: '' };
}

function renderChrome() {
  const st = getState();
  const cur = st.route.space;
  const mast = document.getElementById('mast');
  const dock = document.getElementById('pill-dock');

  if (mast) {
    mast.className = 'mast' + (window.scrollY > 40 ? ' solid-dark' : '');
    mast.innerHTML = `
      <a href="#/" class="mast-brand">
        <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 10L52 46H12L32 10Z" stroke="currentColor" stroke-width="3.2"/><path d="M32 24L41 46H23L32 24Z" fill="#8900E1" fill-opacity="0.72"/><circle cx="32" cy="10" r="3" fill="#C3A6E8"/></svg>
        <span>曜肌档案</span>
      </a>
      <div class="mast-right">
        <a href="#/" class="mast-link ${cur === 'hub' ? 'active' : ''}">策展档案</a>
        <a href="#/cabinet" class="mast-link ${cur === 'cabinet' ? 'active' : ''}">处方护肤柜 (${st.shelf.length})</a>
        <a href="#/optical" class="mast-link ${cur === 'optical' ? 'active' : ''}">光学实验室</a>
        <a href="#/evidence" class="mast-link ${cur === 'evidence' ? 'active' : ''}">文献与隐私</a>
        <button type="button" class="mast-btn" data-action="open-ai-cfg">接口设置</button>
      </div>`;
  }

  if (dock) {
    dock.innerHTML = `
      <a href="#/" class="pd-item ${cur === 'hub' ? 'active' : ''}">策展</a>
      <a href="#/cabinet" class="pd-item ${cur === 'cabinet' ? 'active' : ''}">处方 ${st.shelf.length ? `<span class="num" style="color:var(--lilac);">${st.shelf.length}</span>` : ''}</a>
      <a href="#/optical" class="pd-item ${cur === 'optical' ? 'active' : ''}">光学</a>
      <a href="#/evidence" class="pd-item ${cur === 'evidence' ? 'active' : ''}">文献</a>
      <button type="button" class="pd-ask" data-action="open-cmd">AI 提问</button>`;
  }
}

async function renderStage() {
  const st = getState();
  const stage = document.getElementById('stage');
  if (!stage) return;

  if (st.route.space === 'hub') stage.innerHTML = await renderExhibition(ui);
  else if (st.route.space === 'cabinet') stage.innerHTML = renderCabinet();
  else if (st.route.space === 'optical') stage.innerHTML = renderOptical(ui.opt);
  else if (st.route.space === 'evidence') stage.innerHTML = await renderEvidence();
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

function openCmd() {
  const scrim = document.getElementById('cmd-scrim');
  const modal = document.getElementById('cmd-modal');
  if (!scrim || !modal) return;
  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <span style="font-size:11px;letter-spacing:0.18em;color:var(--lilac);">AI COMMAND SPOTLIGHT</span>
      <button type="button" data-action="close-cmd" style="color:rgba(255,255,255,0.6);font-size:18px;padding:0 6px;">×</button>
    </div>
    <form id="cmd-form">
      <input id="cmd-q" class="cmd-inp" type="text" placeholder="向首席配方智脑提问，例如：预算 300 以内夜间抗老…" autocomplete="off" />
      <div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:18px;font-size:12px;color:rgba(255,255,255,0.62);">
        <button type="button" class="hero-prompt" data-action="run-intent" data-q="请帮我体检当前护肤柜的成分冲突与红线风险">冲突体检</button>
        <button type="button" class="hero-prompt" data-action="run-intent" data-q="黑绷带有哪些同机制平替，能省多少钱">黑绷带平替</button>
        <button type="button" class="hero-prompt" data-action="run-intent" data-q="Crystal Retinal 对比 适乐肤">雷达对比</button>
        <button type="submit" class="btn btn-violet btn-sm" style="margin-left:auto;">执行研判 →</button>
      </div>
    </form>`;
  scrim.hidden = false;
  modal.hidden = false;
  setTimeout(() => document.getElementById('cmd-q')?.focus(), 50);
}

function closeCmd() {
  const scrim = document.getElementById('cmd-scrim');
  const modal = document.getElementById('cmd-modal');
  if (scrim) scrim.hidden = true;
  if (modal) modal.hidden = true;
}

async function openBrandSheet(slug) {
  const brands = await getBrands();
  const b = brands.find((x) => x.slug === slug);
  if (!b) return;
  const items = getCatalog().filter((x) => x.slug === slug).sort((a, c) => (Number(c.score) || 0) - (Number(a.score) || 0));
  openSheet(`
    <div class="sheet-head dark">
      <div>
        <div style="font-size:11px;letter-spacing:0.18em;color:var(--lilac);">${esc(b.origin || 'ARCHIVE')}</div>
        <h3 style="font-size:28px;font-weight:300;margin-top:6px;">${esc(b.brand)}</h3>
        <div class="num" style="font-size:12px;color:rgba(255,255,255,0.62);margin-top:6px;">均分 ${Number(b.avg).toFixed(2)} · 收录 ${items.length} 款单品</div>
      </div>
      <button type="button" data-action="close-sheet" style="color:#fff;font-size:22px;padding:0 6px;">×</button>
    </div>
    <div class="sheet-body" style="padding:0 28px;">
      ${items.map((s) => `
        <div style="padding:18px 0;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:flex-start;gap:14px;">
          <div style="min-width:0;cursor:pointer;" data-action="open-sku" data-id="${esc(s.id)}">
            <div style="font-size:15.5px;font-weight:500;color:var(--obsidian);">${esc(s.name)}</div>
            <div style="font-size:12.5px;color:var(--muted);margin-top:4px;">${esc(s.actives || '—')}</div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:11.5px;color:var(--subtle);" class="num">
              <span class="tag v">${slotZh(s.slot)}</span>
              <span>${esc(s.unit || '详见规格')}</span>
              ${Number(s.monthly_cost) ? `<span>月耗 ¥${Number(s.monthly_cost)}</span>` : ''}
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div class="num" style="font-size:24px;font-weight:300;color:var(--violet);line-height:1;">${esc(s.score ?? '—')}</div>
            <button type="button" class="btn btn-sm btn-dark" style="margin-top:10px;" data-action="add-sku" data-id="${esc(s.id)}">+ 入柜</button>
          </div>
        </div>`).join('')}
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn btn-violet" style="width:100%;" data-action="ask-brand" data-brand="${esc(b.brand)}">让 AI 总结该品牌核心路线 →</button>
    </div>
  `);
}

function openSkuSheet(id) {
  const sku = findSku(id);
  if (!sku) return;
  const dims = dimsOf(sku);
  const dimLabels = ['循证强度', '配方协同', '肤感耐受', '性价比'];
  openSheet(`
    <div class="sheet-head">
      <div>
        <div class="eyebrow" style="margin-bottom:4px;">${esc(sku.brand)}${sku.origin ? ` · ${esc(sku.origin)}` : ''}</div>
        <h3 style="font-size:22px;font-weight:400;">${esc(sku.name)}</h3>
      </div>
      <button type="button" data-action="close-sheet" style="font-size:22px;padding:0 6px;color:var(--muted);">×</button>
    </div>
    <div class="sheet-body">
      <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--line);padding-bottom:16px;margin-bottom:20px;">
        <div style="display:flex;gap:8px;">
          <span class="tag v">${slotZh(sku.slot)}</span>
          <span class="tag">${gradeShort(sku.ev)}</span>
        </div>
        <div class="num" style="font-size:38px;font-weight:300;color:var(--violet);">${esc(sku.score ?? '—')}</div>
      </div>

      <div class="eyebrow">FOUR-DIMENSIONAL SCORE</div>
      <div style="margin-bottom:22px;">
        ${dimLabels.map((lbl, i) => `<div style="display:grid;grid-template-columns:72px minmax(0,1fr) 34px;gap:12px;align-items:center;padding:8px 0;font-size:13px;">
          <span style="color:var(--muted);">${lbl}</span>
          <div class="hair-bar"><i style="width:${dims[i]}%"></i></div>
          <span class="num r">${dims[i]}</span>
        </div>`).join('')}
      </div>

      <div class="eyebrow">CORE ACTIVES</div>
      <p style="font-size:14px;color:var(--ink);margin-bottom:18px;">${esc(sku.actives || '—')}</p>

      <div class="eyebrow">USAGE & SPECIFICATION</div>
      <p style="font-size:13.5px;color:var(--muted);margin-bottom:14px;">${esc(sku.use || '按日常早晚顺序涂抹，日间务必足量防晒。')}</p>
      <div class="notice num">单价参考：${esc(sku.unit || '暂无')} · 月耗估算：${Number(sku.monthly_cost) ? `¥${Number(sku.monthly_cost)}/月` : '暂无'}</div>
    </div>
    <div class="sheet-foot" style="display:flex;gap:10px;">
      <button type="button" class="btn" style="flex:1;" data-action="ask-sku" data-id="${esc(sku.id)}">AI 深度研判</button>
      <button type="button" class="btn btn-dark" style="flex:1;" data-action="add-sku" data-id="${esc(sku.id)}">+ 加入护肤柜</button>
    </div>
  `);
}

function openAiCfgSheet() {
  const cfg = Kernel.getAiCfg();
  openSheet(`
    <div class="sheet-head dark">
      <div>
        <div style="font-size:11px;letter-spacing:0.18em;color:var(--lilac);">MODEL & PRIVACY</div>
        <h3 style="font-size:22px;font-weight:300;margin-top:4px;">AI 接口设置</h3>
      </div>
      <button type="button" data-action="close-sheet" style="color:#fff;font-size:22px;padding:0 6px;">×</button>
    </div>
    <div class="sheet-body" style="display:flex;flex-direction:column;gap:16px;">
      <div class="notice">默认免配置直连加密 Gemini 代理。如需接入个人 API Key，仅保存于当前浏览器本地。</div>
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
  closeCmd();
  closeSheet();
  ui.isBusy = true;
  if (getState().route.space !== 'hub') {
    location.hash = '#/';
    Kernel.setRoute('hub', '');
  } else {
    renderStage();
  }
  try {
    const turn = await runIntentCanvas(q, ui.draftImage);
    ui.draftImage = null;
    Kernel.saveTurn(turn);
    setTimeout(() => {
      document.getElementById('ai-stream-band')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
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
  window.addEventListener('scroll', () => {
    const mast = document.getElementById('mast');
    if (mast) mast.classList.toggle('solid-dark', window.scrollY > 40);
  }, { passive: true });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'hero-form') {
      e.preventDefault();
      submitQuery(document.getElementById('hero-q')?.value || '');
    } else if (e.target.id === 'cmd-form') {
      e.preventDefault();
      submitQuery(document.getElementById('cmd-q')?.value || '');
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.id === 'scrim') { closeSheet(); return; }
    if (e.target.id === 'cmd-scrim') { closeCmd(); return; }
    if (e.target.closest('#opt-drop')) { document.getElementById('opt-file')?.click(); return; }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const act = el.dataset.action;

    if (act === 'open-brand') { openBrandSheet(el.dataset.slug); return; }
    if (act === 'open-sku') { openSkuSheet(el.dataset.id); return; }
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'open-cmd') { openCmd(); return; }
    if (act === 'close-cmd') { closeCmd(); return; }
    if (act === 'open-ai-cfg') { openAiCfgSheet(); return; }
    if (act === 'add-sku') { const s = findSku(el.dataset.id); if (s) Kernel.addSku(s); return; }
    if (act === 'del-sku') { Kernel.removeSku(el.dataset.id); return; }
    if (act === 'clear-threads') { Kernel.clearThreads(); return; }
    if (act === 'pick-hero-img') { document.getElementById('hero-file')?.click(); return; }
    if (act === 'pick-opt-img') { document.getElementById('opt-file')?.click(); return; }
    if (act === 'run-intent') { submitQuery(el.dataset.q); return; }
    if (act === 'atlas-sort') { ui.atlasSort = el.dataset.val; renderStage(); return; }

    if (act === 'ask-sku') {
      const s = findSku(el.dataset.id);
      if (s) submitQuery(`请深度研判「${s.brand} ${s.name}」的循证价值、适用肤质与搭配禁忌`);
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
      a.download = `klinik_v_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      toast('已导出本地备份');
      return;
    }
    if (act === 'import-backup') { document.getElementById('backup-file')?.click(); return; }
    if (act === 'wipe-all') {
      if (confirm('确定清空当前浏览器里的全部记录？')) {
        Kernel.wipeAll();
        ui.opt = { previewUrl: '', scan: null, error: '' };
        toast('已清空全部本地记录');
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSheet(); closeCmd(); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      openCmd();
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'prof-skin') Kernel.updateProfile({ skinType: t.value });
    else if (t.id === 'prof-tol') Kernel.updateProfile({ tolerance: t.value });
    else if (t.dataset?.action === 'set-slot') Kernel.setSkuSlot(t.dataset.id, t.value);
    else if (t.id === 'opt-file' && t.files?.[0]) { handleOpticalFile(t.files[0]); t.value = ''; }
    else if (t.id === 'hero-file' && t.files?.[0]) {
      const file = t.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        ui.draftImage = { name: file.name, b64: res.split(',')[1] || '', mime: file.type || 'image/jpeg' };
        toast(`已附带图片：${file.name}，输入问题后点击研判`);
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
      if (e.dataTransfer?.files?.[0]) handleOpticalFile(e.dataTransfer.files[0]);
    }
  });

  window.addEventListener('hashchange', () => {
    const r = parseHash();
    Kernel.setRoute(r.space, r.param);
    if (r.param) openBrandSheet(r.param);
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
  if (r.param) setTimeout(() => openBrandSheet(r.param), 120);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=5.0').catch(() => {});
  }
}

boot();
