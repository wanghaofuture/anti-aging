/* view-evidence.js — 分级循证文献库与已剔除视图 */
import { loadRefsPartitioned } from '../core/data.js';
import { esc, gradeClass, shortGrade } from '../core/dom.js';
import { openAiDrawer } from '../components/ai-drawer.js';
import { icon } from '../components/icons.js';

export async function renderEvidence(container) {
  const part = await loadRefsPartitioned();
  let gradeFilter = 'all';
  let q = '';

  const paint = () => {
    const list = (part.relevant || []).filter((r) => {
      if (gradeFilter !== 'all') {
        const g = `${r.grade || ''} ${r.cat || ''}`;
        if (gradeFilter === 'A' && !/A|Meta|综述/i.test(g)) return false;
        if (gradeFilter === 'B' && !/B|RCT|对照/i.test(g)) return false;
        if (gradeFilter === 'cur' && !r.pmid) return false;
      }
      if (q) {
        const hay = `${r.title || ''} ${r.summary || ''} ${r.pathway || ''} ${r.journal || ''} ${r.pmid || ''}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">CLINICAL EVIDENCE LEDGER</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">循证文献库</h1>
          <p style="font-size:13px;color:#D6CBE0;">已通过皮肤相关性自动过滤，当前收录 <strong>${(part.relevant || []).length}</strong> 条有效文献与参考资料。</p>
        </div>
      </section>

      <section class="band">
        <div class="container">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;">
            <div class="chip-row">
              ${[['all', '全部'], ['A', 'A 级 / Meta'], ['B', 'B 级 / RCT'], ['cur', '含 PubMed PMID']].map(([k, l]) => `
                <button type="button" class="chip${gradeFilter === k ? ' is-active' : ''}" data-gf="${k}">${l}</button>
              `).join('')}
            </div>
            <input type="search" id="ev-q" value="${esc(q)}" placeholder="搜索成分、通路、PMID 或关键词…" style="width:260px;min-height:36px;" />
          </div>

          <div style="border-top:1px solid #14101A;">
            ${list.map((r) => `
              <article class="ref-item">
                <div class="ref-meta">
                  <span class="grade-badge ${gradeClass(r.grade || r.cat)}">${esc(r.grade ? shortGrade(r.grade) : (r.cat || '参考'))}</span>
                  ${r.year ? `<span class="num">${esc(r.year)}</span>` : ''}
                  ${r.pathway ? `<span>${esc(r.pathway)}</span>` : ''}
                  ${r.journal ? `<span>${esc(r.journal)}</span>` : ''}
                  ${r.pmid ? `<span class="num">PMID: ${esc(r.pmid)}</span>` : ''}
                </div>
                <div style="font-size:15px;font-weight:700;color:#111114;line-height:1.45;">${esc(r.title || r.id)}</div>
                ${r.summary ? `<div style="font-size:13px;color:#333333;line-height:1.6;">${esc(r.summary)}</div>` : ''}
                ${r.limit ? `<div style="font-size:12px;color:#6D6D6D;">局限说明：${esc(r.limit)}</div>` : ''}
                <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:2px;">
                  ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener" style="font-size:12px;font-weight:700;border-bottom:1px solid #57068C;">查看原文 →</a>` : ''}
                  <button type="button" class="btn btn-sm" data-explain="${esc(r.id)}">${icon('spark', 13)}<span>AI 白话解读</span></button>
                </div>
              </article>
            `).join('')}
          </div>
          ${!list.length ? '<div class="empty-state">没有匹配的文献。</div>' : ''}

          <div style="margin-top:28px;font-size:12px;color:#6D6D6D;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <span>自动抓取的非皮肤科相关条目会被静默隔离，确保统计口径纯净。</span>
            <a href="#/evidence-excluded" style="font-weight:700;border-bottom:1px solid #57068C;">查看已剔除文献日志（${(part.excluded || []).length}）→</a>
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll('[data-gf]').forEach((b) => {
      b.addEventListener('click', () => { gradeFilter = b.getAttribute('data-gf'); paint(); });
    });
    const inp = container.querySelector('#ev-q');
    inp?.addEventListener('input', (e) => {
      q = e.target.value;
      const pos = e.target.selectionStart;
      paint();
      const ni = container.querySelector('#ev-q');
      if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch {} }
    });
    container.querySelectorAll('[data-explain]').forEach((b) => {
      b.addEventListener('click', () => {
        const ref = (part.relevant || []).find((x) => String(x.id) === b.getAttribute('data-explain'));
        if (!ref) return;
        openAiDrawer({
          focusText: `文献解读：${ref.title}`,
          initialPrompt: `请用普通人能看懂的 3 点总结这篇文献（${ref.title}${ref.pmid ? '，PMID:' + ref.pmid : ''}）对日常抗老选品意味着什么，并客观提醒局限性。`
        });
      });
    });
  };

  paint();
}

export async function renderEvidenceExcluded(container) {
  const part = await loadRefsPartitioned();
  const list = part.excluded || [];

  container.innerHTML = `
    <section class="band-dark band-tight">
      <div class="container">
        <a href="#/evidence" style="color:#D6CBE0;font-size:12px;">← 返回循证文献库</a>
        <h1 style="font-size:28px;color:#FFFFFF;margin:10px 0 6px;">已剔除文献日志</h1>
        <p style="font-size:13px;color:#D6CBE0;">以下自动抓取条目因与日常外用护肤无直接关联而被隔离，不计入主库统计。</p>
      </div>
    </section>
    <section class="band">
      <div class="container">
        ${list.length ? list.map((r) => `
          <article class="ref-item">
            <div style="font-weight:700;color:#111114;">${esc(r.title || r.id)}</div>
            <div style="font-size:12px;color:#6D6D6D;">剔除原因：非日常外用抗老护肤直接相关研究</div>
          </article>
        `).join('') : '<div class="empty-state">当前没有被剔除的自动抓取条目。</div>'}
      </div>
    </section>
  `;
}
