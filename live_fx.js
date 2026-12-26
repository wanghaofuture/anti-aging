/* live_fx.js — 零依赖实时汇率引擎（4s 超时熔断 + 6h 缓存 + prices.json 离线兜底） */
(function () {
  var CACHE_KEY = "ea_live_fx_cache_v3";
  var TTL_MS = 6 * 60 * 60 * 1000;
  var BASE_RATES = { CNY: 1, USD: 6.71, GBP: 8.56, CHF: 7.70, JPY: 0.0415, EUR: 7.35 };

  function normalizeRates(rts) {
    var out = Object.assign({}, BASE_RATES, rts || {});
    if (!out.JPY && out.JPY_100) out.JPY = +(Number(out.JPY_100) / 100).toFixed(6);
    if (!out.JPY_100 && out.JPY) out.JPY_100 = +(Number(out.JPY) * 100).toFixed(4);
    out.CNY = 1;
    return out;
  }

  function renderBadge(text, isLive) {
    var nodes = document.querySelectorAll('#fxStatusBadge, [data-fx-badge="1"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text;
      nodes[i].setAttribute("data-live", isLive ? "1" : "0");
    }
  }

  function applyRates(rates, dateStr, isLive, fromCache) {
    var norm = normalizeRates(rates);
    window.EA_FX = { rates: norm, date: dateStr, isLive: !!isLive, fromCache: !!fromCache };
    var label = isLive
      ? "汇率实时同步（" + dateStr + "）"
      : (fromCache ? "缓存汇率（" + dateStr + "）" : "基准汇率（" + dateStr + "）");
    renderBadge(label, isLive);
    try {
      document.dispatchEvent(new CustomEvent("ea:fx-ready", { detail: window.EA_FX }));
    } catch (e) {}
  }

  function fetchWithTimeout(url, opts, ms) {
    if (typeof AbortController !== "function") return fetch(url, opts);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms);
    var merged = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return fetch(url, merged).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  function loadFallback() {
    if (typeof fetch !== "function" || location.protocol === "file:") {
      applyRates(BASE_RATES, "本地基线", false, false);
      return;
    }
    fetchWithTimeout("./prices.json", { cache: "no-store" }, 3500)
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (d) { applyRates(d.fx_rates || BASE_RATES, d.updated_at || "本地基线", false, false); })
      .catch(function () { applyRates(BASE_RATES, "本地基线", false, false); });
  }

  function init() {
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && cached.ts && (Date.now() - cached.ts < TTL_MS) && cached.rates) {
        applyRates(cached.rates, cached.date, false, true);
        return;
      }
    } catch (e) {}

    if (typeof fetch !== "function" || location.protocol === "file:") {
      loadFallback();
      return;
    }

    fetchWithTimeout("https://open.er-api.com/v6/latest/CNY", { mode: "cors" }, 4000)
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (data) {
        if (!data || data.result !== "success" || !data.rates) throw new Error("shape");
        var r = data.rates;
        var fx = {
          CNY: 1,
          USD: r.USD ? +(1 / r.USD).toFixed(4) : BASE_RATES.USD,
          GBP: r.GBP ? +(1 / r.GBP).toFixed(4) : BASE_RATES.GBP,
          CHF: r.CHF ? +(1 / r.CHF).toFixed(4) : BASE_RATES.CHF,
          JPY: r.JPY ? +(1 / r.JPY).toFixed(6) : BASE_RATES.JPY,
          EUR: r.EUR ? +(1 / r.EUR).toFixed(4) : BASE_RATES.EUR
        };
        var dateStr = (new Date()).toISOString().slice(0, 10);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), rates: fx, date: dateStr }));
        } catch (e) {}
        applyRates(fx, dateStr, true, false);
      })
      .catch(loadFallback);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
