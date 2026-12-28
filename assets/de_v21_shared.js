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
    btn.title = '拍成分表/瓶身，让 AI 扒成分看值不值'; btn.setAttribute('aria-label', '上传成分表或瓶身图片'); btn.textContent = '📷';
    var bar = document.createElement('div');
    bar.className = 'de-mm-bar'; bar.id = 'deMmBar'; bar.style.display = 'none';
    form.parentNode.insertBefore(bar, form);
    form.insertBefore(btn, inp);
    form.appendChild(fileInput);
    var pending = null;
    function clearPending(){ pending = null; bar.style.display = 'none'; bar.innerHTML = ''; fileInput.value = ''; }
    btn.addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('change', function(){
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      btn.textContent = '…';
      compressImage(f, 1280, 0.82).then(function(res){
        pending = res; btn.textContent = '📷'; bar.style.display = 'flex';
        bar.innerHTML = '<img class="de-mm-thumb" src="' + res.dataUrl + '" alt="已选图片"><span>已加载图片，直接点发送即可扒成分/看冲突</span><button type="button" id="deMmCancel">取消</button>';
        var cb = document.getElementById('deMmCancel'); if (cb) cb.onclick = clearPending;
        inp.focus();
      }).catch(function(){ btn.textContent = '📷'; clearPending(); });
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
