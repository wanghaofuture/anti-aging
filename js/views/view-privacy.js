/* view-privacy.js — 隐私透明声明、全量备份导入导出与一键清空中心 */
import { BACKUP_KEYS, APP_VERSION } from '../core/config.js';
import { Actions } from '../core/store.js';
import { showToast } from '../core/dom.js';

function calcLocalBytes() {
  let total = 0;
  BACKUP_KEYS.forEach((k) => {
    const v = localStorage.getItem(k);
    if (v) total += new Blob([v]).size;
  });
  return total;
}

export function renderPrivacy(container) {
  const bytes = calcLocalBytes();
  const kb = (bytes / 1024).toFixed(2);

  container.innerHTML = `
    <section class="band-dark band-tight">
      <div class="container">
        <div class="eyebrow">LOCAL-FIRST PRIVACY CENTER</div>
        <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">隐私与数据中心</h1>
        <p style="font-size:13px;color:#D6CBE0;">零后台数据库、零用户账号体系。你的护肤柜、肤质档案与测肤记录 100% 仅存在当前浏览器。</p>
      </div>
    </section>

    <section class="band">
      <div class="container prose-col">
        <div class="kpi-strip">
          <div class="kpi-cell"><div class="kpi-val num">${kb} KB</div><div class="kpi-lbl">本机已存数据大小</div></div>
          <div class="kpi-cell"><div class="kpi-val num">${BACKUP_KEYS.length}</div><div class="kpi-lbl">纳入备份的键数量</div></div>
          <div class="kpi-cell"><div class="kpi-val num">v${APP_VERSION}</div><div class="kpi-lbl">数据格式版本</div></div>
        </div>

        <div class="card">
          <h3 style="font-size:17px;">全量备份导出 / 导入</h3>
          <p style="font-size:13px;color:#6D6D6D;">已统一涵盖护肤柜、肤质档案、测肤历史、7 天打卡、成分解析记录与 AI 对话历史（修复旧版遗漏问题）。</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <button type="button" class="btn btn-primary" id="pv-export">导出 JSON 备份</button>
            <label class="btn" style="cursor:pointer;">
              导入 JSON 备份
              <input type="file" id="pv-import" accept="application/json" hidden />
            </label>
          </div>
        </div>

        <div class="card card-muted">
          <h3 style="font-size:17px;">一键清空本机数据</h3>
          <p style="font-size:13px;color:#6D6D6D;">清空后将移除所有保存在本机浏览器的个人记录，操作不可逆，建议先导出备份。</p>
          <div>
            <button type="button" class="btn btn-dark" id="pv-wipe">清空全部本机数据</button>
          </div>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#pv-export')?.addEventListener('click', () => {
    const data = { version: APP_VERSION, exportedAt: new Date().toISOString(), keys: {} };
    BACKUP_KEYS.forEach((k) => {
      const v = localStorage.getItem(k);
      if (v) data.keys[k] = v;
    });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `derma_evidence_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出全量 JSON 备份');
  });

  container.querySelector('#pv-import')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const obj = JSON.parse(String(r.result || '{}'));
        const map = obj.keys || obj;
        Object.entries(map).forEach(([k, v]) => {
          if (typeof v === 'string') localStorage.setItem(k, v);
          else localStorage.setItem(k, JSON.stringify(v));
        });
        Actions.reloadAllFromStorage();
        showToast('备份已成功导入');
        renderPrivacy(container);
      } catch {
        showToast('导入失败：JSON 格式无效');
      }
    };
    r.readAsText(f);
  });

  container.querySelector('#pv-wipe')?.addEventListener('click', () => {
    if (!confirm('确认清空本机所有护肤柜、肤质档案与历史记录吗？')) return;
    BACKUP_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch {} });
    Actions.reloadAllFromStorage();
    showToast('已清空全部本机数据');
    renderPrivacy(container);
  });
}
