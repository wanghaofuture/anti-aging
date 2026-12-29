(function(){
  if (document.getElementById('de-ai-fab')) return;
  const CAT = window.FULL_CATALOG || [];
  const REFS = [{"id": "N1", "title": "Comparative efficacy of topical interventions for facial photoaging: a network meta-analysis", "grade": "A 级（Meta 分析）", "pathway": "光老化综合", "summary": "网络 Meta 分析横向比较多种外用抗光老化干预的疗效与安全性，为不同活性物优先级排序提供高等级循证依据。", "url": "https://pubmed.ncbi.nlm.nih.gov/40707570/"}, {"id": "N2", "title": "Cosmeceuticals for antiaging: a systematic review of safety and efficacy", "grade": "A 级（系统综述）", "pathway": "光老化综合", "summary": "系统综述评估各类功效抗衰成分的安全性与临床证据等级：视黄醇（维 A 醇）与维生素 C 获得 Grade A 推荐，补骨脂酚、生长因子等列为次级推荐。", "url": "https://pubmed.ncbi.nlm.nih.gov/38758222/"}, {"id": "N3", "title": "Cosmetic retinoid use in photoaged skin: A review of the compounds, their use and mechanisms of action", "grade": "综述（机制与阶梯）", "pathway": "维 A 衍生物", "summary": "系统梳理化妆品用维 A 衍生物（视黄醇、视黄醛、酯类）在光老化皮肤中的作用机制、稳定性痛点与渐进耐受策略。", "url": "https://pubmed.ncbi.nlm.nih.gov/39128883/"}, {"id": "N4", "title": "The Clinical Efficacy and Tolerability of a Novel Retinaldehyde Serum with Firming Peptides", "grade": "B 级（临床试验）", "pathway": "维 A 衍生物", "summary": "临床试验验证含紧致胜肽与神经酰胺的视黄醛精华在改善细纹、色沉、肤质与毛孔方面的有效性，斑贴测试未见致敏刺激。", "url": "https://pubmed.ncbi.nlm.nih.gov/39496127/"}, {"id": "N5", "title": "Silybum marianum Extract: A Highly Effective Natural Alternative to Retinoids Without Side Effects", "grade": "B 级（对照试验）", "pathway": "维 A 衍生物", "summary": "57 人 56 天对照试验比较水飞蓟提取物、补骨脂酚与视黄醇：水飞蓟组额纹数量下降 21%、周长减少 17%，且 0% 报告不适（视黄醇组 43%）。", "url": "https://pubmed.ncbi.nlm.nih.gov/39692756/"}, {"id": "N6", "title": "Evaluation of the protection of sunscreen products against long wavelength UVA1 and visible light", "grade": "B 级（人体对照）", "pathway": "抗氧化与防晒", "summary": "12 名受试者照射对照显示，含氧化铁与抗氧化剂的润色防晒对长波 UVA1+可见光诱导的红斑与色沉防护明显优于非润色防晒。", "url": "https://pubmed.ncbi.nlm.nih.gov/38069506/"}, {"id": "N7", "title": "Niacinamide and its impact on stratum corneum hydration and structure", "grade": "机制研究", "pathway": "胜肽与屏障", "summary": "从 X 射线衍射与水分吸附角度证实烟酰胺会与角蛋白发生独特相互作用、在干燥环境下扩张角蛋白间距以提升角质水合，而非传统剥脱。", "url": "https://pubmed.ncbi.nlm.nih.gov/39929949/"}, {"id": "N8", "title": "Topically applied GHK as an anti-wrinkle peptide: Advantages, problems and prospective", "grade": "综述（透皮评估）", "pathway": "胜肽与屏障", "summary": "全面评估外用 GHK-Cu（蓝铜胜肽）与棕榈酰 GHK 的抗皱优势、稳定性挑战及促渗技术对实际生物利用度的提升路径。", "url": "https://pubmed.ncbi.nlm.nih.gov/39963574/"}];
  const CFG_KEY = 'de_ai_live_cfg';

  function loadCfg(){
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch(e){ return {}; }
  }
  function saveCfg(c){
    try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch(e){}
  }
  function cfgLabel(){
    const c = loadCfg();
    if (c.apiKey && c.provider === 'gemini') return '大模型已连接 · Gemini + PubMed';
    if (c.apiKey && c.provider === 'openai') return '大模型已连接 · OpenAI 兼容 + PubMed';
    return 'Gemini AI 联网已就绪 · 免配置';
  }

  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const ctxPrompts = [];
  if (page.includes('skinceuticals')) ctxPrompts.push('联网查修丽可/维C最新研究', '修丽可CEF平替');
  else if (page.includes('hr')) ctxPrompts.push('黑绷带平替', '联网查玻色因研究');
  else if (page.includes('medik8')) ctxPrompts.push('联网查视黄醛最新文献', '视黄醛怎么建立耐受');
  else if (page.includes('dupes')) ctxPrompts.push('黑绷带平替', 'CEF平替', '联网查补骨脂酚研究');
  else if (page.includes('evidence')) ctxPrompts.push('联网查光老化最新文献', '2025最新A级证据');
  else ctxPrompts.push('联网查视黄醛最新文献', '敏感肌预算400方案', '早C晚A冲突吗', '修丽可CEF平替');

  const fab = document.createElement('button');
  fab.id = 'de-ai-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', '打开联网 AI 抗老助手');
  fab.innerHTML = '<span class="ai-dot"></span><span>AI 抗老助手</span>';

  const drawer = document.createElement('aside');
  drawer.id = 'de-ai-drawer';
  drawer.setAttribute('aria-label', '联网 AI 抗老助手对话窗口');
  drawer.innerHTML = `
    <div class="ai-hd">
      <div><strong>循证 AI 抗老助手</strong><span id="deAiSub">${cfgLabel()}</span></div>
      <div class="ai-hd-actions">
        <button type="button" class="ai-gear" id="deAiClear" title="清空上下文重新聊">清空</button>
        <button type="button" class="ai-gear" id="deAiGear">⚙ 联网/API</button>
        <button type="button" class="ai-close" id="deAiClose" aria-label="关闭">×</button>
      </div>
    </div>
    <div class="ai-cfg" id="deAiCfg">
      <div style="font-weight:700;color:#000;margin-bottom:4px;">可选：接入你自己的大模型（Key 仅存本地浏览器，绝不上传 GitHub）</div>
      <label for="aiProv">接口类型</label>
      <select id="aiProv">
        <option value="none">默认免费（本地引擎 + 实时 PubMed 联网）</option>
        <option value="gemini">Google Gemini API（自带 Key）</option>
        <option value="openai">OpenAI 兼容接口（自带 Key）</option>
      </select>
      <label for="aiModel">模型名（可选）</label>
      <input type="text" id="aiModel" placeholder="如 gemini-3.8-flash 或 gpt-4o-mini">
      <label for="aiBase">自定义 Base URL（仅 OpenAI 兼容需要）</label>
      <input type="text" id="aiBase" placeholder="https://api.openai.com/v1">
      <label for="aiKey">API Key（仅保存在你的设备）</label>
      <input type="password" id="aiKey" placeholder="留空则使用默认免费联网 PubMed 模式">
      <div class="ai-cfg-row">
        <button type="button" class="ai-cfg-btn" id="aiCfgSave">保存设置</button>
        <button type="button" class="ai-cfg-btn ghost" id="aiCfgClear">清除 Key</button>
      </div>
      <div class="ai-status-line" id="aiCfgStatus">当前：无需任何 Key 即可直接实时检索 PubMed 医学文献。</div>
    </div>
    <div class="ai-msgs" id="deAiMsgs">
      <div class="ai-msg bot">你好！我已升级为<strong>联网 + 本地混合 AI 助手</strong>：<br>· 输入「<strong>联网查视黄醛 / 烟酰胺 / 补骨脂酚</strong>」→ 实时直连 <strong>PubMed 官方医学数据库</strong>拉取最新论文。<br>· 也可问「敏感肌预算400方案」「黑绷带平替」「早C晚A冲突吗」。<br>· 点右上角「<strong>⚙ 联网/API</strong>」可随时接入你自己的 Gemini / OpenAI 大模型。</div>
    </div>
    <div class="ai-chips" id="deAiChips">${ctxPrompts.slice(0,4).map(t => `<button type="button" class="ai-chip">${t}</button>`).join('')}</div>
    <form class="ai-form" id="deAiForm">
      <input type="text" id="deAiInput" placeholder="联网查最新文献、问冲突、找平替或配方案…" autocomplete="off">
      <button type="submit">分析</button>
    </form>
  `;
  document.body.appendChild(fab);
  document.body.appendChild(drawer);

  const msgs = document.getElementById('deAiMsgs');
  const inp = document.getElementById('deAiInput');
  const form = document.getElementById('deAiForm');
  const cfgBox = document.getElementById('deAiCfg');
  const subEl = document.getElementById('deAiSub');

  // Populate config UI
  function syncCfgUI(){
    const c = loadCfg();
    document.getElementById('aiProv').value = c.provider || 'none';
    document.getElementById('aiModel').value = c.model || '';
    document.getElementById('aiBase').value = c.baseUrl || '';
    document.getElementById('aiKey').value = c.apiKey || '';
    subEl.textContent = cfgLabel();
  }
  syncCfgUI();

  document.getElementById('deAiGear').addEventListener('click', () => cfgBox.classList.toggle('is-open'));
  document.getElementById('aiCfgSave').addEventListener('click', () => {
    const cfg = {
      provider: document.getElementById('aiProv').value,
      model: document.getElementById('aiModel').value.trim(),
      baseUrl: document.getElementById('aiBase').value.trim(),
      apiKey: document.getElementById('aiKey').value.trim()
    };
    saveCfg(cfg);
    subEl.textContent = cfgLabel();
    const okMsg = cfg.apiKey ? '✓ 设置已保存至本机浏览器，现在可以直接开始对话。' : '✓ 已切换为默认免费联网模式，现在可以直接开始对话。';
    document.getElementById('aiCfgStatus').textContent = okMsg;
    cfgBox.classList.remove('is-open');
    addMsg(okMsg, 'bot');
    setTimeout(() => { try { input.focus(); } catch(e){} }, 60);
  });
  document.getElementById('aiCfgClear').addEventListener('click', () => {
    saveCfg({});
    syncCfgUI();
    document.getElementById('aiCfgStatus').textContent = '已清除本机 API Key，恢复默认免费联网模式。';
  });

  function num(v){ return (typeof v === 'number' && !isNaN(v)) ? v : null; }
  function esc(s){ return String(s||'').replace(/[<>&]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])); }
  function addMsg(html, who){
    const d = document.createElement('div');
    d.className = 'ai-msg ' + who;
    d.innerHTML = html;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }
  function card(p){
    const lk = p.brandFile ? ` · <a href="./${p.brandFile}">档案→</a>` : '';
    return `<div class="ai-mini-card"><strong>${p.brand} · ${p.name}</strong><br>${p.unit}（约 ¥${p.monthly_cost}/月）· <strong>${num(p.score)!==null ? p.score+'分' : '延伸'}</strong>${lk}</div>`;
  }

  // Live PubMed E-utilities search (free, official NIH CORS endpoint)
  function mapPubmedTerm(q){
    if (/视黄醛|a醛/.test(q)) return 'retinaldehyde photoaging skin';
    if (/视黄醇|维a|a醇/.test(q)) return 'topical retinol photoaging clinical trial';
    if (/蓝铜|ghk/.test(q)) return 'GHK-Cu copper peptide skin aging';
    if (/玻色因|pro-xylane/.test(q)) return 'proxylane hydroxypropyl tetrahydropyrantriol skin';
    if (/补骨脂酚|bakuchiol/.test(q)) return 'bakuchiol retinol skin aging';
    if (/烟酰胺|niacinamide/.test(q)) return 'niacinamide skin barrier aging';
    if (/维c|左旋c|ascorbic/.test(q)) return 'topical vitamin C photoaging ferulic';
    if (/防晒|可见光|润色/.test(q)) return 'tinted sunscreen visible light pigmentation';
    if (/胜肽|peptide/.test(q)) return 'topical peptides anti-aging clinical';
    if (/光老化|抗老|抗衰/.test(q)) return 'facial photoaging topical meta-analysis';
    return q.replace(/联网|查|搜索|一下|最新|研究|文献|论文/g, '').trim() + ' skin aging';
  }

  async function fetchPubMed(rawQ){
    const term = mapPubmedTerm(rawQ);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const sUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=3&sort=pub+date&term=${encodeURIComponent(term)}`;
      const sr = await fetch(sUrl, { signal: ctrl.signal });
      const sj = await sr.json();
      const ids = (sj.esearchresult && sj.esearchresult.idlist) || [];
      if (!ids.length) return null;
      const sumUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`;
      const mr = await fetch(sumUrl, { signal: ctrl.signal });
      const mj = await mr.json();
      clearTimeout(timer);
      const out = ids.map(id => mj.result && mj.result[id]).filter(Boolean);
      return out.length ? { term, items: out } : null;
    } catch(e) {
      clearTimeout(timer);
      return null;
    }
  }

  // Optional BYOK LLM call with local catalog RAG context
  // 多轮对话上下文记忆（sessionStorage 跨页连贯，仅存当前浏览器会话）
  var HIST_KEY = 'de_ai_hist_v1';
  function loadHist(){
    try { var arr = JSON.parse(sessionStorage.getItem(HIST_KEY) || '[]'); return Array.isArray(arr) ? arr.slice(-8) : []; } catch(e){ return []; }
  }
  function pushHist(role, text){
    var arr = loadHist();
    var clean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260);
    if (!clean) return;
    arr.push({ role: role, text: clean });
    try { sessionStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(-8))); } catch(e){}
  }
  function formatHist(){
    var arr = loadHist();
    if (!arr.length) return '';
    return '【最近对话记录（请自然衔接上下文）】\n' + arr.map(function(m){ return (m.role === 'user' ? '用户：' : '你：') + m.text; }).join('\n') + '\n\n';
  }
  var PERSONA_V15 = "【对话人设与语气】你是「循证肌研所」的 AI 助手，说话像懂行又随性自然的朋友。请务必结合下方【最近对话记录】里的上下文自然续聊，少用死板教科书腔，多用大白话。【话题跟随铁律】当用户明显在闲聊或聊非护肤话题时，直接顺着用户的话题自然聊天解答，绝对不要强行扯回护肤、成分或产品，除非用户自己主动聊回护肤。仅在真正讨论护肤成分、价格或孕哺/敏红/处方药问题时保持严谨客观，绝不瞎编、不做医疗诊断。";
  async function callLLM(userText, cfg){
    const _ql = String(userText || '').toLowerCase();
    const _terms = [...new Set(_ql.split(/[\s,，。？?！!、/]+/).filter(w => w.length >= 2))];
    const _rag = CAT.map(p => {
      const h = `${p.brand||''} ${p.name||''} ${p.actives||''} ${p.slot||''}`.toLowerCase();
      let sc = 0; _terms.forEach(w => { if (h.includes(w)) sc += 2; });
      return { p, sc };
    }).sort((a,b) => (b.sc - a.sc) || ((b.p.score||0) - (a.p.score||0))).slice(0, 8).map(x => x.p);
    let _sctx = '';
    try {
      const sh = JSON.parse(localStorage.getItem('de_skin_history_v1') || '[]');
      if (Array.isArray(sh) && sh.length && sh[0]) {
        const l = sh[0];
        _sctx = `【最近一次光学测肤（${l.dt || '近期'}）】红度 ${l.red ?? l.redScore ?? '-'}/100，暗沉 ${l.dull ?? l.dullScore ?? '-'}/100，油光 ${l.oil ?? l.oilScore ?? '-'}/100，纹理 ${l.tex ?? l.texScore ?? '-'}/100。\n\n`;
      }
    } catch(e) {}
    const _pctx = (window.DEProfile && DEProfile.contextText()) ? ('【用户肤况与在用档案】\n' + DEProfile.contextText() + '\n\n') : '';
    const sample = _rag.map(p => `${p.brand} ${p.name} | ${p.unit} | ¥${p.monthly_cost}/月 | ${p.score||'-'}分 | ${p.actives}`).join('\n');
    const sys = `${PERSONA_V15}\n\n${formatHist()}${_pctx}${_sctx}可参考以下站内高相关真实数据：\n${sample}`;
    if (cfg.provider === 'gemini') {
      const model = cfg.model || 'gemini-3.8-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: sys + '\n\n用户问题：' + userText }] }] })
      });
      const j = await r.json();
      const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!txt) throw new Error(j?.error?.message || 'Gemini 返回异常');
      return txt;
    } else if (cfg.provider === 'openai') {
      const base = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
      const model = cfg.model || 'gpt-4o-mini';
      const r = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, { role: 'user', content: userText }] })
      });
      const j = await r.json();
      const txt = j?.choices?.[0]?.message?.content;
      if (!txt) throw new Error(j?.error?.message || '接口返回异常');
      return txt;
    }
    throw new Error('未启用大模型');
  }

  function localAnswer(raw){
    const ql = raw.trim().toLowerCase();
    if (/冲突|一起涂|叠加|早c晚a|蓝铜|果酸|水杨酸/.test(ql)) {
      if (/蓝铜|ghk/.test(ql)) return '<strong>成分冲突判决：蓝铜胜肽避免与强酸 / 原型维 C 同层叠涂。</strong><br>低 pH 环境会让蓝铜胜肽解离失活。建议：早间维 C，晚间蓝铜胜肽。<br><a href="./ingredients.html">查看完整配方冲突表 →</a>';
      if (/早c晚a|维c.*维a|维a.*维c/.test(ql)) return '<strong>早 C 晚 A 黄金法则：可以搭配，但必须分时段。</strong><br>早间抗氧化 + 足量防晒；夜间维 A 从每周 2 晚低频起步建立耐受。<br><a href="./ingredients.html">进入冲突检测器 →</a>';
      return '<strong>猛药叠加风险提示：</strong>高浓度酸类与高阶维 A 不要同晚叠加，建议错开日期使用。<br><a href="./ingredients.html">查看分时排班 →</a>';
    }
    if (/耐受|爆皮|脱皮|泛红/.test(ql)) {
      return '<strong>维 A 建立耐受 3 步法：</strong><br>1. 前 2 周每周 2 晚（三明治夹心法）。<br>2. 无刺痛泛红再升至隔晚一次。<br>3. 出现泛红立刻停用 5–7 天只做修护。<br><a href="./tools.html#quiz">定制耐受周期 →</a>';
    }
    if (/平替|省钱|值不值|替代/.test(ql)) {
      let target = null;
      if (/黑绷带/.test(ql)) target = CAT.find(p => p.name.includes('黑绷带晚霜'));
      else if (/cef|修丽可/.test(ql)) target = CAT.find(p => p.name.includes('CEF'));
      else if (/rich|丰盈/.test(ql)) target = CAT.find(p => p.name.includes('Rich Cream'));
      else if (/奇迹|海蓝/.test(ql)) target = CAT.find(p => p.name.includes('奇迹晚霜'));
      if (target) {
        const tags = new Set(target.tags || []);
        const dupes = CAT.filter(p => p.id !== target.id && num(p.monthly_cost) && p.monthly_cost < target.monthly_cost * 0.85 && num(p.score) >= 7.0 && (p.tags||[]).some(t => tags.has(t)))
          .sort((a,b) => (target.monthly_cost - b.monthly_cost) - (target.monthly_cost - a.monthly_cost)).slice(0, 2);
        const saveMax = dupes[0] ? Math.round((target.monthly_cost - dupes[0].monthly_cost) * 12) : 0;
        return `<strong>目标：</strong>${target.brand} ${target.name}（¥${target.monthly_cost}/月 · ${target.score}分）。<br><strong>同路径平替（最高年省约 ¥${saveMax.toLocaleString()}）：</strong>` + dupes.map(card).join('') + '<br><a href="./dupes.html">打开全库平替引擎 →</a>';
      }
      return '打开「智能省钱平替引擎」，任选 137 款贵价单品即可算出年省金额：<br><a href="./dupes.html">立即打开 →</a>';
    }
    const bm = ql.match(/(\d{3,4})/);
    const bud = bm ? parseInt(bm[1], 10) : null;
    const isSens = /敏感|泛红|脆弱|新手/.test(ql);
    const wantWrinkle = /纹|松弛|紧致|垮|初老/.test(ql);
    const wantGlow = /暗沉|亮|白|熬夜|黄/.test(ql);
    if (bud || isSens || wantWrinkle || wantGlow || /方案|推荐|怎么搭|预算/.test(ql)) {
      const cap = bud || 600;
      const amTag = wantWrinkle ? '胜肽' : (isSens ? '屏障' : '抗氧化');
      const pmTag = isSens ? '屏障' : '维 A';
      const pick = (t, maxC) => CAT.filter(p => num(p.monthly_cost) && p.monthly_cost <= maxC && num(p.score) && (p.tags||[]).some(x => x.includes(t)))
        .sort((a,b) => b.score - a.score || a.monthly_cost - b.monthly_cost)[0];
      const am = pick(amTag, Math.round(cap * 0.45));
      const pm = pick(pmTag, Math.round(cap * 0.55));
      const tot = (am ? am.monthly_cost : 0) + (pm ? pm.monthly_cost : 0);
      return `<strong>已匹配：</strong>${isSens?'温和优先':'效能优先'} · 预算上限 ¥${cap}/月` +
        (am ? '<br><strong>早间（AM）：</strong>' + card(am) : '') +
        (pm ? '<br><strong>夜间（PM）：</strong>' + card(pm) : '') +
        `<div style="margin-top:6px;font-size:12px;color:#57068C;font-weight:700;">估算总月耗 ¥${tot}/月 · 日间务必配合广谱防晒</div>`;
    }
    if (/证据|文献|pubmed|grade|meta|研究/.test(ql)) {
      return '<strong>本地分级库精选：</strong>' + REFS.slice(0,2).map(r => `<div class="ai-mini-card"><strong>[${r.grade}]</strong> ${r.summary}<br><a href="${r.url}" target="_blank" rel="noopener noreferrer">PubMed 原文 →</a></div>`).join('') + '<br><a href="./evidence.html">查看全部 分级文献 →</a>';
    }
    const hits = CAT.filter(p => `${p.brand} ${p.name} ${p.actives} ${p.use}`.toLowerCase().includes(ql)).slice(0, 3);
    if (hits.length) return `<strong>在 137 款真实单品中找到 ${hits.length} 项：</strong>` + hits.map(card).join('');
    return '你可以试着问我：<br>·「<strong>联网查视黄醛最新文献</strong>」<br>·「敏感肌预算500方案」<br>·「黑绷带平替」或「早C晚A冲突吗」';
  }

  
  // Automatic external multi-source search fallback (no key needed, runs in browser)
  async function autoExternalSearch(rawQ){
    const cleanQ = rawQ.replace(/联网|查|搜索|一下|帮我|请问|什么是|怎么样|好用吗/g, '').trim() || rawQ;
    const tasks = [];

    // (1) PubMed E-utilities
    tasks.push((async () => {
      const term = mapPubmedTerm(rawQ);
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
      try {
        const sr = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=2&sort=pub+date&term=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const sj = await sr.json();
        const ids = (sj.esearchresult && sj.esearchresult.idlist) || [];
        if (!ids.length) return [];
        const mr = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`, { signal: ctrl.signal });
        const mj = await mr.json();
        clearTimeout(t);
        return ids.map(id => mj.result && mj.result[id]).filter(Boolean).map(it => ({
          src: 'PubMed 医学文献', title: it.title, meta: `${it.source || ''} · ${it.pubdate || ''}`,
          url: `https://pubmed.ncbi.nlm.nih.gov/${it.uid}/`
        }));
      } catch(e){ clearTimeout(t); return []; }
    })());

    // (2) OpenBeautyFacts global cosmetics/INCI DB
    tasks.push((async () => {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
      try {
        const r = await fetch(`https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(cleanQ)}&search_simple=1&action=process&json=1&page_size=2`, { signal: ctrl.signal });
        const j = await r.json();
        clearTimeout(t);
        return (j.products || []).slice(0, 2).filter(p => p.product_name).map(p => ({
          src: 'OpenBeautyFacts 全球成分库',
          title: (p.brands ? p.brands + ' · ' : '') + p.product_name,
          meta: p.ingredients_text ? ('成分摘录：' + p.ingredients_text.slice(0, 70) + '…') : '点击查看完整 INCI',
          url: p.url || `https://world.openbeautyfacts.org/product/${p.code || ''}`
        }));
      } catch(e){ clearTimeout(t); return []; }
    })());

    // (3) Wikipedia (zh) summary
    tasks.push((async () => {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
      try {
        const r = await fetch(`https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&utf8=&format=json&origin=*&srlimit=1`, { signal: ctrl.signal });
        const j = await r.json();
        clearTimeout(t);
        const hit = (j.query && j.query.search || [])[0];
        if (!hit) return [];
        const plain = (hit.snippet || '').replace(/<[^>]+>/g, '');
        return [{ src: '维基百科', title: hit.title, meta: plain, url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(hit.title)}` }];
      } catch(e){ clearTimeout(t); return []; }
    })());

    const res = await Promise.all(tasks);
    return res.flat();
  }

  async function submit(text){
    const t = text.trim();
    if (!t) return;
    addMsg(esc(t), 'usr');
    if (typeof pushHist === 'function') pushHist('user', t);
    inp.value = '';
    const cfg = loadCfg();

    // 1. If user explicitly asks for live web/PubMed research
    if (/联网|实时查|pubmed|最新文献|最新研究/.test(t.toLowerCase())) {
      const waitEl = addMsg('正在实时连接 PubMed 官方数据库检索…', 'bot');
      const live = await fetchPubMed(t);
      if (live) {
        waitEl.innerHTML = `<strong>PubMed 实时检索结果</strong><span class="ai-net-badge">LIVE</span><div style="font-size:11.5px;color:#6D6D6D;margin:2px 0 6px;">检索词：${esc(live.term)}</div>` +
          live.items.map(it => `<div class="ai-mini-card"><strong>${esc(it.title)}</strong><br><span style="color:#6D6D6D;">${esc(it.source)} · ${esc(it.pubdate)}</span><br><a href="https://pubmed.ncbi.nlm.nih.gov/${it.uid}/" target="_blank" rel="noopener noreferrer">打开 PubMed 原文（PMID ${it.uid}） →</a></div>`).join('');
      } else {
        waitEl.innerHTML = '当前网络环境暂时未能直连 PubMed（可能是防火墙或超时），已自动回退至站内分级库：<br>' + localAnswer('证据');
      }
      msgs.scrollTop = msgs.scrollHeight;
      return;
    }

    // 2. If user configured their own LLM API key (BYOK)
    if (cfg.apiKey && cfg.provider && cfg.provider !== 'none') {
      const waitEl = addMsg('正在连接你配置的大模型思考中…', 'bot');
      try {
        const reply = await callLLM(t, cfg);
        waitEl.innerHTML = `<span class="ai-net-badge">${cfg.provider.toUpperCase()} LIVE</span><div style="margin-top:4px;white-space:pre-wrap;">${esc(reply)}</div>`;
        if (typeof pushHist === 'function') pushHist('assistant', reply);
      } catch(err) {
        waitEl.innerHTML = `<strong>大模型调用失败：</strong>${esc(err.message)}<br><span style="font-size:12px;color:#6D6D6D;">已自动回退到本地引擎：</span><br>` + localAnswer(t);
      }
      msgs.scrollTop = msgs.scrollHeight;
      return;
    }

    // 2.5 Default zero-config server-side Gemini proxy (API key safely hidden on Cloudflare)
    const PROXY_ENDPOINT = 'https://anti-aging-proxy.netlify.app/.netlify/functions/gemini';
    if (PROXY_ENDPOINT) {
      const waitEl = addMsg('护肤搭子正在检索站内单品、文献和你的肤况档案…', 'bot');
      const ctrl = new AbortController();
      const tmr = setTimeout(() => ctrl.abort(), 18000);
      try {
        // 1) 轻量本地 RAG：从 137 款真实单品库里按关键词 + 中文二字词打分检索 Top 8
        const ql = t.toLowerCase();
        const terms = [];
        ql.split(/[\s,，。？?！!、/]+/).forEach(w => { if (w.length >= 2) terms.push(w); });
        const zh = ql.replace(/[^\u4e00-\u9fa5]/g, '');
        for (let i = 0; i < zh.length - 1; i++) terms.push(zh.slice(i, i + 2));
        const uniqTerms = [...new Set(terms)].slice(0, 24);
        const scoredCat = CAT.map(p => {
          const hay = `${p.brand||''} ${p.name||''} ${p.series||''} ${p.actives||''} ${p.slot||''} ${(p.tags||[]).join(' ')}`.toLowerCase();
          let s = 0;
          uniqTerms.forEach(w => { if (hay.includes(w)) s += (w.length >= 3 ? 3 : 2); });
          if (ql.includes('维a') || ql.includes('a醇') || ql.includes('a醛')) { if (/retinol|retinal|维\s*a|a醇|a醛|补骨脂/.test(hay)) s += 4; }
          if (ql.includes('维c') || ql.includes('早c') || ql.includes('抗氧')) { if (/ascorbic|维\s*c|抗氧|麦角硫因|阿魏/.test(hay)) s += 4; }
          if (ql.includes('防晒')) { if (/spf|防晒|sun/.test(hay)) s += 5; }
          if (ql.includes('修护') || ql.includes('敏') || ql.includes('泛红')) { if (/修护|屏障|积雪草|神经酰胺|b5|泛红|玻色因/.test(hay)) s += 4; }
          if (ql.includes('胜肽') || ql.includes('蓝铜') || ql.includes('抗老')) { if (/肽|peptide|玻色因/.test(hay)) s += 3; }
          if (ql.includes('平替') || ql.includes('省钱') || ql.includes('性价比')) { if ((p.monthly_cost||999) <= 220) s += 3; }
          return { p, s };
        }).sort((a, b) => (b.s - a.s) || ((b.p.score||0) - (a.p.score||0)));
        const topRag = scoredCat.slice(0, 8).map(x => x.p);

        // 2) 轻量文献 RAG（按会话缓存 data/refs.json）
        let refCtx = '';
        try {
          let refs = null;
          const cached = sessionStorage.getItem('de_refs_cache_v1');
          if (cached) { refs = JSON.parse(cached); }
          else {
            const rr = await fetch('./data/refs.json?d=' + new Date().toISOString().slice(0, 10)).catch(() => null);
            if (rr && rr.ok) {
              const rj = await rr.json();
              refs = Array.isArray(rj) ? rj : (rj.refs || rj.items || []);
              sessionStorage.setItem('de_refs_cache_v1', JSON.stringify(refs.slice(0, 80)));
            }
          }
          if (Array.isArray(refs) && refs.length) {
            const matchedRefs = refs.map(r => {
              const rh = `${r.title||''} ${r.pathway||''} ${r.grade||''} ${r.takeaway||r.summary||''}`.toLowerCase();
              let rs = 0;
              uniqTerms.forEach(w => { if (rh.includes(w)) rs += 2; });
              return { r, rs };
            }).filter(x => x.rs > 0).sort((a, b) => b.rs - a.rs).slice(0, 3);
            if (matchedRefs.length) {
              refCtx = '【匹配站内文献】\n' + matchedRefs.map(x => `- ${x.r.title || x.r.id}（${x.r.grade || '文献'}）`).join('\n') + '\n\n';
            }
          }
        } catch(e) {}

        // 3) 读取最近一次 AI 五区光学测肤历史趋势（仅数值，无照片）
        let skinCtx = '';
        try {
          const sh = JSON.parse(localStorage.getItem('de_skin_history_v1') || '[]');
          if (Array.isArray(sh) && sh.length) {
            const lat = sh[0];
            const prev = sh.length > 1 ? sh[1] : null;
            const gv = (o, k1, k2) => (o && typeof o[k1] === 'number') ? o[k1] : ((o && typeof o[k2] === 'number') ? o[k2] : null);
            const dlt = (k1, k2) => {
              const a = gv(lat, k1, k2), b = gv(prev, k1, k2);
              if (a === null || b === null) return '';
              const d = Math.round(a - b);
              return d === 0 ? '(持平)' : (d > 0 ? `(较上次+${d})` : `(较上次${d})`);
            };
            const lv = (k1, k2) => { const v = gv(lat, k1, k2); return v === null ? '-' : v; };
            skinCtx = `【用户最近一次本地光学测肤数值（${lat.dt || lat.date || '近期'}）】\n`
              + `红度趋势：${lv('red','redScore')}/100${dlt('red','redScore')}；暗沉指数：${lv('dull','dullScore')}/100${dlt('dull','dullScore')}；油光反射：${lv('oil','oilScore')}/100${dlt('oil','oilScore')}；纹理梯度：${lv('tex','texScore')}/100${dlt('tex','texScore')}；对称度：${lv('sym','symScore')}/100\n\n`;
          }
        } catch(e) {}

        const profCtx = (window.DEProfile && DEProfile.contextText()) ? ('【用户肤况与在用档案】\n' + DEProfile.contextText() + '\n\n') : '';
        const histCtx = (typeof formatHist === 'function') ? formatHist() : '';
        const ragText = topRag.map(p => `${p.brand} ${p.name} | ${p.unit} | ¥${p.monthly_cost}/月 | ${p.score||'-'}分 | ${p.actives}`).join('\n');
        const ctxStr = (typeof PERSONA_V15 !== 'undefined' ? PERSONA_V15 + '\n\n' : '')
          + '【引用约束】只优先推荐下方检索到的站内单品和真实价格，不要编造价格或文献标题。\n\n'
          + histCtx + profCtx + skinCtx + refCtx
          + '【站内高相关单品检索结果】\n' + ragText;

        const pr = await fetch(PROXY_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ prompt: t, context: ctxStr }),
          signal: ctrl.signal
        });
        clearTimeout(tmr);
        const pj = await pr.json();
        if (pj && pj.reply) {
          const replyText = pj.reply.trim();
          if (typeof pushHist === 'function') pushHist('assistant', replyText);
          // 4) 生成站内可执行动作卡片（Agent Action Cards）
          const mentioned = topRag.filter(p => {
            const nm = String(p.name || '').toLowerCase();
            return replyText.toLowerCase().includes(nm.slice(0, Math.min(6, nm.length))) || replyText.includes(p.brand);
          }).slice(0, 3);
          const actionPool = mentioned.length ? mentioned : (/(推荐|买|选|哪款|搭配|平替|值不值)/.test(t) ? topRag.slice(0, 2) : []);
          let actionsHtml = '';
          if (actionPool.length || /(对比|比较|文献|研究|证据|防晒|早c|晚a|护肤柜)/.test(t + replyText)) {
            const btns = [];
            actionPool.forEach(p => {
              const sid = esc(p.id || (p.brand + '_' + p.name));
              const sbrand = esc(p.brand || '');
              const sname = esc(p.name || '');
              const sshort = sname.length > 10 ? sname.slice(0, 10) + '…' : sname;
              const sfile = esc(p.brandFile || 'brands.html');
              btns.push(`<button type="button" class="de-act-btn de-act-add" data-id="${sid}" data-brand="${sbrand}" data-name="${sname}" data-slot="${esc(p.slot||'')}" data-actives="${esc(p.actives||'')}" data-monthly="${esc(String(p.monthly_cost||0))}">+ 入柜：${sshort}</button>`);
              if (p.brandFile) btns.push(`<a class="de-act-btn" href="./${sfile}">${sbrand} →</a>`);
            });
            if (/(对比|比较|平替|预算|方案|挑)/.test(t + replyText)) {
              btns.push(`<a class="de-act-btn" href="./tools.html">去决策工具对比 →</a>`);
            }
            if (/(文献|研究|临床|pubmed|证据|meta|rct)/i.test(t + replyText)) {
              btns.push(`<a class="de-act-btn" href="./evidence.html">查循证文献库 →</a>`);
            }
            if (btns.length) {
              actionsHtml = `<div class="de-ai-actions" style="margin-top:8px;padding-top:8px;border-top:1px solid #D6D6D6;display:flex;flex-wrap:wrap;gap:6px;">${btns.slice(0, 6).join('')}</div>`;
            }
          }
          waitEl.innerHTML = `<span class="ai-net-badge">GEMINI LIVE</span><div style="margin-top:4px;white-space:pre-wrap;">${esc(replyText)}</div>${actionsHtml}`;
          // Bind +入柜 buttons directly to de_my_shelf_v1
          waitEl.querySelectorAll('.de-act-add').forEach(btn => {
            btn.addEventListener('click', function(){
              try {
                const key = 'de_my_shelf_v1';
                const arr = JSON.parse(localStorage.getItem(key) || '[]');
                const id = btn.getAttribute('data-id');
                if (arr.some(x => x.id === id)) {
                  btn.textContent = '✓ 已在护肤柜';
                  btn.disabled = true;
                  return;
                }
                arr.push({
                  id,
                  brand: btn.getAttribute('data-brand'),
                  name: btn.getAttribute('data-name'),
                  slot: btn.getAttribute('data-slot'),
                  actives: btn.getAttribute('data-actives'),
                  monthly_cost: Number(btn.getAttribute('data-monthly')) || 0,
                  status: 'active',
                  added_at: new Date().toISOString().slice(0, 10)
                });
                localStorage.setItem(key, JSON.stringify(arr));
                btn.textContent = '✓ 已加入护肤柜';
                btn.disabled = true;
                btn.style.background = '#57068C';
                btn.style.color = '#FFFFFF';
              } catch(e) { btn.textContent = '保存失败'; }
            });
          });
          msgs.scrollTop = msgs.scrollHeight;
          return;
        }
        waitEl.remove();
      } catch(err) {
        clearTimeout(tmr);
        waitEl.remove();
      }
    }

    // 3. Local engine first; if not matched locally, AUTOMATICALLY search external web APIs
    const localReply = localAnswer(t);
    const isMiss = localReply.includes('你可以试着问我：');
    if (!isMiss) {
      setTimeout(() => addMsg(localReply, 'bot'), 100);
      return;
    }
    const waitEl = addMsg('站内 137 款未直接命中，正在自动联网检索 PubMed + 全球成分库 + 百科…', 'bot');
    const ext = await autoExternalSearch(t);
    if (ext.length) {
      waitEl.innerHTML = `<strong>站外多源自动检索与分析</strong><span class="ai-net-badge">AUTO LIVE</span>` +
        ext.map(it => `<div class="ai-mini-card"><div style="font-size:11px;font-weight:800;color:#57068C;">${esc(it.src)}</div><strong>${esc(it.title)}</strong><div style="color:#404040;font-size:11.5px;margin:2px 0;">${esc(it.meta)}</div><a href="${it.url}" target="_blank" rel="noopener noreferrer">查看原始来源 →</a></div>`).join('') +
        `<div style="margin-top:6px;font-size:12px;color:#333;"><strong>分析建议：</strong>以上结果实时抓取自公开学术与成分数据库；如需判断刺激风险或平替性价比，建议补充你的「肤质 + 预算」，或对照站内 <a href="./ingredients.html">配方冲突表</a> 与 <a href="./evidence.html">证据库</a> 复核。</div>`;
    } else {
      waitEl.innerHTML = '站内与公开外部接口均未返回有效匹配（可能是当前网络受限或关键词过冷门）。建议换个成分英文名或试试：<br>·「视黄醛」·「蓝铜胜肽」·「黑绷带平替」·「敏感肌预算400」';
    }
    msgs.scrollTop = msgs.scrollHeight;
  }

  fab.addEventListener('click', () => {
    drawer.classList.toggle('is-open');
    if (drawer.classList.contains('is-open')) inp.focus();
  });
  /* v16-restore-chat-ui: 跨页自动还原上次聊天记录气泡 */
  (function restoreChatUI(){
    if (typeof loadHist !== 'function') return;
    var prev = loadHist();
    if (!prev.length) return;
    prev.forEach(function(m){
      var el = addMsg(esc(m.text), m.role === 'user' ? 'usr' : 'bot');
      if (el) el.style.opacity = '0.92';
    });
    var sep = document.createElement('div');
    sep.style.cssText = 'text-align:center;font-size:10.5px;color:#6D6D6D;margin:6px 0;letter-spacing:.04em;';
    sep.textContent = '— 已为你续上上一页的对话 —';
    msgs.appendChild(sep);
    msgs.scrollTop = msgs.scrollHeight;
  })();
  document.getElementById('deAiClose').addEventListener('click', () => drawer.classList.remove('is-open'));
  var clrBtn = document.getElementById('deAiClear'); if (clrBtn) clrBtn.addEventListener('click', function(){ try{sessionStorage.removeItem('de_ai_hist_v1');}catch(e){} msgs.innerHTML = ''; addMsg('记忆已清空，重新开聊～有啥护肤纠结尽管丢过来！', 'bot'); });
  form.addEventListener('submit', e => { e.preventDefault(); submit(inp.value); });
  drawer.querySelectorAll('.ai-chip').forEach(c => c.addEventListener('click', () => submit(c.textContent)));
})();
