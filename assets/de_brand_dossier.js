/* assets/de_brand_dossier.js — v79 全站 26 品牌页统一智能渲染与高定详情抽屉引擎 */
(function () {
  'use strict';
  var cfg = window.DE_BRAND_CFG || {};
  var CAT = Array.isArray(window.FULL_CATALOG) ? window.FULL_CATALOG : [];
  if (!cfg.brandKey || !CAT.length) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function $(id) { return document.getElementById(id); }
  function slotText(s) {
    if (s === 'am') return '日间';
    if (s === 'pm') return '夜间';
    return '早晚通用';
  }
  function parseUnitNum(u) {
    var m = String(u || '').match(/([\d.]+)/);
    return m ? parseFloat(m[1]) : Infinity;
  }
  function isEst(p) {
    var r = String(p.retail || '');
    return Boolean(p.is_estimate) || r.indexOf('估算') !== -1 || r.indexOf('参考') !== -1;
  }

  var items = CAT.filter(function (x) { return x.brand === cfg.brandKey; });
  var scores = items.map(function (x) { return Number(x.score); }).filter(function (n) { return !isNaN(n) && n > 0; });
  var avg = scores.length ? (scores.reduce(function (a, b) { return a + b; }, 0) / scores.length).toFixed(1) : '—';
  var max = scores.length ? Math.max.apply(null, scores).toFixed(1) : '—';
  var min = scores.length ? Math.min.apply(null, scores).toFixed(1) : '—';

  // 1) KPI 单行（绝无重复单元格）
  var kpiRoot = $('bdKpis');
  if (kpiRoot) {
    kpiRoot.innerHTML =
      '<div class="bd-kpi"><strong>' + items.length + '</strong><span>收录单品总数</span></div>' +
      '<div class="bd-kpi"><strong>' + avg + '</strong><span>品牌平均循证分</span></div>' +
      '<div class="bd-kpi"><strong>' + max + '</strong><span>单品最高分</span></div>' +
      '<div class="bd-kpi"><strong>' + min + '</strong><span>单品最低分</span></div>';
  }

  // 2) 3 秒速读决策条 + AI 品牌速评
  var best = items.slice().sort(function (a, b) { return (Number(b.score) || 0) - (Number(a.score) || 0); })[0];
  var cheapest = items.slice().sort(function (a, b) { return parseUnitNum(a.unit) - parseUnitNum(b.unit); })[0];
  var qRoot = $('bdQuick');
  if (qRoot && best && cheapest) {
    qRoot.innerHTML =
      '<div class="bd-qcell is-click" id="bdPickBest">' +
        '<span class="bd-qlbl">01 · 循证最高分</span>' +
        '<div class="bd-qname">' + esc(best.name) + '</div>' +
        '<div class="bd-qmeta"><strong>' + (best.score != null ? Number(best.score).toFixed(1) + ' / 10' : '—') + '</strong> · ' + esc(best.unit || '—') + '</div>' +
        '<span class="bd-qgo">点击查看完整参数 →</span>' +
      '</div>' +
      '<div class="bd-qcell is-click" id="bdPickValue">' +
        '<span class="bd-qlbl">02 · 单价最亲民</span>' +
        '<div class="bd-qname">' + esc(cheapest.name) + '</div>' +
        '<div class="bd-qmeta"><strong>' + esc(cheapest.unit || '—') + '</strong> · ' + (cheapest.score != null ? Number(cheapest.score).toFixed(1) + ' / 10' : '—') + '</div>' +
        '<span class="bd-qgo">点击查看完整参数 →</span>' +
      '</div>' +
      '<div class="bd-qcell">' +
        '<span class="bd-qlbl">03 · 品牌智能点评 <span class="de-ai-mark">AI 洞察</span></span>' +
        '<p class="bd-ai-verdict" id="bdAiVerdict">基于该品牌全部 ' + items.length + ' 款收录单品的公开成分与统一单价，一键生成「适合谁买 / 优先选哪款 / 哪款不必强冲」的省流结论。</p>' +
        '<button type="button" class="bd-ai-btn" id="bdAiVerdictBtn">✦ 生成 AI 省流结论</button>' +
      '</div>';

    $('bdPickBest').addEventListener('click', function () { openDrawer(best); });
    $('bdPickValue').addEventListener('click', function () { openDrawer(cheapest); });

    $('bdAiVerdictBtn').addEventListener('click', function () {
      var btn = this;
      var out = $('bdAiVerdict');
      btn.disabled = true;
      btn.textContent = 'AI 分析中…';
      out.textContent = '正在结合该品牌 ' + items.length + ' 款单品的循证分、单价与你的个人档案生成结论…';
      var listTxt = items.map(function (x) {
        return x.name + '（评分 ' + (x.score || '—') + '，单价 ' + (x.unit || '—') + '，核心：' + (x.actives || '—') + '）';
      }).join('；');
      var prof = '';
      try { if (window.DEProfile && DEProfile.contextText()) prof = DEProfile.contextText(); } catch (e) {}
      var prompt = '请用干练高级、接地气的 3 句话点评护肤品牌「' + cfg.brandKey + '」：\n1) 这牌子最适合什么肤质/需求？\n2) 最值得买哪 1 款？\n3) 理性避坑或平替提示。\n仅基于以下站内数据，不要编造浓度和官方价：\n' + listTxt + (prof ? '\n用户档案：' + prof : '');
      var req = window.deFetchGemini
        ? window.deFetchGemini({ prompt: prompt, context: '品牌档案页 AI 省流速评，3 句话直给结论，不构成医疗诊断。', temperature: 0.45 }, { retries: 1, timeoutMs: 14000 })
        : fetch('https://anti-aging-proxy.netlify.app/.netlify/functions/gemini', {
            method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: JSON.stringify({ prompt: prompt, context: '品牌档案页 AI 省流速评，3 句话直给结论。' })
          }).then(function (r) { return r.json(); });
      req.then(function (d) {
        btn.disabled = false;
        btn.textContent = '↻ 重新生成点评';
        if (d && d.reply) out.textContent = String(d.reply).trim();
        else out.textContent = 'AI 暂未返回结论，请稍后再试。';
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = '↻ 重试 AI 点评';
        out.textContent = '暂时连不上 AI 代理，请稍后再试。';
      });
    });
  }

  // 3) 筛选 / 排序 / 视图切换（卡片 vs 对比表）
  var curSlot = 'all';
  var curSort = 'score';
  var curView = 'cards';

  function filtered() {
    var arr = items.filter(function (x) {
      if (curSlot === 'all') return true;
      return (x.slot || 'both') === curSlot;
    });
    if (curSort === 'score') arr.sort(function (a, b) { return (Number(b.score) || 0) - (Number(a.score) || 0); });
    else if (curSort === 'price') arr.sort(function (a, b) { return parseUnitNum(a.unit) - parseUnitNum(b.unit); });
    return arr;
  }

  function renderProducts() {
    var list = filtered();
    var cWrap = $('bdCards');
    var tWrap = $('bdTblWrap');
    var tBody = $('bdTblBody');
    if (cWrap) {
      cWrap.style.display = curView === 'cards' ? 'grid' : 'none';
      cWrap.innerHTML = list.length ? list.map(function (p) {
        var est = isEst(p);
        var sc = (typeof p.score === 'number') ? p.score : null;
        var pct = sc != null ? Math.max(10, Math.min(100, sc * 10)) : 0;
        return '<button type="button" class="bd-card" data-pid="' + esc(p.id) + '">' +
          '<div class="bd-card-top">' +
            '<span class="bd-slot">' + slotText(p.slot) + '</span>' +
            '<span class="bd-ver ' + (est ? '' : 'ok') + '">' + (est ? '参考估算' : '公开核验') + '</span>' +
          '</div>' +
          '<h3>' + esc(p.name) + '</h3>' +
          '<p class="bd-card-act">' + esc(p.actives || '—') + (p.use ? ' — ' + esc(p.use) : '') + '</p>' +
          '<div class="bd-sbar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
          '<div class="bd-card-foot">' +
            '<span class="bd-price">' + esc(p.unit || '—') + '</span>' +
            '<span class="bd-score">' + (sc != null ? sc.toFixed(1) + ' / 10' : '—') + '</span>' +
          '</div>' +
          '<div class="bd-card-cta"><span>' + esc(p.retail || '') + '</span><span>查看详情 →</span></div>' +
        '</button>';
      }).join('') : '<div style="padding:36px;color:#6D6D6D;grid-column:1/-1;text-align:center;">该时段暂无收录单品，请切换筛选条件。</div>';
      cWrap.querySelectorAll('.bd-card').forEach(function (el) {
        el.addEventListener('click', function () {
          var id = el.getAttribute('data-pid');
          var p = items.find(function (x) { return String(x.id) === id; });
          if (p) openDrawer(p);
        });
      });
    }
    if (tWrap && tBody) {
      tWrap.style.display = curView === 'table' ? 'block' : 'none';
      tBody.innerHTML = list.map(function (p) {
        var est = isEst(p);
        var sc = (typeof p.score === 'number') ? p.score : null;
        var pct = sc != null ? Math.max(10, Math.min(100, sc * 10)) : 0;
        return '<tr data-pid="' + esc(p.id) + '">' +
          '<td><strong>' + esc(p.name) + '</strong><div style="font-size:11.5px;color:#8A8194;margin-top:2px;">' + slotText(p.slot) + '</div></td>' +
          '<td>' + esc(p.actives || '—') + '</td>' +
          '<td class="num">' + esc(p.retail || '—') + '</td>' +
          '<td class="num"><strong>' + esc(p.unit || '—') + '</strong></td>' +
          '<td><span class="bd-ver ' + (est ? '' : 'ok') + '">' + (est ? '参考估算' : '公开核验') + '</span></td>' +
          '<td class="num"><span class="sc-val">' + (sc != null ? sc.toFixed(1) + ' / 10' : '—') + '</span><div class="sc-mini"><i style="width:' + pct.toFixed(1) + '%"></i></div></td>' +
        '</tr>';
      }).join('');
      tBody.querySelectorAll('tr').forEach(function (tr) {
        tr.addEventListener('click', function () {
          var id = tr.getAttribute('data-pid');
          var p = items.find(function (x) { return String(x.id) === id; });
          if (p) openDrawer(p);
        });
      });
    }
  }

  document.querySelectorAll('#bdSlotChips .bd-chip').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curSlot = btn.getAttribute('data-slot');
      document.querySelectorAll('#bdSlotChips .bd-chip').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
      renderProducts();
    });
  });
  if ($('bdSortSel')) {
    $('bdSortSel').addEventListener('change', function () { curSort = this.value; renderProducts(); });
  }
  document.querySelectorAll('#bdViewSwitch .bd-vbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curView = btn.getAttribute('data-view');
      document.querySelectorAll('#bdViewSwitch .bd-vbtn').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
      renderProducts();
    });
  });
  renderProducts();

  // 4) 自动同路径平替推荐（直取全库 137 款）
  function renderDupes() {
    var root = $('bdDupeGrid');
    if (!root) return;
    var pairs = [];
    items.forEach(function (p) {
      var pCost = Number(p.monthly_cost) || 0;
      var pTags = Array.isArray(p.tags) ? p.tags : [];
      if (pCost <= 0 || !pTags.length) return;
      var bestAlt = null;
      var bestOverlap = 0;
      CAT.forEach(function (c) {
        if (c.brand === cfg.brandKey) return;
        var cCost = Number(c.monthly_cost) || 0;
        if (cCost <= 0 || cCost >= pCost * 0.85) return;
        var cTags = Array.isArray(c.tags) ? c.tags : [];
        var ov = cTags.filter(function (t) { return pTags.indexOf(t) !== -1; }).length;
        if (ov > bestOverlap || (ov === bestOverlap && ov > 0 && bestAlt && (Number(c.score) || 0) > (Number(bestAlt.score) || 0))) {
          bestOverlap = ov; bestAlt = c;
        }
      });
      if (bestAlt) pairs.push({ src: p, alt: bestAlt, saveYr: Math.round((pCost - Number(bestAlt.monthly_cost)) * 12) });
    });
    pairs.sort(function (a, b) { return b.saveYr - a.saveYr; });
    var top = pairs.slice(0, 4);
    var sec = $('bdDupeSec');
    if (!top.length) { if (sec) sec.style.display = 'none'; return; }
    root.innerHTML = top.map(function (x) {
      return '<div class="bd-dupe-card">' +
        '<div class="bd-dupe-pair">' +
          '<div><strong>' + esc(x.src.name) + '</strong><span>' + esc(x.src.unit || '—') + ' · ' + (x.src.score || '—') + ' 分</span></div>' +
          '<span style="color:#8A8194;font-weight:700;">→</span>' +
          '<div><strong>' + esc(x.alt.brand) + ' · ' + esc(x.alt.name) + '</strong><span>' + esc(x.alt.unit || '—') + ' · ' + (x.alt.score || '—') + ' 分</span></div>' +
        '</div>' +
        '<span class="bd-dupe-save">一年预估约省 ¥' + x.saveYr + '</span>' +
      '</div>';
    }).join('');
  }
  renderDupes();

  // 5) 高定产品详情抽屉
  var backdrop = $('bdBackdrop');
  var drawer = $('bdDrawer');
  function closeDrawer() {
    if (backdrop) backdrop.classList.remove('is-open');
    if (drawer) drawer.classList.remove('is-open');
    document.body.classList.remove('de-drawer-open');
  }
  if (backdrop) backdrop.addEventListener('click', closeDrawer);
  if ($('bdDrClose')) $('bdDrClose').addEventListener('click', closeDrawer);

  function openDrawer(p) {
    if (!drawer || !backdrop) return;
    $('bdDrKicker').textContent = (cfg.cn || p.brand) + ' · ' + slotText(p.slot);
    $('bdDrTitle').textContent = p.name || '单品详情';
    var est = isEst(p);
    var sc = (typeof p.score === 'number') ? p.score.toFixed(1) : '—';
    var d = p.score_dims || null;
    var dimsHtml = '';
    if (d && (d.ev != null || d.syn != null || d.use != null || d.val != null)) {
      var rows = [
        ['临床循证', d.ev],
        ['配方协同', d.syn],
        ['场景依从', d.use],
        ['性价比', d.val]
      ].filter(function (r) { return r[1] != null; });
      dimsHtml = '<div class="bd-dr-sec"><h4>四维循证评分拆解</h4>' + rows.map(function (r) {
        var v = Number(r[1]);
        var pct = Math.max(0, Math.min(100, v * 10));
        return '<div class="bd-dim-row"><span>' + r[0] + '</span><div class="bd-dim-track"><i style="width:' + pct.toFixed(1) + '%"></i></div><strong>' + v.toFixed(1) + '</strong></div>';
      }).join('') + '</div>';
    }
    var tags = Array.isArray(p.tags) ? p.tags : [];
    var shelf = [];
    try { shelf = JSON.parse(localStorage.getItem('de_my_shelf_v1') || '[]'); } catch (e) {}
    var inShelf = shelf.some(function (x) { return x && x.id === p.id; });

    $('bdDrBody').innerHTML =
      '<div class="bd-dr-kpis">' +
        '<div class="bd-dr-kpi"><span>综合循证分</span><strong>' + sc + '</strong></div>' +
        '<div class="bd-dr-kpi"><span>统一折算单价</span><strong>' + esc(p.unit || '—') + '</strong></div>' +
        '<div class="bd-dr-kpi"><span>推荐使用时段</span><strong>' + slotText(p.slot) + '</strong></div>' +
      '</div>' +
      dimsHtml +
      '<div class="bd-dr-sec"><h4>核心配方与规格</h4>' +
        '<div class="bd-kv"><span>核心活性成分</span><strong>' + esc(p.actives || '—') + '</strong></div>' +
        (p.use ? '<div class="bd-kv"><span>主打用途</span><strong>' + esc(p.use) + '</strong></div>' : '') +
        '<div class="bd-kv"><span>整瓶参考价</span><strong>' + esc(p.retail || '—') + '</strong></div>' +
        '<div class="bd-kv"><span>价格核验状态</span><strong>' + (est ? '参考估算' : '公开核验') + '</strong></div>' +
        (p.monthly_cost ? '<div class="bd-kv"><span>预估月均花费</span><strong>¥' + Math.round(Number(p.monthly_cost)) + ' / 月</strong></div>' : '') +
        (p.ev ? '<div class="bd-kv"><span>证据等级</span><strong>' + esc(p.ev) + '</strong></div>' : '') +
      '</div>' +
      (tags.length ? '<div class="bd-dr-sec" style="border-bottom:0;"><h4>功效标签</h4><div class="bd-tags">' + tags.map(function (t) { return '<span class="bd-tag">' + esc(t) + '</span>'; }).join('') + '</div></div>' : '');

    var acts = $('bdDrActions');
    acts.innerHTML =
      '<button type="button" class="bd-dbtn primary' + (inShelf ? ' is-done' : '') + '" id="bdDrShelfBtn">' + (inShelf ? '✓ 已在我的护肤柜' : '+ 加入我的护肤柜（待购）') + '</button>' +
      '<a class="bd-dbtn" href="./tools.html#dePkStudio">去双品 PK 对比 →</a>' +
      '<button type="button" class="bd-dbtn" id="bdDrAiBtn">✦ 问 AI 这款值不值</button>';

    $('bdDrShelfBtn').addEventListener('click', function () {
      var list = [];
      try { list = JSON.parse(localStorage.getItem('de_my_shelf_v1') || '[]'); } catch (e) {}
      if (!list.some(function (x) { return x && x.id === p.id; })) {
        list.push({ id: p.id, name: p.name, brand: p.brand, actives: p.actives || '', slot: p.slot || 'both', monthly_cost: p.monthly_cost || 0, status: 'wishlist', opened: '', added_at: new Date().toISOString().slice(0, 10) });
        try { localStorage.setItem('de_my_shelf_v1', JSON.stringify(list)); } catch (e) {}
      }
      this.textContent = '✓ 已在我的护肤柜';
      this.classList.add('is-done');
    });
    $('bdDrAiBtn').addEventListener('click', function () {
      var prompt = '请结合循证数据与统一单价（' + (p.unit || '') + '），评估 ' + p.brand + ' ' + p.name + '（核心活性：' + (p.actives || '') + '）值不值得买、适合什么肤质以及有哪些平替？';
      closeDrawer();
      var aiFab = $('de-ai-fab');
      var aiDrawer = $('de-ai-drawer');
      var inp = $('deAiInput');
      var aiForm = $('deAiForm');
      if (aiDrawer && inp) {
        if (!aiDrawer.classList.contains('is-open')) {
          if (aiFab) aiFab.click(); else aiDrawer.classList.add('is-open');
        }
        setTimeout(function () {
          inp.value = prompt;
          inp.focus();
          if (aiForm && aiForm.requestSubmit) aiForm.requestSubmit();
        }, 120);
      }
    });

    backdrop.classList.add('is-open');
    drawer.classList.add('is-open');
    document.body.classList.add('de-drawer-open');
  }
})();
