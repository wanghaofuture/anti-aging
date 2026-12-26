/* fx.js — 实时汇率同步（4s 超时熔断 + 6h 缓存 + data/prices.json 离线兜底） */
(function () {
  var KEY = "de_fx_cache_v1";
  var TTL = 6 * 60 * 60 * 1000;
  var BASE = { CNY: 1, USD: 6.71, GBP: 8.56, CHF: 7.70, JPY: 0.0415, EUR: 7.35 };

  function norm(r) {
    var o = Object.assign({}, BASE, r || {});
    if (!o.JPY && o.JPY_100) o.JPY = +(Number(o.JPY_100) / 100).toFixed(6);
    o.CNY = 1;
    return o;
  }
  function paint(rates, dateStr, isLive, cached) {
    window.DE_FX = { rates: norm(rates), date: dateStr, isLive: !!isLive, fromCache: !!cached };
    var lbl = isLive ? "汇率实时同步 · " + dateStr : (cached ? "缓存汇率 · " + dateStr : "基准汇率 · " + dateStr);
    document.querySelectorAll("[data-fx-status]").forEach(function (el) { el.textContent = lbl; });
    try { document.dispatchEvent(new CustomEvent("de:fx-ready", { detail: window.DE_FX })); } catch (e) {}
  }
  function fetchT(url, ms) {
    if (typeof AbortController !== "function") return fetch(url);
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { signal: c.signal }).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function fallback() {
    if (typeof fetch !== "function" || location.protocol === "file:") { paint(BASE, "本地基准", false, false); return; }
    fetchT("./data/prices.json", 3500)
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { paint(d.fx_rates || BASE, d.updated_at || "本地基准", false, false); })
      .catch(function () { paint(BASE, "本地基准", false, false); });
  }
  function init() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || "null");
      if (c && c.ts && (Date.now() - c.ts < TTL) && c.rates) { paint(c.rates, c.date, false, true); return; }
    } catch (e) {}
    if (typeof fetch !== "function" || location.protocol === "file:") { fallback(); return; }
    fetchT("https://open.er-api.com/v6/latest/CNY", 4000)
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        if (!d || d.result !== "success" || !d.rates) throw 0;
        var r = d.rates;
        var fx = {
          CNY: 1,
          USD: r.USD ? +(1 / r.USD).toFixed(4) : BASE.USD,
          GBP: r.GBP ? +(1 / r.GBP).toFixed(4) : BASE.GBP,
          CHF: r.CHF ? +(1 / r.CHF).toFixed(4) : BASE.CHF,
          JPY: r.JPY ? +(1 / r.JPY).toFixed(6) : BASE.JPY,
          EUR: r.EUR ? +(1 / r.EUR).toFixed(4) : BASE.EUR
        };
        var ds = new Date().toISOString().slice(0, 10);
        try { localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), rates: fx, date: ds })); } catch (e) {}
        paint(fx, ds, true, false);
      })
      .catch(fallback);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
