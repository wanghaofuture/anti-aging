/* de_v21_shared.js — 全站共享智能体与效率层（抽离自 32 个 HTML，单点维护 + 浏览器缓存） */
(function(){
  if (window._deSharedV22Init) return;
  window._deSharedV22Init = true;
  var PROXY = 'https://anti-aging-proxy.netlify.app/.netlify/functions/gemini';
  var BACKUP_KEYS = ['de_my_shelf_v1','de_user_profile_v1','de_skin_history_v1','de_cycle_log_v1'];

  function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  // 1) 主动提醒（打开 AI 抽屉时静默扫一眼在用护肤柜与最近测肤趋势）
  document.addEventListener('click', function(e){
    var fab = e.target && e.target.closest ? e.target.closest('#de-ai-fab') : null;
    if (!fab) return;
    setTimeout(function(){
      var msgs = document.getElementById('deAiMsgs');
      if (!msgs || msgs.querySelector('.de-proactive-nudge')) return;
      var tips = [];
      try {
        var shelf = JSON.parse(localStorage.getItem('de_my_shelf_v1') || '[]').filter(function(x){ return x.status === 'active'; });
        if (shelf.length) {
          var hay = shelf.map(function(x){ return (x.slot||'') + ' ' + (x.name||'') + ' ' + (x.actives||''); }).join(' ').toLowerCase();
          var hasSpf = /spf|防晒|sun/.test(hay);
          var hasRet = /retinol|retinal|a醇|a醛|维\s*a/.test(hay);
          var hasAcid = /果酸|水杨酸|aha|bha|乙醇酸|杏仁酸/.test(hay);
          if (hasRet && hasAcid) tips.push('我刚顺手扫了一眼你的护肤柜，维 A 和酸类都在用哦——记得错开晚上涂，别同一晚叠猛药！');
          else if (!hasSpf && shelf.length >= 2) tips.push('你的护肤柜里好像还没看到防晒？白天不涂够防晒，晚上抗老精华容易白忙活～');
        }
      } catch(err){}
      try {
        var sh = JSON.parse(localStorage.getItem('de_skin_history_v1') || '[]');
        if (sh.length >= 2) {
          var lat = sh[0], prev = sh[1];
          var lRed = (typeof lat.red === 'number') ? lat.red : lat.redScore;
          var pRed = (typeof prev.red === 'number') ? prev.red : prev.redScore;
          if (typeof lRed === 'number' && typeof pRed === 'number' && lRed - pRed >= 6) {
            tips.push('顺便提一句：你最近一次测肤红度比上次涨了 ' + Math.round(lRed - pRed) + ' 分，这几天可以先停猛药稳一下屏障。');
          }
        }
      } catch(err){}
      if (tips.length) {
        var d = document.createElement('div');
        d.className = 'de-proactive-nudge';
        d.innerHTML = '<strong>主动提醒 · </strong>' + tips[0];
        msgs.appendChild(d);
        msgs.scrollTop = msgs.scrollHeight;
      }
    }, 180);
  });

  // 2) 多模态 📷 拍成分表/瓶身 -> Gemini Vision -> 一键记入我的护肤柜（自定义）
  function compressImage(file, maxSide, quality){
    return new Promise(function(resolve, reject){
      var fr = new FileReader();
      fr.onerror = reject;
      fr.onload = function(){
        var img = new Image();
        img.onerror = reject;
        img.onload = function(){
          var w = img.width, h = img.height;
          if (Math.max(w, h) > maxSide) {
            var r = maxSide / Math.max(w, h);
            w = Math.round(w * r); h = Math.round(h * r);
          }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          var dataUrl = cv.toDataURL('image/jpeg', quality);
          resolve({ dataUrl: dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function buildVisionCtx(){
    var parts = [];
    try { if (window.DEProfile && DEProfile.contextText()) parts.push('【用户肤况与在用档案】\n' + DEProfile.contextText()); } catch(e){}
    try {
      var shelf = JSON.parse(localStorage.getItem('de_my_shelf_v1') || '[]').filter(function(x){ return x.status === 'active'; });
      if (shelf.length) parts.push('【在用护肤柜】\n' + shelf.map(function(x){ return (x.brand||'') + ' ' + (x.name||'') + '（' + (x.actives||'') + '）'; }).join('；'));
    } catch(e){}
    try {
      var sh = JSON.parse(localStorage.getItem('de_skin_history_v1') || '[]');
      if (sh.length && sh[0]) {
        var l = sh[0];
        parts.push('【最近一次光学测肤（' + (l.dt||'近期') + '）】红度 ' + (l.red ?? '-') + '/100，暗沉 ' + (l.dull ?? '-') + '/100，油光 ' + (l.oil ?? '-') + '/100，纹理 ' + (l.tex ?? '-') + '/100');
      }
    } catch(e){}
    return parts.join('\n\n');
  }
  function mountMM(){
    var form = document.getElementById('deAiForm');
    var inp = document.getElementById('deAiInput') || (form ? form.querySelector('input[type="text"], textarea') : null);
    var msgs = document.getElementById('deAiMsgs');
    if (!form || !inp || !msgs || document.getElementById('deMmBtn')) return;
    var fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.style.display = 'none'; fileInput.id = 'deMmFile';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'deMmBtn'; btn.className = 'de-mm-btn';
    var CAM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20v11H4V8z"/><circle cx="12" cy="13.2" r="3.4"/><line x1="17.4" y1="10.4" x2="17.4" y2="10.4" stroke-width="2"/></svg>';
    var WAIT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><circle cx="12" cy="12" r="7" stroke-dasharray="14 30"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.9s" repeatCount="indefinite"/></circle></svg>';
    btn.title = '拍成分表/瓶身，让 AI 扒成分看值不值'; btn.setAttribute('aria-label', '上传成分表或瓶身图片'); btn.innerHTML = CAM_SVG;
    var bar = document.createElement('div');
    bar.className = 'de-mm-bar'; bar.id = 'deMmBar'; bar.style.display = 'none';
    form.parentNode.insertBefore(bar, form);
    form.insertBefore(btn, inp);
    form.appendChild(fileInput);
    var pending = null;
    function clearPending(){ pending = null; bar.style.display = 'none'; bar.innerHTML = ''; fileInput.value = ''; btn.classList.remove('has-img'); btn.innerHTML = CAM_SVG; }
    btn.addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('change', function(){
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      btn.innerHTML = WAIT_SVG;
      compressImage(f, 1280, 0.82).then(function(res){
        pending = res; btn.innerHTML = CAM_SVG; btn.classList.add('has-img'); bar.style.display = 'flex';
        bar.innerHTML = '<img class="de-mm-thumb" src="' + res.dataUrl + '" alt="已选图片"><span>已加载图片，点发送即可启动 AI 识图分析</span><button type="button" id="deMmCancel">取消</button>';
        var cb = document.getElementById('deMmCancel'); if (cb) cb.onclick = clearPending;
        inp.focus();
      }).catch(function(){ btn.innerHTML = CAM_SVG; clearPending(); });
    });
    form.addEventListener('submit', function(e){
      if (!pending) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var shot = pending;
      var q = (inp.value || '').trim() || '帮我扒一下这张图里的成分表/产品：哪些成分真起效、哪些是概念添加？和我护肤柜里的在用产品冲不冲突？值不值得买？';
      inp.value = ''; clearPending();
      var ub = document.createElement('div'); ub.className = 'ai-msg user';
      ub.innerHTML = '<img src="' + shot.dataUrl + '" alt="成分表图片" style="max-width:140px;max-height:140px;display:block;margin-bottom:6px;border:1px solid #D6D6D6;">' + esc(q);
      msgs.appendChild(ub);
      var wb = document.createElement('div'); wb.className = 'ai-msg bot';
      wb.textContent = '正在看图扒成分 + 对照你的护肤柜，稍等几秒…';
      msgs.appendChild(wb); msgs.scrollTop = msgs.scrollHeight;
      var ctrl = new AbortController();
      var tmr = setTimeout(function(){ ctrl.abort(); }, 28000);
      fetch(PROXY, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          prompt: q + '\n（请用接地气的大白话分 3 小点回答：1. 核心起效成分 vs 凑数成分；2. 跟我的护肤柜冲不冲突；3. 省流结论：值不值/先码住还是避雷。不构成医疗诊断。并在回复最后一行严格附上结构化提取标签供前端自动填表：<<<JSON:{"name":"产品名","actives":"核心活性成分简写","slot":"修护保湿或维A抗老或抗氧维C或酸类角质或防晒防护"}>>>）',
          context: buildVisionCtx(),
          imageBase64: shot.base64,
          mimeType: shot.mimeType
        }),
        signal: ctrl.signal
      }).then(function(r){ return r.json(); }).then(function(d){
        clearTimeout(tmr);
        if (d && d.reply) {
          var rawRep = String(d.reply).trim();
          var parsedMeta = null;
          var jm = rawRep.match(/<<<JSON:(\{[\s\S]*?\})>>>/);
          if (jm) {
            try { parsedMeta = JSON.parse(jm[1]); } catch(pe){}
            rawRep = rawRep.replace(jm[0], '').trim();
          }
          wb.innerHTML = '<span class="ai-net-badge">GEMINI VISION</span><div style="margin-top:4px;white-space:pre-wrap;">' + esc(rawRep) + '</div><div class="de-mm-savebar"><button type="button" class="de-mm-savebtn">+ 记入我的护肤柜（已自动识别）</button></div>';
          var _sb = wb.querySelector('.de-mm-savebtn');
          if (_sb) _sb.onclick = function(){
            var sbWrap = wb.querySelector('.de-mm-savebar');
            if (!sbWrap || sbWrap.querySelector('form')) return;
            var guessName = (parsedMeta && parsedMeta.name) ? String(parsedMeta.name) : ((q && q.length <= 24 && q.indexOf('帮我扒') === -1) ? q : '识图自定义产品');
            var guessAct = (parsedMeta && parsedMeta.actives) ? String(parsedMeta.actives) : '';
            var guessSlot = (parsedMeta && parsedMeta.slot) ? String(parsedMeta.slot) : '修护保湿';
            var opts = ['修护保湿','维A抗老','抗氧维C','酸类角质','防晒防护'].map(function(op){
              return '<option value="'+op+'"'+(guessSlot.indexOf(op)>=0?' selected':'')+'>'+op+'</option>';
            }).join('');
            sbWrap.innerHTML = '<form style="display:grid;gap:5px;margin-top:4px;">'
              + '<input class="mm-n" type="text" placeholder="产品名称" value="' + esc(guessName) + '" style="padding:5px 7px;border:1px solid #B8B8B8;font-size:12px;">'
              + '<input class="mm-a" type="text" placeholder="核心成分（如 视黄醇 / 维C / B5）" value="' + esc(guessAct) + '" style="padding:5px 7px;border:1px solid #B8B8B8;font-size:12px;">'
              + '<select class="mm-s" style="padding:5px 7px;border:1px solid #B8B8B8;font-size:12px;">' + opts + '</select>'
              + '<button type="submit" class="de-mm-savebtn">确认加入在用护肤柜</button></form>';
            sbWrap.querySelector('form').onsubmit = function(ev){
              ev.preventDefault();
              try {
                var arr = JSON.parse(localStorage.getItem('de_my_shelf_v1') || '[]');
                arr.push({ id: 'custom_' + Date.now(), brand: '自定义', name: sbWrap.querySelector('.mm-n').value.trim() || '识图产品', actives: sbWrap.querySelector('.mm-a').value.trim(), slot: sbWrap.querySelector('.mm-s').value, monthly_cost: 0, status: 'active', custom: true, added_at: new Date().toISOString().slice(0, 10) });
                localStorage.setItem('de_my_shelf_v1', JSON.stringify(arr));
                sbWrap.innerHTML = '<span style="font-size:11.5px;color:#57068C;font-weight:700;">✓ 已加入护肤柜并纳入冲突与排班检测</span>';
              } catch(err){}
            };
          };
          try {
            var hist = JSON.parse(sessionStorage.getItem('de_ai_hist_v1') || '[]');
            hist.push({ role: 'user', text: '[上传成分表/产品图] ' + q.slice(0, 80) });
            hist.push({ role: 'assistant', text: d.reply.trim().slice(0, 260) });
            sessionStorage.setItem('de_ai_hist_v1', JSON.stringify(hist.slice(-8)));
          } catch(err){}
        } else {
          wb.textContent = '识图响应异常：' + ((d && d.error) ? d.error : '请换张更清晰的正对成分表照片重试。');
        }
        msgs.scrollTop = msgs.scrollHeight;
      }).catch(function(err){
        clearTimeout(tmr);
        wb.textContent = (err && err.name === 'AbortError') ? '识图请求超时，请检查网络后重试。' : '暂时连不上识图代理，请稍后再试。';
      });
    }, true);
  }
  document.addEventListener('click', function(e){
    if (e.target && e.target.closest && e.target.closest('#de-ai-fab')) setTimeout(mountMM, 60);
  });

  // 3) 全局 Cmd/Ctrl+K 命令面板（支持搜页面 + 品牌 + 137 单品 + PubMed 文献）
  var PAGES = [
    { t:'首页 · 智能决策台', u:'index.html', tag:'页面' },
    { t:'AI 五区光学测肤（七维分析）', u:'skin_ai.html', tag:'工具' },
    { t:'我的护肤柜 & 早晚排班打卡', u:'shelf.html', tag:'工具' },
    { t:'决策工具 & 双品 PK 海报', u:'tools.html', tag:'工具' },
    { t:'省钱平替排行榜', u:'dupes.html', tag:'工具' },
    { t:'品牌图鉴（26 大品牌）', u:'brands.html', tag:'品牌' },
    { t:'配方百科 & 成分冲突', u:'ingredients.html', tag:'百科' },
    { t:'循证文献库（实时 PubMed）', u:'evidence.html', tag:'文献' }
  ];
  function loadRefsCached(){
    try {
      var c = sessionStorage.getItem('de_refs_cache_v1');
      if (c) return Promise.resolve(JSON.parse(c) || []);
    } catch(e){}
    return fetch('./data/refs.json?d=' + new Date().toISOString().slice(0,10))
      .then(function(r){ return r.ok ? r.json() : []; })
      .then(function(d){
        var arr = Array.isArray(d) ? d : (d.refs || d.items || []);
        try { sessionStorage.setItem('de_refs_cache_v1', JSON.stringify(arr.slice(0, 80))); } catch(e){}
        return arr;
      }).catch(function(){ return []; });
  }
  function ensureCmdk(){
    if (document.getElementById('deCmdkMask')) return;
    var m = document.createElement('div');
    m.id = 'deCmdkMask'; m.className = 'de-cmdk-mask';
    m.innerHTML = '<div class="de-cmdk-box"><input id="deCmdkIn" class="de-cmdk-in" type="text" placeholder="搜索品牌、单品、成分、PubMed 文献或页面（Esc 关闭）…"><div id="deCmdkList" class="de-cmdk-list"></div></div>';
    document.body.appendChild(m);
    m.onclick = function(e){ if (e.target === m) m.classList.remove('is-open'); };
    var inp = document.getElementById('deCmdkIn');
    var list = document.getElementById('deCmdkList');
    var refsMem = [];
    loadRefsCached().then(function(arr){ refsMem = arr; if (m.classList.contains('is-open') && inp.value.trim()) draw(inp.value); });
    function draw(q){
      q = String(q||'').trim().toLowerCase();
      var out = [];
      PAGES.forEach(function(p){ if (!q || p.t.toLowerCase().includes(q)) out.push(p); });
      var cat = window.FULL_CATALOG || [];
      if (q) {
        cat.forEach(function(x){
          var hay = ((x.brand||'')+' '+(x.name||'')+' '+(x.actives||'')).toLowerCase();
          if (hay.includes(q)) out.push({ t: (x.brand||'')+' · '+(x.name||''), u: (x.brandFile||'brands.html'), tag: '¥'+Math.round(Number(x.monthly_cost)||0)+'/月' });
        });
        refsMem.forEach(function(r){
          var rh = ((r.title||'')+' '+(r.pathway||'')+' '+(r.summary||'')).toLowerCase();
          if (rh.includes(q)) out.push({ t: (r.title||'文献').slice(0, 48), u: 'evidence.html', tag: r.grade || '文献' });
        });
      } else {
        out.push({ t:'导出一键全站本地备份 (JSON)', act:'export', tag:'备份' });
      }
      list.innerHTML = out.slice(0, 14).map(function(it){
        if (it.act === 'export') return '<div class="de-cmdk-item" data-act="export"><span>'+esc(it.t)+'</span><span class="de-cmdk-tag">'+esc(it.tag)+'</span></div>';
        return '<a class="de-cmdk-item" href="./'+esc(it.u)+'"><span>'+esc(it.t)+'</span><span class="de-cmdk-tag">'+esc(it.tag)+'</span></a>';
      }).join('') || '<div style="padding:14px;font-size:13px;color:#6D6D6D;">没搜到匹配项，试试搜「视黄醇 / 珀莱雅 / meta / 测肤」。</div>';
      list.querySelectorAll('[data-act="export"]').forEach(function(el){
        el.onclick = function(){ m.classList.remove('is-open'); window.deExportAllBackup(); };
      });
    }
    inp.oninput = function(){ draw(inp.value); };
    draw('');
  }
  window.deOpenCmdk = function(){
    ensureCmdk();
    var m = document.getElementById('deCmdkMask');
    m.classList.add('is-open');
    setTimeout(function(){ var i=document.getElementById('deCmdkIn'); if(i){ i.value=''; i.dispatchEvent(new Event('input')); i.focus(); } }, 20);
  };
  document.addEventListener('keydown', function(e){
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); window.deOpenCmdk(); }
    if (e.key === 'Escape'){ var m = document.getElementById('deCmdkMask'); if (m) m.classList.remove('is-open'); }
  });

  // 4) 全站一键备份/恢复（修复：全部 32 页恢复后均自动刷新）
  window.deExportAllBackup = function(){
    var data = { exported_at: new Date().toISOString(), app: 'derma-evidence-lab' };
    BACKUP_KEYS.forEach(function(k){ try { var v = localStorage.getItem(k); if (v) data[k] = JSON.parse(v); } catch(e){} });
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'derma-evidence-backup-' + new Date().toISOString().slice(0,10) + '.json';
    a.click();
  };
  window.deImportAllBackup = function(file){
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function(){
      try {
        var obj = JSON.parse(fr.result);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Invalid object');
        var matched = BACKUP_KEYS.filter(function(k){ return obj[k] !== undefined; });
        if (!matched.length) throw new Error('No known keys');
        matched.forEach(function(k){ localStorage.setItem(k, JSON.stringify(obj[k])); });
        if (window.deShelfToast) window.deShelfToast('✓ 全站数据已恢复，即将自动刷新…');
        setTimeout(function(){ location.reload(); }, 450);
      } catch(e){
        if (window.deShelfToast) window.deShelfToast('备份文件格式有误，未导入');
      }
    };
    fr.readAsText(file);
  };
  function mountBackupBar(){
    var ft = document.querySelector('footer.site-footer');
    if (!ft || document.getElementById('deGlobalBackupBar')) return;
    var bar = document.createElement('div');
    bar.id = 'deGlobalBackupBar';
    bar.style.cssText = 'max-width:1280px;margin:14px auto 0;padding:12px 24px 0;border-top:1px solid rgba(255,255,255,.12);display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-size:12px;color:#B8B8B8;';
    bar.innerHTML = '<span>本地数据工具：</span>'
      + '<button type="button" id="deGbExport" style="padding:4px 10px;border:1px solid #AB82C5;background:transparent;color:#FFFFFF;font-size:11.5px;cursor:pointer;">一键导出全站备份</button>'
      + '<button type="button" id="deGbImportBtn" style="padding:4px 10px;border:1px solid #6D6D6D;background:transparent;color:#FFFFFF;font-size:11.5px;cursor:pointer;">导入恢复</button>'
      + '<button type="button" id="deGbCmdk" style="padding:4px 10px;border:1px solid #6D6D6D;background:transparent;color:#AB82C5;font-size:11.5px;cursor:pointer;">⌘K / Ctrl+K 全局搜索</button>'
      + '<input type="file" id="deGbFile" accept="application/json" style="display:none;">';
    ft.appendChild(bar);
    document.getElementById('deGbExport').onclick = window.deExportAllBackup;
    document.getElementById('deGbImportBtn').onclick = function(){ document.getElementById('deGbFile').click(); };
    document.getElementById('deGbFile').onchange = function(e){ window.deImportAllBackup(e.target.files[0]); e.target.value=''; };
    document.getElementById('deGbCmdk').onclick = function(){ window.deOpenCmdk(); };
  }

  // 5) 注册轻量 Service Worker（PWA 离线缓存）
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(function(){});
  }

  
  // 6) 轻量返回顶部按钮（仅在页面滚动超过一屏后出现）
  function mountScrollTop(){
    if (document.getElementById('deScrollTopBtn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'deScrollTopBtn'; b.title = '返回顶部'; b.setAttribute('aria-label', '返回顶部'); b.textContent = '↑';
    document.body.appendChild(b);
    b.onclick = function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('scroll', function(){
      if (window.scrollY > 560) b.classList.add('is-show');
      else b.classList.remove('is-show');
    }, { passive: true });
  }
  function init(){ mountMM(); mountBackupBar(); mountScrollTop(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* v30: Dynamic catalog counter sync ([data-de-stat="brands"|"skus"]) */
(function(){
  function syncDeStats(){
    var cat = window.FULL_CATALOG;
    if (!Array.isArray(cat) || !cat.length) return;
    var skus = cat.length;
    var bSet = {};
    for (var i = 0; i < cat.length; i++) {
      if (cat[i] && cat[i].brand) bSet[cat[i].brand] = 1;
    }
    var brands = Object.keys(bSet).length;
    document.querySelectorAll('[data-de-stat="skus"]').forEach(function(el){ el.textContent = String(skus); });
    document.querySelectorAll('[data-de-stat="brands"]').forEach(function(el){ el.textContent = String(brands); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncDeStats);
  else syncDeStats();
  window.deSyncStats = syncDeStats;
})();

/* v49: Inject refined Swiss architectural dual-weight SVG landmarks (LEFT of city text) */
(function(){
  var LANDMARKS = {
    'Asia/Shanghai':
      '<svg class="de-wc-landmark" viewBox="0 0 44 58" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="22" cy="3.5" r="1" fill="#AB82C5" stroke="none"/>'
      + '<line x1="22" y1="4.5" x2="22" y2="11.5" stroke-width="1.05"/>'
      + '<line x1="20" y1="8.2" x2="24" y2="8.2" stroke-width="0.65" opacity="0.65"/>'
      + '<circle cx="22" cy="13.2" r="1.9" fill="#AB82C5" fill-opacity="0.22" stroke-width="0.95"/>'
      + '<line x1="22" y1="15.1" x2="22" y2="17.3" stroke-width="0.9"/>'
      + '<circle cx="22" cy="20.6" r="3.4" fill="#AB82C5" fill-opacity="0.28" stroke-width="1.15"/>'
      + '<path d="M18.8 20.6 Q22 22.1 25.2 20.6" stroke-width="0.65" opacity="0.7"/>'
      + '<path d="M19.3 18.8 Q22 19.8 24.7 18.8" stroke-width="0.55" opacity="0.5"/>'
      + '<line x1="19.8" y1="23.4" x2="19.8" y2="30.8" stroke-width="0.85"/>'
      + '<line x1="22" y1="24" x2="22" y2="30.5" stroke-width="0.7" opacity="0.6"/>'
      + '<line x1="24.2" y1="23.4" x2="24.2" y2="30.8" stroke-width="0.85"/>'
      + '<line x1="19.8" y1="27.2" x2="24.2" y2="27.2" stroke-width="0.6" opacity="0.6"/>'
      + '<circle cx="22" cy="36.2" r="5.6" fill="#AB82C5" fill-opacity="0.28" stroke-width="1.2"/>'
      + '<path d="M16.6 36.2 Q22 38.6 27.4 36.2" stroke-width="0.65" opacity="0.75"/>'
      + '<path d="M17.2 33.4 Q22 35.1 26.8 33.4" stroke-width="0.55" opacity="0.5"/>'
      + '<ellipse cx="22" cy="36.2" rx="2.3" ry="5.6" stroke-width="0.55" opacity="0.45"/>'
      + '<line x1="17.8" y1="40.3" x2="10.5" y2="52" stroke-width="1.15"/>'
      + '<line x1="26.2" y1="40.3" x2="33.5" y2="52" stroke-width="1.15"/>'
      + '<line x1="22" y1="41.8" x2="22" y2="52" stroke-width="0.95"/>'
      + '<line x1="15.2" y1="44.5" x2="22" y2="48" stroke-width="0.6" opacity="0.55"/>'
      + '<line x1="28.8" y1="44.5" x2="22" y2="48" stroke-width="0.6" opacity="0.55"/>'
      + '<rect x="8.5" y="52" width="27" height="2" fill="#AB82C5" fill-opacity="0.18" stroke-width="0.9"/>'
      + '<line x1="4" y1="54" x2="40" y2="54" stroke-width="1"/>'
      + '<line x1="10" y1="56.2" x2="18" y2="56.2" stroke-width="0.55" opacity="0.4"/>'
      + '<line x1="23" y1="56.2" x2="34" y2="56.2" stroke-width="0.55" opacity="0.4"/>'
      + '</svg>',
    'Asia/Tokyo':
      '<svg class="de-wc-landmark" viewBox="0 0 44 58" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="22" cy="3.5" r="1" fill="#AB82C5" stroke="none"/>'
      + '<line x1="22" y1="4.5" x2="22" y2="12" stroke-width="1.05"/>'
      + '<line x1="20.4" y1="12" x2="19.2" y2="18.5" stroke-width="0.95"/>'
      + '<line x1="23.6" y1="12" x2="24.8" y2="18.5" stroke-width="0.95"/>'
      + '<rect x="17.8" y="18.5" width="8.4" height="2.8" fill="#AB82C5" fill-opacity="0.28" stroke-width="0.95"/>'
      + '<line x1="19" y1="21.3" x2="16.2" y2="31.5" stroke-width="1.05"/>'
      + '<line x1="25" y1="21.3" x2="27.8" y2="31.5" stroke-width="1.05"/>'
      + '<line x1="18.2" y1="24.5" x2="25.8" y2="24.5" stroke-width="0.6" opacity="0.65"/>'
      + '<line x1="17.2" y1="28" x2="26.8" y2="28" stroke-width="0.6" opacity="0.65"/>'
      + '<line x1="18.6" y1="22" x2="26" y2="27.8" stroke-width="0.5" opacity="0.45"/>'
      + '<line x1="25.4" y1="22" x2="18" y2="27.8" stroke-width="0.5" opacity="0.45"/>'
      + '<rect x="14.5" y="31.5" width="15" height="3.2" fill="#AB82C5" fill-opacity="0.30" stroke-width="1.1"/>'
      + '<line x1="17" y1="33.1" x2="27" y2="33.1" stroke-width="0.55" opacity="0.65"/>'
      + '<path d="M16.2 34.7 Q14.2 44 9.5 52.5" stroke-width="1.15"/>'
      + '<path d="M27.8 34.7 Q29.8 44 34.5 52.5" stroke-width="1.15"/>'
      + '<line x1="14.8" y1="39.5" x2="29.2" y2="39.5" stroke-width="0.65" opacity="0.65"/>'
      + '<line x1="13" y1="44.2" x2="31" y2="44.2" stroke-width="0.65" opacity="0.65"/>'
      + '<line x1="15.8" y1="35.2" x2="28.2" y2="43.8" stroke-width="0.5" opacity="0.45"/>'
      + '<line x1="28.2" y1="35.2" x2="15.8" y2="43.8" stroke-width="0.5" opacity="0.45"/>'
      + '<path d="M16 52.5 A6 6 0 0 1 28 52.5" fill="#0B0B10" fill-opacity="0.3" stroke-width="1.05"/>'
      + '<rect x="7.5" y="51.8" width="6.5" height="2.2" fill="#AB82C5" fill-opacity="0.2" stroke-width="0.8"/>'
      + '<rect x="30" y="51.8" width="6.5" height="2.2" fill="#AB82C5" fill-opacity="0.2" stroke-width="0.8"/>'
      + '<line x1="4" y1="54" x2="40" y2="54" stroke-width="1"/>'
      + '<line x1="12" y1="56.2" x2="32" y2="56.2" stroke-width="0.55" opacity="0.38"/>'
      + '</svg>',
    'Europe/Paris':
      '<svg class="de-wc-landmark" viewBox="0 0 44 58" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="22" cy="3.2" r="0.9" fill="#AB82C5" stroke="none"/>'
      + '<line x1="22" y1="4" x2="22" y2="10.2" stroke-width="1"/>'
      + '<rect x="20.2" y="10.2" width="3.6" height="2.4" fill="#AB82C5" fill-opacity="0.3" stroke-width="0.9"/>'
      + '<path d="M20.4 12.6 Q19.2 21.5 16.5 29" stroke-width="1.05"/>'
      + '<path d="M23.6 12.6 Q24.8 21.5 27.5 29" stroke-width="1.05"/>'
      + '<line x1="19.5" y1="16.8" x2="24.5" y2="16.8" stroke-width="0.55" opacity="0.6"/>'
      + '<line x1="18.6" y1="21" x2="25.4" y2="21" stroke-width="0.55" opacity="0.6"/>'
      + '<line x1="17.6" y1="25" x2="26.4" y2="25" stroke-width="0.55" opacity="0.6"/>'
      + '<line x1="20" y1="13" x2="25.2" y2="20.8" stroke-width="0.45" opacity="0.42"/>'
      + '<line x1="24" y1="13" x2="18.8" y2="20.8" stroke-width="0.45" opacity="0.42"/>'
      + '<line x1="18.8" y1="21.2" x2="26.2" y2="28.6" stroke-width="0.45" opacity="0.42"/>'
      + '<line x1="25.2" y1="21.2" x2="17.8" y2="28.6" stroke-width="0.45" opacity="0.42"/>'
      + '<rect x="15.2" y="29" width="13.6" height="2.3" fill="#AB82C5" fill-opacity="0.28" stroke-width="1"/>'
      + '<path d="M16 31.3 Q14.2 36.2 12.2 40.2" stroke-width="1.1"/>'
      + '<path d="M28 31.3 Q29.8 36.2 31.8 40.2" stroke-width="1.1"/>'
      + '<line x1="14.4" y1="35.6" x2="29.6" y2="35.6" stroke-width="0.55" opacity="0.58"/>'
      + '<line x1="16" y1="31.6" x2="29" y2="39.8" stroke-width="0.45" opacity="0.4"/>'
      + '<line x1="28" y1="31.6" x2="15" y2="39.8" stroke-width="0.45" opacity="0.4"/>'
      + '<rect x="10.8" y="40.2" width="22.4" height="2.4" fill="#AB82C5" fill-opacity="0.28" stroke-width="1.05"/>'
      + '<path d="M11.8 42.6 Q9.8 48.2 7.2 53.6" stroke-width="1.2"/>'
      + '<path d="M32.2 42.6 Q34.2 48.2 36.8 53.6" stroke-width="1.2"/>'
      + '<path d="M13.5 53.6 C14.5 46.2 29.5 46.2 30.5 53.6" stroke-width="1.1"/>'
      + '<path d="M16.2 53.6 C17 48.4 27 48.4 27.8 53.6" stroke-width="0.55" opacity="0.5"/>'
      + '<line x1="4" y1="53.8" x2="40" y2="53.8" stroke-width="1"/>'
      + '<line x1="10" y1="56.2" x2="34" y2="56.2" stroke-width="0.55" opacity="0.38"/>'
      + '</svg>',
    'Europe/London':
      '<svg class="de-wc-landmark" viewBox="0 0 44 58" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<line x1="22" y1="2.2" x2="22" y2="7.5" stroke-width="1"/>'
      + '<line x1="20.4" y1="4.8" x2="23.6" y2="4.8" stroke-width="0.7" opacity="0.7"/>'
      + '<polygon points="22,7.5 16.5,17.2 27.5,17.2" fill="#AB82C5" fill-opacity="0.26" stroke-width="1.1"/>'
      + '<line x1="19.5" y1="12.2" x2="24.5" y2="12.2" stroke-width="0.55" opacity="0.55"/>'
      + '<line x1="16" y1="17.2" x2="16" y2="20.5" stroke-width="0.9"/>'
      + '<line x1="28" y1="17.2" x2="28" y2="20.5" stroke-width="0.9"/>'
      + '<rect x="14" y="20.5" width="16" height="14.5" fill="#AB82C5" fill-opacity="0.16" stroke-width="1.15"/>'
      + '<line x1="14" y1="18.5" x2="14" y2="20.5" stroke-width="0.9"/>'
      + '<line x1="30" y1="18.5" x2="30" y2="20.5" stroke-width="0.9"/>'
      + '<circle cx="22" cy="27.8" r="5" fill="#0B0B10" fill-opacity="0.35" stroke-width="1.05"/>'
      + '<circle cx="22" cy="27.8" r="3.6" stroke-width="0.5" opacity="0.55"/>'
      + '<line x1="22" y1="27.8" x2="22" y2="24.6" stroke-width="0.95"/>'
      + '<line x1="22" y1="27.8" x2="24.6" y2="28.6" stroke-width="0.9"/>'
      + '<line x1="22" y1="22.8" x2="22" y2="23.8" stroke-width="0.7"/>'
      + '<line x1="22" y1="31.8" x2="22" y2="32.8" stroke-width="0.7"/>'
      + '<line x1="17" y1="27.8" x2="18" y2="27.8" stroke-width="0.7"/>'
      + '<line x1="26" y1="27.8" x2="27" y2="27.8" stroke-width="0.7"/>'
      + '<rect x="14.8" y="35" width="14.4" height="18.8" fill="#AB82C5" fill-opacity="0.12" stroke-width="1.1"/>'
      + '<line x1="18.4" y1="37.2" x2="18.4" y2="53.8" stroke-width="0.6" opacity="0.6"/>'
      + '<line x1="22" y1="37.2" x2="22" y2="53.8" stroke-width="0.6" opacity="0.6"/>'
      + '<line x1="25.6" y1="37.2" x2="25.6" y2="53.8" stroke-width="0.6" opacity="0.6"/>'
      + '<line x1="14.8" y1="39.5" x2="29.2" y2="39.5" stroke-width="0.6" opacity="0.55"/>'
      + '<line x1="14.8" y1="44.2" x2="29.2" y2="44.2" stroke-width="0.6" opacity="0.55"/>'
      + '<line x1="14.8" y1="49" x2="29.2" y2="49" stroke-width="0.6" opacity="0.55"/>'
      + '<line x1="6" y1="53.8" x2="38" y2="53.8" stroke-width="1"/>'
      + '<line x1="12" y1="56.2" x2="32" y2="56.2" stroke-width="0.55" opacity="0.38"/>'
      + '</svg>',
    'America/New_York':
      '<svg class="de-wc-landmark" viewBox="0 0 44 58" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="22" cy="2.8" r="0.9" fill="#AB82C5" stroke="none"/>'
      + '<line x1="22" y1="3.6" x2="22" y2="11.5" stroke-width="1.05"/>'
      + '<rect x="19.6" y="11.5" width="4.8" height="4" fill="#AB82C5" fill-opacity="0.32" stroke-width="0.9"/>'
      + '<polygon points="18.2,15.5 25.8,15.5 27,20.2 17,20.2" fill="#AB82C5" fill-opacity="0.24" stroke-width="1"/>'
      + '<line x1="20.4" y1="15.5" x2="20.4" y2="20.2" stroke-width="0.5" opacity="0.55"/>'
      + '<line x1="23.6" y1="15.5" x2="23.6" y2="20.2" stroke-width="0.5" opacity="0.55"/>'
      + '<rect x="15" y="20.2" width="14" height="6.2" fill="#AB82C5" fill-opacity="0.18" stroke-width="1.05"/>'
      + '<line x1="17.8" y1="20.2" x2="17.8" y2="26.4" stroke-width="0.5" opacity="0.5"/>'
      + '<line x1="22" y1="20.2" x2="22" y2="26.4" stroke-width="0.5" opacity="0.5"/>'
      + '<line x1="26.2" y1="20.2" x2="26.2" y2="26.4" stroke-width="0.5" opacity="0.5"/>'
      + '<rect x="12.2" y="26.4" width="19.6" height="27.4" fill="#AB82C5" fill-opacity="0.14" stroke-width="1.15"/>'
      + '<rect x="9" y="43.5" width="3.2" height="10.3" fill="#AB82C5" fill-opacity="0.18" stroke-width="0.95"/>'
      + '<rect x="31.8" y="43.5" width="3.2" height="10.3" fill="#AB82C5" fill-opacity="0.18" stroke-width="0.95"/>'
      + '<line x1="15.5" y1="26.4" x2="15.5" y2="53.8" stroke-width="0.58" opacity="0.6"/>'
      + '<line x1="18.8" y1="26.4" x2="18.8" y2="53.8" stroke-width="0.58" opacity="0.6"/>'
      + '<line x1="22" y1="26.4" x2="22" y2="53.8" stroke-width="0.65" opacity="0.7"/>'
      + '<line x1="25.2" y1="26.4" x2="25.2" y2="53.8" stroke-width="0.58" opacity="0.6"/>'
      + '<line x1="28.5" y1="26.4" x2="28.5" y2="53.8" stroke-width="0.58" opacity="0.6"/>'
      + '<line x1="12.2" y1="33" x2="31.8" y2="33" stroke-width="0.45" opacity="0.4"/>'
      + '<line x1="12.2" y1="40" x2="31.8" y2="40" stroke-width="0.45" opacity="0.4"/>'
      + '<line x1="12.2" y1="47" x2="31.8" y2="47" stroke-width="0.45" opacity="0.4"/>'
      + '<line x1="4" y1="53.8" x2="40" y2="53.8" stroke-width="1"/>'
      + '<line x1="11" y1="56.2" x2="33" y2="56.2" stroke-width="0.55" opacity="0.38"/>'
      + '</svg>'
  };
  function mountLandmarks(){
    document.querySelectorAll('#deWorldClocks .de-wc-item[data-tz]').forEach(function(el){
      var old = el.querySelector('.de-wc-landmark');
      if (old) old.remove();
      var tz = el.getAttribute('data-tz');
      if (LANDMARKS[tz]) el.insertAdjacentHTML('afterbegin', LANDMARKS[tz]);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountLandmarks);
  else mountLandmarks();
})();

/* v50: Sync body.de-drawer-open with #de-ai-drawer visibility so #deScrollTopBtn hides cleanly */
(function(){
  function syncDrawerFlag(){
    var d = document.getElementById('de-ai-drawer');
    if (!d) return;
    var open = d.classList.contains('is-open') || d.classList.contains('open') || (getComputedStyle(d).display !== 'none' && getComputedStyle(d).visibility !== 'hidden' && d.offsetHeight > 40);
    document.body.classList.toggle('de-drawer-open', !!open);
  }
  if (typeof MutationObserver !== 'undefined'){
    var obs = new MutationObserver(syncDrawerFlag);
    var start = function(){
      var d = document.getElementById('de-ai-drawer');
      if (d) obs.observe(d, { attributes: true, attributeFilter: ['class', 'style'] });
      syncDrawerFlag();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})();


/* v60: Resilient Gemini Proxy Fetcher with automatic retry & exponential backoff */
(function(){
  var DEFAULT_PROXY = 'https://anti-aging-proxy.netlify.app/.netlify/functions/gemini';
  window.deFetchGemini = async function(payload, opts){
    opts = opts || {};
    var url = opts.url || DEFAULT_PROXY;
    var retries = (typeof opts.retries === 'number') ? opts.retries : 2;
    var timeoutMs = opts.timeoutMs || 24000;
    var extSignal = opts.signal || null;
    var onRetry = (typeof opts.onRetry === 'function') ? opts.onRetry : null;
    var lastErr = null;
    for (var attempt = 0; attempt <= retries; attempt++){
      if (extSignal && extSignal.aborted) {
        var ab = new Error('Aborted'); ab.name = 'AbortError'; throw ab;
      }
      var ac = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var tid = ac ? setTimeout(function(){ try { ac.abort(); } catch(e){} }, timeoutMs) : null;
      var forwardAbort = function(){ if (ac) try { ac.abort(); } catch(e){} };
      if (extSignal && extSignal.addEventListener) extSignal.addEventListener('abort', forwardAbort, { once: true });
      try {
        var resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: ac ? ac.signal : undefined
        });
        if (tid) clearTimeout(tid);
        if (extSignal && extSignal.removeEventListener) extSignal.removeEventListener('abort', forwardAbort);
        if (resp.ok){
          var data = await resp.json();
          if (data && data.reply) return data;
          lastErr = new Error((data && data.error) || 'Empty reply');
        } else {
          var retryable = [429, 500, 502, 503, 504].indexOf(resp.status) >= 0;
          var errTxt = 'HTTP ' + resp.status;
          try { var ej = await resp.json(); if (ej && ej.error) errTxt = ej.error; } catch(e){}
          lastErr = new Error(errTxt);
          if (!retryable) throw lastErr;
        }
      } catch (err) {
        if (tid) clearTimeout(tid);
        if (extSignal && extSignal.removeEventListener) extSignal.removeEventListener('abort', forwardAbort);
        if (extSignal && extSignal.aborted) throw err;
        lastErr = err;
      }
      if (attempt < retries){
        var waitMs = 600 * Math.pow(2, attempt); // 600ms, 1200ms
        if (onRetry) try { onRetry(attempt + 1, retries, lastErr); } catch(e){}
        await new Promise(function(r){ setTimeout(r, waitMs); });
      }
    }
    throw lastErr || new Error('连接失败，请稍后重试');
  };
})();


/* v61: Zero-Knowledge Cross-Device Encrypted Sync Code (PBKDF2 + AES-256-GCM) & Upgraded Privacy Statement */
(function(){
  var SYNC_KEYS = ['de_user_profile_v1','de_my_shelf_v1','de_skin_history_v1','de_inci_history_v1','de_ai_chat_hist_v1'];

  function b64uEnc(bytes){
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function b64uDec(str){
    str = str.replace(/-/g,'+').replace(/_/g,'/');
    while (str.length % 4) str += '=';
    var bin = atob(str);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function collectBundle(){
    var data = {};
    SYNC_KEYS.forEach(function(k){
      try {
        var v = localStorage.getItem(k);
        if (v) data[k] = JSON.parse(v);
      } catch(e){}
    });
    return { app: 'derma-evidence', v: 61, ts: new Date().toISOString(), data: data };
  }

  function mergeArrayByKey(localArr, incArr, keyFn){
    var map = new Map();
    (Array.isArray(localArr) ? localArr : []).forEach(function(it){
      if (it) map.set(keyFn(it), it);
    });
    (Array.isArray(incArr) ? incArr : []).forEach(function(it){
      if (it) map.set(keyFn(it), it);
    });
    return Array.from(map.values());
  }

  function applyBundle(bundle, mode){
    var d = (bundle && bundle.data) ? bundle.data : {};
    var isMerge = (mode === 'merge');
    SYNC_KEYS.forEach(function(k){
      if (!(k in d)) return;
      try {
        if (!isMerge){
          localStorage.setItem(k, JSON.stringify(d[k]));
          return;
        }
        var curRaw = localStorage.getItem(k);
        var cur = curRaw ? JSON.parse(curRaw) : null;
        if (k === 'de_my_shelf_v1'){
          localStorage.setItem(k, JSON.stringify(mergeArrayByKey(cur, d[k], function(x){ return (x.id || ((x.brand||'') + '|' + (x.name||''))); })));
        } else if (k === 'de_skin_history_v1'){
          localStorage.setItem(k, JSON.stringify(mergeArrayByKey(cur, d[k], function(x){ return x.dt || x.date || JSON.stringify(x); }).slice(0, 60)));
        } else if (k === 'de_inci_history_v1'){
          localStorage.setItem(k, JSON.stringify(mergeArrayByKey(cur, d[k], function(x){ return x.label || JSON.stringify(x); }).slice(0, 10)));
        } else if (k === 'de_user_profile_v1' && cur && typeof cur === 'object' && d[k] && typeof d[k] === 'object'){
          localStorage.setItem(k, JSON.stringify(Object.assign({}, cur, d[k])));
        } else {
          localStorage.setItem(k, JSON.stringify(d[k]));
        }
      } catch(e){}
    });
  }

  async function deriveAesKey(pass, salt){
    var enc = new TextEncoder();
    var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
      km,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encodeSyncCode(bundle, pass){
    var jsonBytes = new TextEncoder().encode(JSON.stringify(bundle));
    if (pass && window.crypto && crypto.subtle){
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var key = await deriveAesKey(pass, salt);
      var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, jsonBytes));
      return 'DE-SYNC-E1.' + b64uEnc(salt) + '.' + b64uEnc(iv) + '.' + b64uEnc(ct);
    }
    return 'DE-SYNC-P1.' + b64uEnc(jsonBytes);
  }

  async function decodeSyncCode(code, pass){
    var s = String(code || '').trim();
    if (s.indexOf('DE-SYNC-E1.') === 0){
      if (!pass) throw new Error('该同步码已加密，请先输入生成时设置的口令');
      var parts = s.split('.');
      if (parts.length !== 4) throw new Error('加密同步码格式不完整');
      var salt = b64uDec(parts[1]), iv = b64uDec(parts[2]), ct = b64uDec(parts[3]);
      var key = await deriveAesKey(pass, salt);
      var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
      return JSON.parse(new TextDecoder().decode(plain));
    }
    if (s.indexOf('DE-SYNC-P1.') === 0){
      var bytes = b64uDec(s.slice('DE-SYNC-P1.'.length));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    // Also support pasting raw JSON backup directly
    var obj = JSON.parse(s);
    if (obj && obj.data) return obj;
    throw new Error('无法识别该同步码或 JSON 格式');
  }

  function injectSyncStyles(){
    if (document.getElementById('de-v61-sync-css')) return;
    var st = document.createElement('style');
    st.id = 'de-v61-sync-css';
    st.textContent =
      '#deSyncBackdrop{position:fixed;inset:0;background:rgba(20,16,26,.62);z-index:99990;display:none;align-items:center;justify-content:center;padding:16px;}' +
      '#deSyncBackdrop.is-open{display:flex;}' +
      '#deSyncModal{width:100%;max-width:560px;background:#FFFFFF;border:1px solid #14101A;border-top:4px solid #57068C;font-family:"Inter","PingFang SC","Microsoft YaHei",system-ui,sans-serif;max-height:92vh;overflow-y:auto;}' +
      '.ds-head{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #E6E0EC;}' +
      '.ds-head h3{margin:0;font-size:16px;font-weight:800;color:#111114;}' +
      '.ds-close{background:none;border:0;font-size:22px;line-height:1;color:#6D6D6D;cursor:pointer;padding:2px 6px;}' +
      '.ds-body{padding:16px 18px;font-size:13px;color:#333333;line-height:1.6;}' +
      '.ds-body label{display:block;font-size:11px;font-weight:700;color:#57068C;margin:10px 0 4px;}' +
      '.ds-body input,.ds-body textarea{width:100%;border:1px solid #B8B8B8;border-radius:0;padding:8px 10px;font-size:13px;font-family:inherit;background:#FFFFFF;color:#141414;box-sizing:border-box;}' +
      '.ds-body textarea{min-height:84px;resize:vertical;word-break:break-all;}' +
      '.ds-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;}' +
      '.ds-btn{padding:8px 14px;min-height:38px;border:1px solid #B8B8B8;background:#FFFFFF;color:#141414;font-size:12.5px;font-weight:700;cursor:pointer;border-radius:0;font-family:inherit;}' +
      '.ds-btn.is-p{background:#57068C;border-color:#57068C;color:#FFFFFF;}' +
      '.ds-btn:hover{border-color:#57068C;color:#57068C;}' +
      '.ds-btn.is-p:hover{background:#330662;color:#FFFFFF;}' +
      '.ds-msg{margin-top:10px;font-size:12.5px;color:#57068C;font-weight:600;}' +
      '.ds-note{margin-top:12px;padding:8px 12px;background:#F7F5FA;border-left:3px solid #7B5AA6;font-size:12px;color:#404040;}' +
      '.ds-foot{padding:10px 18px;border-top:1px solid #E6E0EC;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#6D6D6D;}' +
      '.ds-foot a{color:#57068C;font-weight:600;text-decoration:none;}';
    document.head.appendChild(st);
  }

  function ensureSyncModal(){
    if (document.getElementById('deSyncBackdrop')) return document.getElementById('deSyncBackdrop');
    injectSyncStyles();
    var bd = document.createElement('div');
    bd.id = 'deSyncBackdrop';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'true');
    bd.setAttribute('aria-label', '跨设备加密同步');
    bd.innerHTML =
      '<div id="deSyncModal">' +
        '<div class="ds-head"><h3>跨设备共享护肤档案</h3><button type="button" class="ds-close" id="dsCloseBtn" aria-label="关闭">×</button></div>' +
        '<div class="ds-body">' +
          '<p style="margin:0 0 8px;">无需注册账号，数据不经过本站服务器。在设备 A 生成同步口令码，发到设备 B 粘贴即可同步护肤柜、肤质红线与测肤数值趋势。</p>' +
          '<label for="dsPass">加密口令（推荐填写，纯本地 AES-256-GCM 加密，本站不保存）</label>' +
          '<input id="dsPass" type="password" placeholder="选填：输入至少 4 位口令以启用端到端加密" autocomplete="new-password" />' +
          '<div class="ds-row">' +
            '<button type="button" class="ds-btn is-p" id="dsGenBtn">生成同步码并复制</button>' +
            '<button type="button" class="ds-btn" id="dsDlBtn">下载 JSON 备份</button>' +
          '</div>' +
          '<label for="dsBox">同步码 / 粘贴来自其他设备的同步码</label>' +
          '<textarea id="dsBox" placeholder="生成的同步码会显示在这里；或在另一台设备把同步码粘贴到这里后点击合并/覆盖"></textarea>' +
          '<div class="ds-row">' +
            '<button type="button" class="ds-btn is-p" id="dsMergeBtn">智能合并到本机</button>' +
            '<button type="button" class="ds-btn" id="dsOverwriteBtn">完全覆盖本机</button>' +
          '</div>' +
          '<div class="ds-msg" id="dsMsg"></div>' +
          '<div class="ds-note">忘记加密口令将无法解密恢复；未填口令时生成的是明文码，请勿发到公开群聊。</div>' +
        '</div>' +
        '<div class="ds-foot"><span>零知识本地加解密</span><a href="./privacy.html">查看完整隐私声明 →</a></div>' +
      '</div>';
    document.body.appendChild(bd);

    var close = function(){ bd.classList.remove('is-open'); document.body.classList.remove('de-drawer-open'); };
    bd.addEventListener('click', function(e){ if (e.target === bd) close(); });
    document.getElementById('dsCloseBtn').addEventListener('click', close);
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && bd.classList.contains('is-open')) close(); });

    var msg = document.getElementById('dsMsg');
    document.getElementById('dsGenBtn').addEventListener('click', async function(){
      try {
        var pass = document.getElementById('dsPass').value.trim();
        if (pass && pass.length < 4){ msg.textContent = '加密口令建议至少 4 位字符'; return; }
        var code = await encodeSyncCode(collectBundle(), pass);
        document.getElementById('dsBox').value = code;
        try { await navigator.clipboard.writeText(code); msg.textContent = (pass ? '✓ 已生成加密同步码并复制' : '✓ 已生成明文同步码并复制'); }
        catch(e){ msg.textContent = '✓ 已生成同步码，请手动全选复制上方内容'; }
      } catch(err){ msg.textContent = '生成失败：' + (err.message || err); }
    });

    document.getElementById('dsDlBtn').addEventListener('click', function(){
      var b = new Blob([JSON.stringify(collectBundle(), null, 2)], { type: 'application/json;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'derma-evidence-backup-' + new Date().toISOString().slice(0,10) + '.json';
      a.click();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1200);
      msg.textContent = '✓ 已下载 JSON 备份文件';
    });

    async function doImport(mode){
      try {
        var raw = document.getElementById('dsBox').value.trim();
        if (!raw){ msg.textContent = '请先粘贴同步码或备份 JSON'; return; }
        var pass = document.getElementById('dsPass').value.trim();
        var bundle = await decodeSyncCode(raw, pass);
        applyBundle(bundle, mode);
        msg.textContent = (mode === 'merge' ? '✓ 已智能合并！刷新页面后全部生效' : '✓ 已覆盖恢复！刷新页面后全部生效');
      } catch(err){
        msg.textContent = '导入失败：' + (err.message && err.message.indexOf('口令') >= 0 ? err.message : '同步码无效或口令不正确');
      }
    }
    document.getElementById('dsMergeBtn').addEventListener('click', function(){ doImport('merge'); });
    document.getElementById('dsOverwriteBtn').addEventListener('click', function(){ doImport('overwrite'); });
    return bd;
  }

  window.deOpenSyncModal = function(){
    var bd = ensureSyncModal();
    bd.classList.add('is-open');
    document.body.classList.add('de-drawer-open');
  };

  document.addEventListener('click', function(e){
    var t = e.target && e.target.closest ? e.target.closest('[data-open-sync]') : null;
    if (t){ e.preventDefault(); window.deOpenSyncModal(); }
  });

  // Upgrade existing #dePrivacyModal content site-wide to link directly to full privacy.html & sync modal
  function upgradePrivacyModal(){
    var m = document.getElementById('dePrivacyModal');
    if (!m || m.getAttribute('data-v61') === '1') return;
    m.setAttribute('data-v61', '1');
    var body = m.querySelector('.pv-body');
    if (body){
      body.innerHTML =
        '<h4>1. 人脸照片本地处理（绝不上传）</h4>' +
        '<p>「AI 测肤」照片仅在你的浏览器内存中完成五区光学计算，<strong>绝不上传至本站或任何第三方服务器</strong>，关闭或清除即刻释放。</p>' +
        '<h4>2. 零账户、零数据库与本地存储</h4>' +
        '<p>肤质档案、护肤柜、测肤纯数值趋势及成分识别历史（最多 5 条）仅存于你当前设备的浏览器 localStorage 中，无广告、无追踪 SDK。</p>' +
        '<h4>3. 主动联网与 AI 边界</h4>' +
        '<p>仅当你主动发起问答、深度解读或「拍瓶身成分表」时，必要文本/数值或压缩后的成分表图片才经加密 HTTPS 转发至无状态代理及上游 AI 接口，代理不落盘保存。</p>' +
        '<h4>4. 跨设备加密同步</h4>' +
        '<p>支持纯本地 <strong>AES-256-GCM 端到端加密同步口令码</strong> 与 JSON 备份，无需账号、不经服务器，忘记口令无法找回。</p>' +
        '<h4>5. 非医疗声明</h4>' +
        '<p>所有评分、冲突提示与排班仅作日常护肤参考，不构成医疗诊断。孕哺期、急性敏红、近期光电刷酸或处方用药请遵医嘱。</p>' +
        '<p style="margin-top:12px;display:flex;flex-wrap:wrap;gap:12px;">' +
          '<a href="./privacy.html" style="color:#57068C;font-weight:700;text-decoration:none;border-bottom:1px solid #57068C;">查看完整隐私与数据声明页 →</a>' +
          '<a href="javascript:void(0)" data-open-sync style="color:#330662;font-weight:700;text-decoration:none;border-bottom:1px solid #330662;">打开跨设备加密同步 →</a>' +
        '</p>';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', upgradePrivacyModal);
  else upgradePrivacyModal();
  setTimeout(upgradePrivacyModal, 400);

  // Add subtle "跨设备同步" link into footer if footer exists and not already added
  function addFooterSyncLink(){
    if (document.querySelector('[data-open-sync]')) return;
    var foot = document.querySelector('footer, .site-footer');
    if (!foot) return;
    var pv = foot.querySelector('[data-open-privacy]');
    if (pv && pv.parentNode){
      var sep = document.createTextNode(' · ');
      var a = document.createElement('a');
      a.href = '#';
      a.setAttribute('data-open-sync', '1');
      a.textContent = '跨设备同步';
      a.style.cssText = 'color:inherit;text-decoration:underline;cursor:pointer;';
      pv.parentNode.insertBefore(a, pv.nextSibling);
      pv.parentNode.insertBefore(sep, a);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addFooterSyncLink);
  else addFooterSyncLink();
})();

/* === v69: Unified AI Sparkle & Editorial Drawer Enhancer === */
(function(){
  var SPARK_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z"/></svg>';
  var CAM_LINE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20v11H4V8z"/><circle cx="12" cy="13.2" r="3.4"/><line x1="17.4" y1="10.4" x2="17.4" y2="10.4" stroke-width="2"/></svg>';
  window.DE_AI_SPARK_SVG = SPARK_SVG;
  window.DE_CAM_LINE_SVG = CAM_LINE_SVG;

  function enhanceAiChrome(){
    var fab = document.getElementById('de-ai-fab');
    if (fab && !fab.querySelector('.de-fab-spark')) {
      var sp = document.createElement('span');
      sp.className = 'de-fab-spark';
      sp.innerHTML = SPARK_SVG;
      fab.insertBefore(sp, fab.firstChild);
    }
    var hdTitle = document.querySelector('#de-ai-drawer .ai-hd strong');
    if (hdTitle && !hdTitle.querySelector('.de-ai-mark')) {
      hdTitle.innerHTML = '循证抗老助手 <span class="de-ai-mark de-ai-mark--dark">AI</span>';
    }
    var sub = document.getElementById('deAiSub');
    if (sub && sub.textContent && sub.textContent.indexOf('·') === -1) {
      sub.textContent = sub.textContent.trim();
    }
    var gear = document.getElementById('deAiGear');
    if (gear && gear.textContent && gear.textContent.indexOf('⚙') !== -1) {
      gear.textContent = 'API';
      gear.title = '配置自定义大模型接口';
    }
    var submitBtn = document.querySelector('#de-ai-drawer .ai-form button[type="submit"]');
    if (submitBtn && submitBtn.textContent.trim() === '分析') {
      submitBtn.textContent = '发送';
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(enhanceAiChrome, 120); });
  } else {
    setTimeout(enhanceAiChrome, 120);
  }
  document.addEventListener('click', function(e){
    if (e.target && e.target.closest && e.target.closest('#de-ai-fab')) setTimeout(enhanceAiChrome, 40);
  });
})();

/* === v71: Swiss Horology Dials & Discreet API Entry === */
(function(){
  function dialSvg(isHome){
    var ticks = '';
    for (var i = 0; i < 12; i++) {
      var a = (i * 30) * Math.PI / 180;
      var r1 = (i % 3 === 0) ? 14.5 : 16.2;
      var r2 = 18.2;
      var x1 = (22 + Math.sin(a) * r1).toFixed(2);
      var y1 = (22 - Math.cos(a) * r1).toFixed(2);
      var x2 = (22 + Math.sin(a) * r2).toFixed(2);
      var y2 = (22 - Math.cos(a) * r2).toFixed(2);
      var sw = (i % 3 === 0) ? '1.15' : '0.6';
      var op = (i % 3 === 0) ? '0.9' : '0.38';
      ticks += '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="currentColor" stroke-width="'+sw+'" opacity="'+op+'"/>';
    }
    var ringColor = isHome ? 'rgba(171,130,197,0.7)' : 'currentColor';
    var ringOp = isHome ? '0.95' : '0.32';
    return '<svg class="de-wc-dial" viewBox="0 0 44 44" fill="none" aria-hidden="true">'
      + '<circle cx="22" cy="22" r="20" stroke="'+ringColor+'" stroke-width="0.9" opacity="'+ringOp+'"/>'
      + '<circle cx="22" cy="22" r="18.2" stroke="currentColor" stroke-width="0.4" opacity="0.16"/>'
      + ticks
      + '<line class="de-hand-h" x1="22" y1="22" x2="22" y2="12" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="square"/>'
      + '<line class="de-hand-m" x1="22" y1="22" x2="22" y2="8.5" stroke="#FFFFFF" stroke-width="0.95" stroke-linecap="square"/>'
      + '<line class="de-hand-s" x1="22" y1="25" x2="22" y2="7" stroke="#AB82C5" stroke-width="0.6" stroke-linecap="square"/>'
      + '<circle cx="22" cy="22" r="1.4" fill="#AB82C5"/>'
      + '</svg>';
  }

  function partsForTz(tz, now){
    try {
      var fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      var ps = fmt.formatToParts(now);
      var h = 0, m = 0, s = 0;
      ps.forEach(function(p){
        if (p.type === 'hour') h = parseInt(p.value, 10) % 24;
        if (p.type === 'minute') m = parseInt(p.value, 10);
        if (p.type === 'second') s = parseInt(p.value, 10);
      });
      return { h: h, m: m, s: s };
    } catch(e){
      return { h: now.getHours(), m: now.getMinutes(), s: now.getSeconds() };
    }
  }

  function mountAndTickDials(){
    var items = document.querySelectorAll('#deWorldClocks .de-wc-item[data-tz]');
    if (!items.length) return;
    items.forEach(function(el, i){
      if (!el.querySelector('.de-wc-dial')) {
        el.insertAdjacentHTML('afterbegin', dialSvg(i === 0));
      }
    });
    function tick(){
      var now = new Date();
      items.forEach(function(el){
        var tz = el.getAttribute('data-tz');
        var p = partsForTz(tz, now);
        var hDeg = ((p.h % 12) + p.m / 60) * 30;
        var mDeg = (p.m + p.s / 60) * 6;
        var sDeg = p.s * 6;
        var hh = el.querySelector('.de-hand-h');
        var hm = el.querySelector('.de-hand-m');
        var hs = el.querySelector('.de-hand-s');
        if (hh) hh.setAttribute('transform', 'rotate(' + hDeg.toFixed(1) + ' 22 22)');
        if (hm) hm.setAttribute('transform', 'rotate(' + mDeg.toFixed(1) + ' 22 22)');
        if (hs) hs.setAttribute('transform', 'rotate(' + sDeg.toFixed(1) + ' 22 22)');
      });
    }
    tick();
    if (!window._deHorologyTimer) window._deHorologyTimer = setInterval(tick, 1000);
  }

  function mountDiscreetApiLink(){
    var drawer = document.getElementById('de-ai-drawer');
    var form = document.getElementById('deAiForm');
    var gear = document.getElementById('deAiGear');
    if (!drawer || !form || !gear || document.getElementById('deAiAdvFoot')) return;
    var foot = document.createElement('div');
    foot.id = 'deAiAdvFoot';
    foot.className = 'de-ai-adv-foot';
    foot.innerHTML = '<span>由循证代理实时驱动</span><button type="button" id="deAiAdvBtn">高级接口（自带 Key）</button>';
    form.parentNode.insertBefore(foot, form.nextSibling);
    document.getElementById('deAiAdvBtn').addEventListener('click', function(){
      gear.click();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){
      setTimeout(mountAndTickDials, 150);
      setTimeout(mountDiscreetApiLink, 180);
    });
  } else {
    setTimeout(mountAndTickDials, 150);
    setTimeout(mountDiscreetApiLink, 180);
  }
  document.addEventListener('click', function(e){
    if (e.target && e.target.closest && e.target.closest('#de-ai-fab')) setTimeout(mountDiscreetApiLink, 60);
  });
})();

/* === v78: Brand Atlas Score Bars & 3-Second Brand Dossier === */
(function(){
  function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function parseUnitNum(u){
    var m = String(u||'').match(/([\d.]+)/);
    return m ? parseFloat(m[1]) : Infinity;
  }

  // A) brands.html: add crisp hairline score progress bar to every brand card
  function enhanceAtlas(){
    var grid = document.getElementById('bGrid');
    if (!grid) return;
    grid.querySelectorAll('a.ed-card[data-avg]').forEach(function(card){
      if (card.querySelector('.de-atlas-bar')) return;
      var avg = parseFloat(card.getAttribute('data-avg') || '0');
      if (!avg) return;
      var pct = Math.max(12, Math.min(100, ((avg - 6.0) / 3.2) * 100));
      var go = card.querySelector('.card-go');
      var bar = document.createElement('div');
      bar.className = 'de-atlas-bar';
      bar.innerHTML = '<i style="width:' + pct.toFixed(1) + '%"></i>';
      if (go) card.insertBefore(bar, go);
      else card.appendChild(bar);
    });
  }

  // B) All 26 brand_*.html pages: mount 3-second quick-scan decision bar + table score bars
  function enhanceBrandDossier(){
    if (!/brand_[^/]+\.html/i.test(location.pathname)) return;
    var sec = document.querySelector('#main section.band .container');
    var cat = window.FULL_CATALOG || [];
    if (!sec || !cat.length || document.getElementById('deBrandQuick')) return;

    // Match current brand products by checking H1 brand Chinese/English text against catalog
    var h1 = document.querySelector('#main h1');
    var h1Txt = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    var items = [];
    // Prefer exact brand key from #viewTbl product names for 100% precision
    var tblNames = Array.prototype.map.call(document.querySelectorAll('#viewTbl tbody tr td strong:first-child'), function(el){
      return el.textContent.trim();
    });
    if (tblNames.length) {
      items = cat.filter(function(x){
        return tblNames.some(function(n){ return n && x.name && (x.name.indexOf(n) === 0 || n.indexOf(x.name) === 0); });
      });
    }
    if (!items.length && h1Txt) {
      var token = h1Txt.split(' ')[0];
      items = cat.filter(function(x){ return x.brand && x.brand.indexOf(token) !== -1; });
    }
    if (!items.length) return;

    var scored = items.filter(function(x){ return typeof x.score === 'number'; }).sort(function(a, b){ return b.score - a.score; });
    var best = scored[0] || items[0];
    var cheapest = items.slice().sort(function(a, b){ return parseUnitNum(a.unit) - parseUnitNum(b.unit); })[0] || items[0];

    // Extract top active keywords
    var kwDefs = ['视黄醛','视黄醇','玻色因','维 C','烟酰胺','蓝铜','胜肽','神经酰胺','积雪草','二裂酵母','水杨酸','果酸','壬二酸','熊果苷','曲酸','防晒','角鲨烷','马齿苋','青刺果','灵芝'];
    var hay = items.map(function(x){ return (x.actives||'') + ' ' + (x.use||''); }).join(' ');
    var hits = kwDefs.filter(function(k){ return hay.toLowerCase().indexOf(k.toLowerCase().replace(' ', '')) !== -1 || hay.indexOf(k) !== -1; }).slice(0, 4);
    if (!hits.length) hits = ['核心功效体系'];

    var bar = document.createElement('div');
    bar.id = 'deBrandQuick';
    bar.className = 'de-br-quick';
    bar.setAttribute('aria-label', '品牌 3 秒速读决策');
    bar.innerHTML =
      '<div class="de-bq-cell">' +
        '<span class="de-bq-idx">01 · 循证最高分</span>' +
        '<span class="de-bq-name" title="' + esc(best.name) + '">' + esc(best.name) + '</span>' +
        '<span class="de-bq-meta"><strong>' + (best.score != null ? Number(best.score).toFixed(1) + ' / 10' : '—') + '</strong> · ' + esc(best.unit || '—') + '</span>' +
      '</div>' +
      '<div class="de-bq-cell">' +
        '<span class="de-bq-idx">02 · 单价最亲民</span>' +
        '<span class="de-bq-name" title="' + esc(cheapest.name) + '">' + esc(cheapest.name) + '</span>' +
        '<span class="de-bq-meta"><strong>' + esc(cheapest.unit || '—') + '</strong> · ' + (cheapest.score != null ? Number(cheapest.score).toFixed(1) + ' / 10' : '—') + '</span>' +
      '</div>' +
      '<div class="de-bq-cell">' +
        '<span class="de-bq-idx">03 · 核心成分路径</span>' +
        '<div class="de-bq-tags">' + hits.map(function(t){ return '<span class="de-bq-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<span class="de-bq-meta">点击下方任意单品可展开完整参数</span>' +
      '</div>';
    sec.insertBefore(bar, sec.firstChild);

    // Add hairline visual score bars inside #viewTbl score cells
    document.querySelectorAll('#viewTbl tbody tr').forEach(function(tr){
      var td = tr.lastElementChild;
      if (!td || td.querySelector('.de-tbl-sbar')) return;
      var m = td.textContent.match(/([\d.]+)\s*\/\s*10/);
      if (!m) return;
      var val = parseFloat(m[1]);
      var pct = Math.max(10, Math.min(100, (val / 10) * 100));
      var sb = document.createElement('div');
      sb.className = 'de-tbl-sbar';
      sb.innerHTML = '<i style="width:' + pct.toFixed(1) + '%"></i>';
      td.appendChild(sb);
    });
  }

  function run(){
    enhanceAtlas();
    enhanceBrandDossier();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(run, 80); });
  else setTimeout(run, 80);
})();
