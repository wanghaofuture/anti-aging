/* live_fx.js — 零依赖实时汇率与统一单位成本引擎（离线自动回退至 prices.json） */
(function () {
  var CACHE_KEY = "ea_live_fx_cache_v1";
  var TTL_MS = 6 * 60 * 60 * 1000; // 6 小时缓存，秒开不卡顿

  function renderBadge(text, isLive) {
    var el = document.getElementById("fxStatusBadge");
    if (!el) return;
    el.textContent = text;
    el.setAttribute("data-live", isLive ? "1" : "0");
  }

  function applyRates(rates, dateStr, isLive) {
    window.EA_FX = { rates: rates, date: dateStr, isLive: isLive };
    var label = isLive
      ? "汇率实时同步（" + dateStr + "）· 官价基于公开参考价"
      : "离线缓存汇率（" + dateStr + "）· 官价基于公开参考价";
    renderBadge(label, isLive);
    try {
      document.dispatchEvent(new CustomEvent("ea:fx-ready", { detail: window.EA_FX }));
    } catch (e) {}
  }

  function loadFallback() {
    fetch("./prices.json", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var rts = d.fx_rates || { USD: 6.71, GBP: 8.56, CHF: 7.70, JPY: 0.0415, CNY: 1 };
        applyRates(rts, d.updated_at || "本地基线", false);
      })
      .catch(function () {
        applyRates({ USD: 6.71, GBP: 8.56, CHF: 7.70, JPY: 0.0415, CNY: 1 }, "本地基线", false);
      });
  }

  function init() {
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && cached.ts && (Date.now() - cached.ts < TTL_MS) && cached.rates) {
        applyRates(cached.rates, cached.date, true);
        return;
      }
    } catch (e) {}

    if (typeof fetch !== "function" || location.protocol === "file:") {
      loadFallback();
      return;
    }

    fetch("https://open.er-api.com/v6/latest/CNY", { mode: "cors" })
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (data) {
        if (!data || data.result !== "success" || !data.rates) throw new Error("shape");
        var r = data.rates;
        // Convert from "1 CNY = x Foreign" to "1 Foreign = y CNY"
        var fx = {
          CNY: 1,
          USD: r.USD ? +(1 / r.USD).toFixed(4) : 6.71,
          GBP: r.GBP ? +(1 / r.GBP).toFixed(4) : 8.56,
          CHF: r.CHF ? +(1 / r.CHF).toFixed(4) : 7.70,
          JPY: r.JPY ? +(1 / r.JPY).toFixed(6) : 0.0415,
          EUR: r.EUR ? +(1 / r.EUR).toFixed(4) : 7.35
        };
        var dateStr = (new Date()).toISOString().slice(0, 10);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), rates: fx, date: dateStr }));
        } catch (e) {}
        applyRates(fx, dateStr, true);
      })
      .catch(loadFallback);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
