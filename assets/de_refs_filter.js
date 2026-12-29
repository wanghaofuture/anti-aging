/* assets/de_refs_filter.js — 全站唯一文献相关性筛选口径（v68）
 * 确保 index.html (#stRefs)、evidence.html 与 evidence_excluded.html 数字 100% 一致
 */
(function (global) {
  'use strict';

  var OFF_TOPIC_RE = /kills?\s+bacteria|virulence|qsec|limosilactobacillus|antibacterial|antimicrobial|psoriasiform|psoriasis|langerhans|chitosan-coated|il-10-loaded|plga\s+nanoparticles|gut\s+microbial|jak2\/stat3|th17\b|vet\s+res|veterinary|carcinoma|melanoma|glioma|hepatocyte|arthritis|diabetic\s+wound|tumor\b|cancer\b|mouse\s+model|murine\b|zebrafish|in\s+vitro\s+evaluation.*apoptosis/i;
  var CORE_SKIN_RE = /skin|derm|photoaging|wrinkle|collagen|retino|tretinoin|retinal|adapalene|bakuchiol|ascorbic|vitamin\s*c|ferulic|niacinamide|sunscreen|spf\b|uva\b|uvb\b|visible\s*light|pigment|melasma|tranexamic|arbutin|kojic|azelaic|ceramide|barrier|tewl|panthenol|centella|madecassoside|peptide|pro-xylane|glycolic|salicylic|lactic|mandelic|aha\b|bha\b|pha\b|exfoliat|acne|rosacea|护肤|抗老|光老化|防晒|视黄|a醇|a醛|维\s*c|烟酰胺|玻色因|胜肽|蓝铜|神经酰胺|屏障|色沉|淡斑|果酸|水杨酸/i;

  function isAutoItem(r) {
    var s = ((r && r.cat) || '') + ' ' + ((r && r.summary) || '') + ' ' + ((r && r.grade) || '');
    return /自动|机器人|PubMed 实时|新收录/.test(s) || /^AUTO|^R\d{2,}|^A\d+/i.test(String((r && r.id) || ''));
  }

  function checkRelevance(r) {
    var auto = isAutoItem(r);
    if (!auto) return { relevant: true, auto: false, reason: '' };
    var hay = [r.title || '', r.summary || '', r.journal || '', r.pathway || ''].join(' ');
    var offHit = hay.match(OFF_TOPIC_RE);
    if (offHit) {
      return { relevant: false, auto: true, reason: '命中非护肤排除词（' + offHit[0].trim() + '）' };
    }
    if (!CORE_SKIN_RE.test(hay)) {
      return { relevant: false, auto: true, reason: '未命中日常护肤或抗老核心关键词' };
    }
    return { relevant: true, auto: true, reason: '' };
  }

  function partitionRefs(rawList) {
    var arr = Array.isArray(rawList) ? rawList : ((rawList && (rawList.refs || rawList.items)) || []);
    var relevant = [];
    var excluded = [];
    arr.forEach(function (it) {
      var o = Object.assign({}, it);
      var rel = checkRelevance(o);
      o._auto = rel.auto;
      o._relevant = rel.relevant;
      o._excludeReason = rel.reason;
      if (rel.relevant) relevant.push(o);
      else excluded.push(o);
    });
    return { relevant: relevant, excluded: excluded, totalRaw: arr.length };
  }

  global.DERefsFilter = {
    VERSION: '68.0.0',
    OFF_TOPIC_RE: OFF_TOPIC_RE,
    CORE_SKIN_RE: CORE_SKIN_RE,
    isAutoItem: isAutoItem,
    checkRelevance: checkRelevance,
    partitionRefs: partitionRefs
  };
})(typeof window !== 'undefined' ? window : globalThis);
