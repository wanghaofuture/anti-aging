/* ai-drawer.js — 全局上下文感知 AI 抗老助手（修复旧版焦点错误，支持 RAG、识图与 BYOK） */
import { openDrawer } from './drawer.js';
import { icon } from './icons.js';
import { esc } from '../core/dom.js';
import { getState } from '../core/store.js';
import {
  askGemini, buildCatalogRag, buildUserContextText,
  getAiConfig, saveAiConfig, loadAiHistory, saveAiHistory, searchPubmedLive
} from '../core/ai.js';

let pendingImage = null;

export function openAiDrawer({ focusText = '', initialPrompt = '' } = {}) {
  const st = getState();
  const conflictCnt = st.audit?.issues?.length || 0;
  const hist = loadAiHistory();
  pendingImage = null;

  const nudgeHtml = conflictCnt > 0
    ? `<div class="callout is-warn" style="margin-bottom:12px;font-size:12px;">检测到你当前护肤柜有 <strong>${conflictCnt}</strong> 条搭配冲突或红线提醒，提问时我会自动帮你避坑。</div>`
    : '';

  const starters = [
    '帮我检查现在护肤柜有没有冲突？',
    '玻色因怎么买最省钱？',
    '新手建立 A 醇耐受怎么排班？',
    '联网查一下 2025 视黄醛抗老最新研究'
  ];

  const cfg = getAiConfig();
  const bodyHtml = `
    ${nudgeHtml}
    ${focusText ? `<div class="callout" style="margin-bottom:12px;font-size:12px;">${esc(focusText)}</div>` : ''}
    <div class="chip-row" style="margin-bottom:12px;" id="ai-starters">
      ${starters.map((s) => `<button type="button" class="chip" style="min-height:32px;font-size:12px;" data-p="${esc(s)}">${esc(s)}</button>`).join('')}
    </div>
    <div class="ai-msgs" id="ai-msgs">
      ${hist.length ? hist.map((m) => `<div class="ai-msg ${m.role === 'user' ? 'is-user' : 'is-bot'}">${esc(m.text)}</div>`).join('') : `<div class="ai-msg is-bot">已联动你的肤质档案、护肤柜（${st.shelf.length} 款）与站内 137 款单品知识库。直接提问或上传成分表照片即可。</div>`}
    </div>
    <div style="margin-top:16px;text-align:center;">
      <button type="button" id="ai-cfg-toggle" style="font-size:11px;color:#8A8194;border-bottom:1px solid #D6CBE0;padding-bottom:2px;">高级接口设置（可选自带 API Key）</button>
    </div>
    <div class="ai-cfg-panel" id="ai-cfg-panel" hidden>
      <div class="field">
        <label for="ai-cfg-prov">接口类型（仅存本机浏览器）</label>
        <select id="ai-cfg-prov">
          <option value="none"${cfg.provider === 'none' ? ' selected' : ''}>默认免配置代理（推荐）</option>
          <option value="gemini"${cfg.provider === 'gemini' ? ' selected' : ''}>Google Gemini API（自带 Key）</option>
          <option value="openai"${cfg.provider === 'openai' ? ' selected' : ''}>OpenAI 兼容接口（自带 Key）</option>
        </select>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="ai-cfg-model">模型名（可选）</label>
          <input id="ai-cfg-model" value="${esc(cfg.model)}" placeholder="gemini-3.8-flash" />
        </div>
        <div class="field">
          <label for="ai-cfg-base">Base URL（可选）</label>
          <input id="ai-cfg-base" value="${esc(cfg.baseUrl)}" placeholder="https://api.openai.com/v1" />
        </div>
      </div>
      <div class="field">
        <label for="ai-cfg-key">API Key（绝不上传 GitHub）</label>
        <input id="ai-cfg-key" type="password" value="${esc(cfg.apiKey)}" placeholder="粘贴你的 Key" />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-sm" id="ai-cfg-clear">清空对话</button>
        <button type="button" class="btn btn-sm btn-primary" id="ai-cfg-save">保存设置</button>
      </div>
    </div>
  `;

  const footHtml = `
    <div id="ai-img-preview" style="font-size:11px;color:#57068C;margin-bottom:6px;" hidden></div>
    <form class="ai-composer" id="ai-form">
      <input type="file" id="ai-img-inp" accept="image/*" hidden />
      <button type="button" class="btn" id="ai-img-btn" aria-label="上传成分表图片" style="padding:0 12px;">${icon('camera', 16)}</button>
      <textarea id="ai-inp" rows="1" placeholder="输入抗老、成分搭配或产品对比问题…"></textarea>
      <button type="submit" class="btn btn-primary" id="ai-send-btn">发送</button>
    </form>
  `;

  openDrawer({
    title: '循证抗老助手',
    subtitle: '已联网 · 自动联动你的肤质与护肤柜',
    obsidian: true,
    bodyHtml,
    footHtml,
    onMount(host) {
      const msgsEl = host.querySelector('#ai-msgs');
      const inp = host.querySelector('#ai-inp');
      const form = host.querySelector('#ai-form');
      const sendBtn = host.querySelector('#ai-send-btn');
      const imgInp = host.querySelector('#ai-img-inp');
      const imgBtn = host.querySelector('#ai-img-btn');
      const imgPrev = host.querySelector('#ai-img-preview');
      const cfgToggle = host.querySelector('#ai-cfg-toggle');
      const cfgPanel = host.querySelector('#ai-cfg-panel');

      const scrollBottom = () => {
        const b = host.querySelector('#drawer-body');
        if (b) b.scrollTop = b.scrollHeight;
      };

      const appendMsg = (role, text) => {
        const d = document.createElement('div');
        d.className = `ai-msg ${role === 'user' ? 'is-user' : 'is-bot'}`;
        d.textContent = text;
        msgsEl.appendChild(d);
        scrollBottom();
        return d;
      };

      const send = async (textOverride = '') => {
        const q = (textOverride || inp.value || '').trim();
        if (!q && !pendingImage) return;
        const userText = q || '请解析这张护肤品成分表图片并评估刺激风险与搭配建议';
        inp.value = '';
        sendBtn.disabled = true;

        appendMsg('user', userText);
        const curHist = loadAiHistory();
        curHist.push({ role: 'user', text: userText });

        const botEl = appendMsg('bot', '正在检索站内证据与思考…');
        try {
          if (/联网|实时查|pubmed|最新文献|最新研究/i.test(userText)) {
            const papers = await searchPubmedLive(userText);
            if (papers.length) {
              const txt = `已从 PubMed 检索到 ${papers.length} 篇最新文献：\n` + papers.map((p, i) => `${i + 1}. ${p.title}（${p.journal} · ${p.pubdate}）\n   ${p.url}`).join('\n');
              botEl.textContent = txt;
              curHist.push({ role: 'assistant', text: txt });
              saveAiHistory(curHist);
              sendBtn.disabled = false;
              return;
            }
          }
          const rag = await buildCatalogRag(userText);
          const ctx = [buildUserContextText(focusText), rag].filter(Boolean).join('\n\n');
          const res = await askGemini({
            prompt: userText,
            context: ctx,
            imageBase64: pendingImage?.b64 || '',
            mimeType: pendingImage?.mime || ''
          });
          pendingImage = null;
          imgPrev.hidden = true;
          botEl.textContent = res.reply;
          curHist.push({ role: 'assistant', text: res.reply });
          saveAiHistory(curHist);
        } catch (err) {
          botEl.textContent = `当前实时接口暂时繁忙（${err.message || '网络异常'}）。你可以稍后重试，或点击下方「高级接口设置」切换自有 Key。`;
        } finally {
          sendBtn.disabled = false;
          scrollBottom();
        }
      };

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        send();
      });

      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          send();
        }
      });

      host.querySelectorAll('#ai-starters [data-p]').forEach((btn) => {
        btn.addEventListener('click', () => send(btn.getAttribute('data-p')));
      });

      imgBtn.addEventListener('click', () => imgInp.click());
      imgInp.addEventListener('change', () => {
        const f = imgInp.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          const dataUrl = String(r.result || '');
          const parts = dataUrl.split(',');
          pendingImage = { b64: parts[1] || '', mime: f.type || 'image/jpeg', name: f.name };
          imgPrev.textContent = `已附带图片：${f.name}（发送时将一并解析）`;
          imgPrev.hidden = false;
        };
        r.readAsDataURL(f);
      });

      cfgToggle.addEventListener('click', () => {
        cfgPanel.hidden = !cfgPanel.hidden;
        scrollBottom();
      });
      host.querySelector('#ai-cfg-save')?.addEventListener('click', () => {
        saveAiConfig({
          provider: host.querySelector('#ai-cfg-prov').value,
          model: host.querySelector('#ai-cfg-model').value.trim(),
          baseUrl: host.querySelector('#ai-cfg-base').value.trim(),
          apiKey: host.querySelector('#ai-cfg-key').value.trim()
        });
        cfgPanel.hidden = true;
      });
      host.querySelector('#ai-cfg-clear')?.addEventListener('click', () => {
        saveAiHistory([]);
        msgsEl.innerHTML = '<div class="ai-msg is-bot">已清空对话记录。</div>';
      });

      scrollBottom();
      setTimeout(() => { try { inp.focus(); } catch {} }, 60);

      if (initialPrompt) {
        send(initialPrompt);
      }
    }
  });
}
