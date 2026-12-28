/* assets/de_interaction_engine.js — 纯前端零依赖成分机制识别、冲突检测与7天早晚排班引擎 (v58) */
(function (global) {
  'use strict';

  var MECHANISMS = [
    {
      id: 'RET_STRONG', label: '强效维 A（A醇/A醛/处方酸）', short: '强效维A',
      irritancy: 4.5, pregLevel: 'block', slotPref: 'pm', isPotent: true, group: 'retinoid',
      keywords: ['视黄醇', '视黄醛', 'a醇', 'a醛', 'retinol', 'retinal', 'retinaldehyde', 'tretinoin', 'adapalene', '阿达帕林', '维a酸', '他扎罗汀', 'tazarotene', 'alpharet'],
      exclude: ['补骨脂酚', '缓冲', '修护封层', '搭配', '棕榈酸酯', '丙酸酯', '乙酸酯', '视黄酰视黄酸酯']
    },
    {
      id: 'RET_MILD', label: '温和维 A 衍生物（HPR/视黄酯）', short: '温和维A',
      irritancy: 2.5, pregLevel: 'block', slotPref: 'pm', isPotent: true, group: 'retinoid',
      keywords: ['视黄酰视黄酸酯', 'r-retinoate', '羟基频哪酮视黄酸酯', 'hpr', 'granactive retinoid', 'retinyl palmitate', 'retinyl propionate', 'retinyl acetate', '视黄醇棕榈酸酯', '视黄醇丙酸酯', '视黄酯'],
      exclude: []
    },
    {
      id: 'BAK', label: '植物类 A（补骨脂酚）', short: '补骨脂酚',
      irritancy: 0.8, pregLevel: 'caution', slotPref: 'both', isPotent: false, group: 'bak',
      keywords: ['补骨脂酚', 'bakuchiol'],
      exclude: []
    },
    {
      id: 'VITC_LAA', label: '原型左旋维 C（L-AA）', short: '原型维C',
      irritancy: 3, pregLevel: 'safe', slotPref: 'am', isPotent: true, group: 'vitc',
      keywords: ['原型维c', '原型左旋', '左旋c', '左旋维c', 'l-aa', 'ascorbic acid', 'l-ascorbic', '抗坏血酸', 'cef', 'pcf', 'scf', '10%左旋', '15%左旋', '20%左旋', '早c'],
      exclude: ['乙基', '糖苷', '葡糖苷', '四异棕榈酸酯', '磷酸酯', '抗坏血酸葡糖苷', 'map', 'sap', 'thd', '衍生物', 'aa2g']
    },
    {
      id: 'VITC_DERIV', label: '维 C 衍生物（乙基/AA2G/VC-IP）', short: '维C衍生物',
      irritancy: 0.8, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'vitc',
      keywords: ['乙基维c', '3-o-ethyl ascorbic', 'ethyl ascorbic', 'aa2g', '抗坏血酸葡糖苷', 'ascorbyl glucoside', 'vc-ip', '抗坏血酸四异棕榈酸酯', 'ascorbyl tetraisopalmitate', 'thd', 'sap', 'map', '维c衍生物', 'super c'],
      exclude: []
    },
    {
      id: 'AHA', label: '果酸（乙醇酸/乳酸/杏仁酸）', short: '果酸',
      irritancy: 4, pregLevel: 'caution', slotPref: 'pm', isPotent: true, group: 'acid',
      keywords: ['果酸', '乙醇酸', '甘醇酸', '乳酸', '杏仁酸', '酒石酸', 'glycolic acid', 'glycolic', 'lactic acid', 'mandelic acid', 'mandelic', 'tartaric acid', 'aha'],
      exclude: ['透明质酸', '玻尿酸', '脂肪酸', '传明酸', '曲酸', '阿魏酸', '壬二酸', '酸橙', '乳酸杆菌', '乳酸菌', '氨基酸', '柠檬酸钠', '透明质酸钠']
    },
    {
      id: 'BHA', label: '水杨酸 / 辛酰水杨酸', short: '水杨酸',
      irritancy: 3.2, pregLevel: 'caution', slotPref: 'pm', isPotent: true, group: 'acid',
      keywords: ['水杨酸', 'bha', 'salicylic acid', 'salicylic', '辛酰水杨酸', 'lha', 'capryloyl salicylic'],
      exclude: ['水杨酸苄酯', '水杨酸乙基己酯']
    },
    {
      id: 'PHA', label: '多羟基酸（PHA/乳糖酸）', short: 'PHA',
      irritancy: 1.5, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'pha',
      keywords: ['葡萄糖酸内酯', '乳糖酸', 'pha', 'gluconolactone', 'lactobionic'],
      exclude: []
    },
    {
      id: 'AZELAIC', label: '壬二酸（杜鹃花酸）', short: '壬二酸',
      irritancy: 2, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'azelaic',
      keywords: ['壬二酸', '杜鹃花酸', 'azelaic acid', 'azelaic', 'azelaoyl'],
      exclude: []
    },
    {
      id: 'BRIGHTEN', label: '焕亮淡斑（377/熊果苷/传明酸/曲酸）', short: '焕亮淡斑',
      irritancy: 1.5, pregLevel: 'caution', slotPref: 'both', isPotent: false, group: 'brighten',
      keywords: ['377', '苯乙基间苯二酚', '熊果苷', 'arbutin', '传明酸', '氨甲环酸', '凝血酸', 'tranexamic', '曲酸', 'kojic', '光甘草定', 'glabridin', '间苯二酚', 'thiamidol'],
      exclude: []
    },
    {
      id: 'NIA', label: '烟酰胺（维生素 B3）', short: '烟酰胺',
      irritancy: 1, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'nia',
      keywords: ['烟酰胺', '维b3', '维生素b3', 'niacinamide', 'nicotinamide', 'vb3'],
      exclude: []
    },
    {
      id: 'PROX', label: '玻色因（Pro-Xylane）', short: '玻色因',
      irritancy: 0, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'prox',
      keywords: ['玻色因', '普拉西因', 'pro-xylane', 'proxylane', '羟丙基四氢吡喃三醇', 'hydroxypropyl tetrahydropyrantriol'],
      exclude: []
    },
    {
      id: 'PEP_CU', label: '蓝铜胜肽（GHK-Cu）', short: '蓝铜胜肽',
      irritancy: 0.5, pregLevel: 'safe', slotPref: 'pm', isPotent: false, group: 'copper',
      keywords: ['蓝铜', '蓝铜胜肽', 'ghk-cu', 'ghk', '铜肽', '三肽-1铜', 'copper tripeptide-1', 'copper tripeptide'],
      exclude: ['硫酸铜', '氧化铜', '葡萄糖酸铜', 'copper sulfate']
    },
    {
      id: 'PEP_SIG', label: '信号肽 / 神经肽 / 环肽', short: '多肽紧致',
      irritancy: 0, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'peptide',
      keywords: ['信号肽', '神经肽', '环肽', '六胜肽', '九肽', '五胜肽', '棕榈酰', '乙酰基六肽', 'matrixyl', 'argireline', 'snap-8', '多肽', '胜肽', 'peptide'],
      exclude: ['蓝铜', 'ghk-cu', '铜肽', '三肽-1铜', 'copper tripeptide']
    },
    {
      id: 'BARRIER', label: '屏障修护（神经酰胺/B5/积雪草/脂质）', short: '屏障修护',
      irritancy: -1.5, pregLevel: 'safe', slotPref: 'both', isPotent: false, group: 'barrier',
      keywords: ['神经酰胺', '胆固醇', '脂肪酸', '2:4:2', 'b5', '泛醇', 'panthenol', '积雪草', '羟基积雪草苷', '角鲨烷', 'squalane', '依克多因', 'ectoin', '红没药醇', 'bisabolol', 'ceramide', 'madecassoside', '温泉水', '益生元'],
      exclude: []
    },
    {
      id: 'SPF', label: '广谱防晒（UVA/UVB）', short: '广谱防晒',
      irritancy: 0, pregLevel: 'safe', slotPref: 'am', isPotent: false, group: 'spf',
      keywords: ['防晒', 'spf', 'pa+', '氧化锌', '二氧化钛', 'zinc oxide', 'titanium dioxide', 'avobenzone', 'tinosorb', 'uvinul', 'mexoryl', 'sunscreen', 'anthelios', '光保护'],
      exclude: []
    }
  ];

  var MECH_MAP = {};
  MECHANISMS.forEach(function (m) { MECH_MAP[m.id] = m; });

  function pairKey(a, b) {
    return a < b ? a + '+' + b : b + '+' + a;
  }

  var PAIR_RULES_LIST = [
    // 刺激叠加风险 (RISK_IRRIT)
    { a: 'RET_STRONG', b: 'AHA', level: 'RISK_IRRIT', pen: 38, title: '强效维 A + 果酸叠加刺激', reason: '两者都会加速角质更新并扰动屏障脂质，同一晚叠涂极易出现刺痛、泛红和爆皮。', fix: '不要同一晚叠涂。建议按周错开：例如周一/四用果酸，周三/六用维 A，中间至少间隔 1 晚纯修护。' },
    { a: 'RET_STRONG', b: 'BHA', level: 'RISK_IRRIT', pen: 34, title: '强效维 A + 水杨酸叠加刺激', reason: '水杨酸脂溶性剥脱叠加维 A 促更新，对干皮和敏感肌容易造成干燥脱屑。', fix: '建议分开晚上使用；若出油较多且已建立耐受，也可把水杨酸只点涂在 T 区或错开日期。' },
    { a: 'RET_MILD', b: 'AHA', level: 'RISK_IRRIT', pen: 24, title: '温和维 A + 果酸建议错晚', reason: '虽然温和维 A 刺激度较低，但叠加果酸仍可能放大干痒与紧绷感。', fix: '新手建议隔晚交替使用，并在使用后叠加一层不含酸的修护面霜。' },
    { a: 'RET_MILD', b: 'BHA', level: 'RISK_IRRIT', pen: 22, title: '温和维 A + 水杨酸建议错晚', reason: '同时推动更新与疏通角质，屏障偏薄时容易泛红。', fix: '更稳妥的做法是分开日期，或局部点涂水杨酸，全脸留给温和维 A。' },
    { a: 'AHA', b: 'BHA', level: 'RISK_IRRIT', pen: 32, title: '果酸 + 水杨酸双重刷酸风险', reason: '同时叠加两类剥脱酸容易造成过度去角质，降低皮肤自身锁水能力。', fix: '一般无需同一晚叠涂。选一瓶即可，或把水杨酸局部点涂在黑头/闭口区。' },
    { a: 'VITC_LAA', b: 'AHA', level: 'RISK_IRRIT', pen: 26, title: '原型维 C + 果酸低 pH 叠加偏刺激', reason: '原型左旋维 C 本身偏低 pH，再叠果酸会显著提高刺痛感。', fix: '直接早晚分流：早上原型维 C + 防晒，晚上果酸，中间不要同层叠涂。' },
    { a: 'VITC_LAA', b: 'BHA', level: 'RISK_IRRIT', pen: 24, title: '原型维 C + 水杨酸低 pH 偏刺激', reason: '两类酸性配方叠加对薄皮和泛红期不友好。', fix: '早上用原型维 C + 防晒，晚上用水杨酸，避开同一步骤叠涂。' },
    { a: 'RET_STRONG', b: 'VITC_LAA', level: 'RISK_IRRIT', pen: 20, title: '原型维 C + 强效维 A 建议早 C 晚 A', reason: '同时放晚上会增加刺激负担，且不利于发挥维 C 的日间光保护价值。', fix: '最经典的排法就是「早 C 晚 A」：早上原型维 C + 防晒，晚上维 A。' },

    // pH 或稳定性折损 (RISK_PH)
    { a: 'PEP_CU', b: 'VITC_LAA', level: 'RISK_PH', pen: 20, title: '蓝铜胜肽 + 原型维 C 易失活', reason: '低 pH 的原型左旋维 C 可能导致蓝铜胜肽中的铜离子解离，让两瓶精华效果双双打折。', fix: '不用舍弃任何一瓶，直接早晚错开：早上原型维 C + 防晒，晚上蓝铜胜肽。' },
    { a: 'PEP_CU', b: 'AHA', level: 'RISK_PH', pen: 20, title: '蓝铜胜肽 + 果酸 pH 冲突', reason: '酸性环境会破坏蓝铜胜肽结构，影响修护与紧致表现。', fix: '请错开使用：果酸放晚上（一周 1–2 次），蓝铜胜肽放早上或非酸修护晚。' },
    { a: 'PEP_CU', b: 'BHA', level: 'RISK_PH', pen: 18, title: '蓝铜胜肽 + 水杨酸建议错开', reason: '酸性水杨酸配方可能降低蓝铜胜肽稳定性。', fix: '水杨酸局部或隔晚使用，蓝铜胜肽安排在其他时段。' },
    { a: 'PEP_CU', b: 'AZELAIC', level: 'RISK_PH', pen: 14, title: '蓝铜胜肽 + 壬二酸建议错时段', reason: '壬二酸配方通常偏酸且质地厚重，与蓝铜胜肽同层叠加可能影响肤感与吸收。', fix: '早晚错开，或等待 15 分钟以上再叠加。' },
    { a: 'VITC_LAA', b: 'NIA', level: 'RISK_PH', pen: 10, title: '原型维 C + 烟酰胺留意潮红反应', reason: '现代工艺下并不绝对“失效”，但在极低 pH 同层高浓叠加时，少数人会短暂泛红或刺痒。', fix: '耐受好可间隔 5–10 分钟叠涂；容易泛红就早上维 C、晚上烟酰胺。' },

    // 黄金协同 (SYNERGY)
    { a: 'VITC_LAA', b: 'SPF', level: 'SYNERGY', pen: -14, title: '原型维 C + 广谱防晒：日间光保护搭档', reason: '维 C 辅助中和自由基，补足防晒未拦截的紫外线损伤，抗光老性价比极高。', fix: '推荐早间固定流程：洁面 → 原型维 C → 轻薄保湿（可选）→ 足量防晒。' },
    { a: 'VITC_DERIV', b: 'SPF', level: 'SYNERGY', pen: -10, title: '维 C 衍生物 + 防晒：温和早 C', reason: '温和提亮抗氧同时减少刺激，适合敏感肌与新手日常早间坚持。', fix: '每天早上使用，涂完防晒等待成膜即可。' },
    { a: 'RET_STRONG', b: 'BARRIER', level: 'SYNERGY', pen: -14, title: '强效维 A + 屏障修护：经典缓冲搭档', reason: '神经酰胺、泛醇 B5 和生理脂质能减少水分流失，显著提高维 A 耐受度。', fix: '推荐「三明治缓冲法」：修护霜薄涂打底 → 维 A → 再薄涂一层修护霜封层。' },
    { a: 'RET_MILD', b: 'BARRIER', level: 'SYNERGY', pen: -10, title: '温和维 A + 屏障修护：新手稳妥组合', reason: '温和更新配合修护脂质，更容易长期坚持而不中途烂脸。', fix: '晚上先用修护乳液打底，再薄涂温和维 A。' },
    { a: 'RET_STRONG', b: 'NIA', level: 'SYNERGY', pen: -10, title: '维 A + 烟酰胺：耐受与提亮协同', reason: '低至中浓度烟酰胺（2%–5%）可辅助强韧屏障、改善暗沉，缓解维 A 初期干痒。', fix: '晚间可先用烟酰胺打底，吸收后再上维 A；高浓（10%）敏肌需先局部测试。' },
    { a: 'AHA', b: 'BARRIER', level: 'SYNERGY', pen: -10, title: '果酸 + 屏障修护：刷酸后安抚', reason: '刷酸后补充神经酰胺与脂质，有助减少脱皮和外油内干。', fix: '刷酸等待吸收后薄涂温和修护霜，避开厚重闷痘型封闭膏。' },
    { a: 'BHA', b: 'BARRIER', level: 'SYNERGY', pen: -10, title: '水杨酸 + 屏障修护：控油兼顾稳态', reason: '平衡水杨酸带来的干燥紧绷感，减少屏障被过度剥离。', fix: 'T 区点涂水杨酸后，全脸使用清爽型修护保湿乳。' },
    { a: 'RET_STRONG', b: 'SPF', level: 'SYNERGY', pen: -12, title: '晚间维 A + 白天防晒：抗老闭环', reason: '维 A 促更新期间白天对紫外线更敏感，不涂够防晒会让抗老效果大打折扣。', fix: '坚持晚间用维 A，次日白天足量涂抹广谱防晒。' },
    { a: 'PROX', b: 'PEP_SIG', level: 'SYNERGY', pen: -8, title: '玻色因 + 信号肽：温和紧致双通路', reason: '性质温和、pH 要求低，兼顾饱满度与纹路管理，敏肌与新手也很友好。', fix: '早晚皆可安心叠加，不需要刻意等待时间。' },
    { a: 'PROX', b: 'BARRIER', level: 'SYNERGY', pen: -8, title: '玻色因 + 屏障修护：温和饱满修护', reason: '几乎零刺激，非常适合换季敏感、孕期或刷酸/光电后的平稳维护期。', fix: '早晚都能叠涂，作为日常主力保湿抗老步骤。' },
    { a: 'AZELAIC', b: 'NIA', level: 'SYNERGY', pen: -8, title: '壬二酸 + 烟酰胺：泛红痘印温和搭档', reason: '兼顾控油、匀净肤色与舒缓红印，是耐受度较高且温和的常见组合。', fix: '晚间先用烟酰胺保湿，再局部或薄涂壬二酸。' },
    { a: 'BAK', b: 'BARRIER', level: 'SYNERGY', pen: -8, title: '补骨脂酚 + 屏障修护：温和类 A 方案', reason: '刺激度远低于传统视黄醇，配合神经酰胺/积雪草更容易坚持。', fix: '早晚皆可搭配使用（备孕/孕期请结合个体情况保守选择）。' },
    { a: 'PEP_CU', b: 'BARRIER', level: 'SYNERGY', pen: -8, title: '蓝铜胜肽 + 屏障修护：舒缓紧致', reason: '蓝铜胜肽与中性温和修护体系相容性极佳，有助于安抚脆弱肌。', fix: '避开酸类和原型维 C，放早间或夜间修护日即可。' }
  ];

  var PAIR_RULES = {};
  PAIR_RULES_LIST.forEach(function (r) { PAIR_RULES[pairKey(r.a, r.b)] = r; });

  function normalizeText(str) {
    return String(str || '').toLowerCase().replace(/\s+/g, ' ');
  }

  /**
   * 去除排他词片段后再做关键词匹配，彻底解决“透明质酸/阿魏酸/脂肪酸/酸橙茶”误判果酸的问题
   */
  function matchMechanism(rawText, mech) {
    var t = normalizeText(rawText);
    if (!t) return false;
    var cleaned = t;
    if (mech.exclude && mech.exclude.length) {
      mech.exclude.forEach(function (ex) {
        var e = normalizeText(ex);
        if (e) cleaned = cleaned.split(e).join(' ');
      });
    }
    for (var i = 0; i < mech.keywords.length; i++) {
      var kw = normalizeText(mech.keywords[i]);
      if (kw && cleaned.indexOf(kw) >= 0) return true;
    }
    return false;
  }

  /** 统一 slot 字段映射：支持历史中文值与标准 am/pm/both */
  function normalizeSlot(slot) {
    var s = String(slot || '').toLowerCase().trim();
    if (!s) return 'both';
    if (s === 'am' || s.indexOf('早') >= 0 || s.indexOf('日') >= 0 || s.indexOf('防晒') >= 0 || s.indexOf('维c') >= 0 || s.indexOf('抗氧') >= 0) return 'am';
    if (s === 'pm' || s.indexOf('晚') >= 0 || s.indexOf('夜') >= 0 || s.indexOf('维a') >= 0 || s.indexOf('酸类') >= 0 || s.indexOf('角质') >= 0) return 'pm';
    return 'both';
  }

  function extractMechanisms(item) {
    if (!item) return { id: '', name: '', mechanisms: [], slotPref: 'both', irritancy: 0 };
    var text = (typeof item === 'string')
      ? item
      : [item.brand || '', item.name || '', item.actives || ''].join(' ');
    var found = [];
    var irr = 0;
    MECHANISMS.forEach(function (m) {
      if (matchMechanism(text, m)) {
        found.push(m.id);
        irr += m.irritancy;
      }
    });
    // 如果同时识别到原型维 C 和衍生物，保留更具体的（比如明确说乙基维 C 时 exclude 已过滤原型）
    var hasRetStrong = found.indexOf('RET_STRONG') >= 0;
    if (hasRetStrong) {
      found = found.filter(function (id) { return id !== 'RET_MILD'; });
    }
    var pref = (typeof item === 'object' && item.slot) ? normalizeSlot(item.slot) : 'both';
    if (pref === 'both' && found.length) {
      if (found.indexOf('SPF') >= 0 || found.indexOf('VITC_LAA') >= 0) pref = 'am';
      else if (found.indexOf('RET_STRONG') >= 0 || found.indexOf('RET_MILD') >= 0 || found.indexOf('AHA') >= 0 || found.indexOf('BHA') >= 0) pref = 'pm';
    }
    var displayName = (typeof item === 'string')
      ? item
      : ((item.brand ? item.brand + ' ' : '') + (item.name || '未命名单品')).trim();
    return {
      id: (typeof item === 'object' && item.id) ? String(item.id) : '',
      name: displayName,
      brand: (typeof item === 'object' && item.brand) ? String(item.brand) : '',
      actives: (typeof item === 'object' && item.actives) ? String(item.actives) : '',
      mechanisms: found,
      slotPref: pref,
      irritancy: Math.round(irr * 10) / 10
    };
  }

  function safeParse(k, fallback) {
    try {
      var v = global.localStorage && global.localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }

  function readUserContext() {
    var profile = safeParse('de_user_profile_v1', {}) || {};
    var shelfRaw = safeParse('de_my_shelf_v1', []) || [];
    if (!Array.isArray(shelfRaw)) shelfRaw = [];
    var activeShelf = shelfRaw.filter(function (x) {
      if (!x) return false;
      var st = x.status || (x.opened ? 'active' : 'wishlist');
      return st === 'active';
    });
    var hist = safeParse('de_skin_history_v1', []) || [];
    if (!Array.isArray(hist)) hist = [];
    var skinTrend = { red: null, deltaRed: null, oil: null, tex: null, dull: null, date: '' };
    if (hist.length) {
      var latest = hist[0] || {};
      var r0 = (typeof latest.red === 'number') ? latest.red : ((typeof latest.redScore === 'number') ? latest.redScore : null);
      var o0 = (typeof latest.oil === 'number') ? latest.oil : ((typeof latest.oilScore === 'number') ? latest.oilScore : null);
      var t0 = (typeof latest.tex === 'number') ? latest.tex : ((typeof latest.texScore === 'number') ? latest.texScore : null);
      var d0 = (typeof latest.dull === 'number') ? latest.dull : ((typeof latest.dullScore === 'number') ? latest.dullScore : null);
      skinTrend.red = r0;
      skinTrend.oil = o0;
      skinTrend.tex = t0;
      skinTrend.dull = d0;
      skinTrend.date = latest.dt || latest.date || '';
      if (hist.length >= 2 && r0 !== null) {
        var prev = hist[1] || {};
        var r1 = (typeof prev.red === 'number') ? prev.red : ((typeof prev.redScore === 'number') ? prev.redScore : null);
        if (r1 !== null) skinTrend.deltaRed = Math.round((r0 - r1) * 10) / 10;
      }
    }
    var redFlags = Array.isArray(profile.redFlags) ? profile.redFlags : [];
    return {
      profile: {
        skinType: profile.skinType || '',
        tolerance: profile.tolerance || '',
        redFlags: redFlags,
        hasPreg: redFlags.indexOf('preg') >= 0,
        hasAcute: redFlags.indexOf('acute') >= 0,
        hasProc: redFlags.indexOf('proc') >= 0,
        hasDrug: redFlags.indexOf('drug') >= 0
      },
      activeShelf: activeShelf,
      skinTrend: skinTrend
    };
  }

  function applyRedlineCheck(mechIds, ctx) {
    var notes = [];
    var blocked = false;
    var p = (ctx && ctx.profile) || {};
    var st = (ctx && ctx.skinTrend) || {};

    if (p.hasPreg && (mechIds.indexOf('RET_STRONG') >= 0 || mechIds.indexOf('RET_MILD') >= 0)) {
      blocked = true;
      notes.push('孕哺/备孕期红线：维 A 衍生物建议暂停，可替换为玻色因、信号肽或神经酰胺修护。');
    }
    if (p.hasDrug && (mechIds.indexOf('RET_STRONG') >= 0 || mechIds.indexOf('AHA') >= 0 || mechIds.indexOf('BHA') >= 0)) {
      blocked = true;
      notes.push('处方维 A 用药期：叠加非处方维 A 或剥脱酸风险很高，请先停用并咨询皮肤科医生。');
    }
    if (p.hasAcute && mechIds.some(function (id) { return MECH_MAP[id] && MECH_MAP[id].irritancy >= 2.5; })) {
      blocked = true;
      notes.push('急性泛红/刺痛期：请暂停所有刺激性猛药，仅保留温和洁面、屏障修护与物理/温和防晒。');
    }
    if (p.hasProc && mechIds.some(function (id) { return ['RET_STRONG', 'AHA', 'BHA', 'VITC_LAA'].indexOf(id) >= 0; })) {
      blocked = true;
      notes.push('近 14 天光电/刷酸恢复期：建议暂停猛药，优先使用泛醇 B5 / 神经酰胺 / 积雪草修护。');
    }
    if (st.red !== null && (st.red >= 65 || (st.deltaRed !== null && st.deltaRed >= 6))) {
      notes.push('测肤红度提醒：近期泛红偏高（' + st.red + (st.deltaRed !== null ? '，较上次 ' + (st.deltaRed > 0 ? '+' : '') + st.deltaRed : '') + '），建议主动降频并增加修护缓冲夜。');
    }
    return { blocked: blocked, notes: notes };
  }

  function levelLabel(lvl) {
    return {
      BLOCK: '红线停用',
      RISK_IRRIT: '需错晚 / 慎叠',
      RISK_PH: '避开同层叠涂',
      SAFE_LOW: '低风险可叠',
      SYNERGY: '黄金协同'
    }[lvl] || '可搭配';
  }

  function analyzePair(a, b, ctx) {
    ctx = ctx || readUserContext();
    var mA = MECH_MAP[a] ? [a] : extractMechanisms(a).mechanisms;
    var mB = MECH_MAP[b] ? [b] : extractMechanisms(b).mechanisms;
    var allIds = mA.concat(mB.filter(function (x) { return mA.indexOf(x) < 0; }));
    var red = applyRedlineCheck(allIds, ctx);
    var p = ctx.profile || {};
    var st = ctx.skinTrend || {};

    var bestRule = null;
    var levelRank = { BLOCK: 5, RISK_IRRIT: 4, RISK_PH: 3, SAFE_LOW: 1, SYNERGY: 2 };
    mA.forEach(function (ia) {
      mB.forEach(function (ib) {
        var r = PAIR_RULES[pairKey(ia, ib)];
        if (r && (!bestRule || levelRank[r.level] > levelRank[bestRule.level])) {
          bestRule = r;
        }
      });
    });

    // 同机制重复检测（区分猛药 vs 温和成分）
    var sameId = null;
    if (mA.length && mB.length) {
      for (var i = 0; i < mA.length; i++) {
        if (mB.indexOf(mA[i]) >= 0) { sameId = mA[i]; break; }
      }
    }

    var level = 'SAFE_LOW';
    var score = 12;
    var title = '未见明显冲突，可按质地顺序叠加';
    var reason = '这两个成分的起效机制与 pH 区间相容度较高，日常无需刻意分开。';
    var fix = '按「清爽水/精华 → 乳液/面霜 →（早上）防晒」顺序薄涂即可。';

    if (red.blocked) {
      level = 'BLOCK';
      score = 96;
      title = '命中个人安全红线，建议暂缓叠加';
      reason = red.notes[0];
      fix = '当前阶段优先做基础修护与防晒，避开维 A 与剥脱酸类；温和抗老可先选玻色因或信号肽。';
    } else if (bestRule) {
      level = bestRule.level;
      title = bestRule.title;
      reason = bestRule.reason;
      fix = bestRule.fix;
      score = Math.max(5, Math.min(92, 22 + bestRule.pen));
    } else if (sameId && MECH_MAP[sameId]) {
      var sm = MECH_MAP[sameId];
      if (sm.isPotent) {
        level = 'RISK_IRRIT';
        score = 62;
        title = '同类猛药重复：' + sm.short;
        reason = '同时叠加两瓶' + sm.short + '容易让刺激翻倍，却未必带来双倍抗老收益。';
        fix = '保留一瓶主力即可，或按晚间隔开（不要在同一晚连涂两瓶）。';
      } else {
        level = 'SAFE_LOW';
        score = 10;
        title = '同类型温和成分：可精简预算';
        reason = '两者都偏向' + sm.short + '方向，温和可叠涂，不会打架。';
        fix = '如果想省钱省步骤，留一瓶肤感更喜欢的就够用。';
      }
    }

    // 画像动态风险加权
    var ctxNotes = red.notes.slice();
    if (!red.blocked) {
      if (p.skinType === 'sens' && level === 'RISK_IRRIT') {
        score = Math.min(95, score + 14);
        ctxNotes.push('敏感肌加权：你的档案标记为敏感倾向，建议先隔 2 晚测试或进一步降低频率。');
      }
      if (p.skinType === 'dry' && allIds.some(function (id) { return id === 'RET_STRONG' || id === 'AHA'; })) {
        score = Math.min(95, score + 8);
        ctxNotes.push('干皮提示：搭配神经酰胺/角鲨烷修护霜打底或封层会更舒适。');
      }
      if (p.tolerance === 'beginner' && allIds.some(function (id) { return MECH_MAP[id] && MECH_MAP[id].isPotent; })) {
        score = Math.min(95, score + 10);
        ctxNotes.push('新手建议：从每周 1–2 次低频起步，观察 48 小时无刺痛泛红再逐步加频。');
      }
      if (p.tolerance === 'high' && level === 'RISK_IRRIT') {
        score = Math.max(30, score - 10);
      }
      if (st.red !== null && st.red >= 65 && level === 'RISK_IRRIT') {
        score = Math.min(95, score + 10);
      }
    }

    return {
      level: level,
      levelLabel: levelLabel(level),
      riskScore: Math.round(score),
      title: title,
      reason: reason,
      fix: fix,
      contextNotes: ctxNotes
    };
  }

  function auditRoutine(items, ctx) {
    ctx = ctx || readUserContext();
    var list = (Array.isArray(items) ? items : []).map(function (it) {
      var ex = extractMechanisms(it);
      ex.raw = it;
      return ex;
    });

    var findings = [];
    var seenPair = {};
    var redFlagsTriggered = [];
    var maxScore = 0;
    var sumPotent = 0;
    var hasSpf = false, hasBarrier = false;
    var allMechSet = {};

    list.forEach(function (it) {
      var hasP = false;
      it.mechanisms.forEach(function (mid) {
        allMechSet[mid] = true;
        if (mid === 'SPF') hasSpf = true;
        if (mid === 'BARRIER') hasBarrier = true;
        if (MECH_MAP[mid] && MECH_MAP[mid].isPotent) hasP = true;
      });
      if (hasP) sumPotent++;
      var r = applyRedlineCheck(it.mechanisms, ctx);
      if (r.blocked) {
        redFlagsTriggered.push(it.name + '：' + r.notes[0]);
        maxScore = 96;
      }
    });

    // 产品两两组合检测
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        var A = list[i], B = list[j];
        A.mechanisms.forEach(function (ma) {
          B.mechanisms.forEach(function (mb) {
            if (ma === mb && MECH_MAP[ma] && MECH_MAP[ma].isPotent) {
              var dk = 'DUP:' + ma;
              if (!seenPair[dk]) {
                seenPair[dk] = true;
                findings.push({
                  level: 'RISK_IRRIT', levelLabel: '同类猛药重复',
                  pair: [ma, mb], items: [A.name, B.name],
                  title: '同时在用两瓶「' + MECH_MAP[ma].short + '」',
                  fix: '保留一瓶主力即可，或严格错开不同晚上使用，避免叠加刺激。'
                });
                maxScore = Math.max(maxScore, 58);
              }
            }
            var rule = PAIR_RULES[pairKey(ma, mb)];
            if (rule && rule.level !== 'SYNERGY') {
              var rk = pairKey(ma, mb);
              if (!seenPair[rk]) {
                seenPair[rk] = true;
                findings.push({
                  level: rule.level, levelLabel: levelLabel(rule.level),
                  pair: [ma, mb], items: [A.name, B.name],
                  title: rule.title, fix: rule.fix
                });
                maxScore = Math.max(maxScore, rule.level === 'RISK_IRRIT' ? 72 : 48);
              }
            }
          });
        });
      }
    }

    // 补充黄金协同提示（最多 2 条）
    var synCount = 0;
    Object.keys(allMechSet).forEach(function (ma) {
      Object.keys(allMechSet).forEach(function (mb) {
        if (ma >= mb || synCount >= 2) return;
        var rule = PAIR_RULES[pairKey(ma, mb)];
        if (rule && rule.level === 'SYNERGY') {
          synCount++;
          findings.push({
            level: 'SYNERGY', levelLabel: '黄金协同',
            pair: [ma, mb], items: [],
            title: rule.title, fix: rule.fix
          });
        }
      });
    });

    var gaps = [];
    var hasActivesNeedingSpf = allMechSet.RET_STRONG || allMechSet.RET_MILD || allMechSet.AHA || allMechSet.BHA || allMechSet.BRIGHTEN;
    if (list.length > 0 && !hasSpf) {
      gaps.push({
        code: 'NO_SPF',
        msg: hasActivesNeedingSpf
          ? '清单里含有促更新/焕亮成分，但还没有防晒。白天防晒不足会让晚上用的抗老精华事倍功半。'
          : '在用清单里还没看到防晒。足量防晒是所有抗老方案里性价比最高的一步。'
      });
      maxScore = Math.max(maxScore, hasActivesNeedingSpf ? 52 : 25);
    }
    if (sumPotent >= 2 && !hasBarrier) {
      gaps.push({
        code: 'NO_BARRIER',
        msg: '当前清单有 ' + sumPotent + ' 款高活性猛药，建议备一瓶神经酰胺/B5/积雪草修护霜做缓冲与兜底。'
      });
      maxScore = Math.max(maxScore, 55);
    }

    var p = ctx.profile || {};
    var st = ctx.skinTrend || {};
    var riskScore = list.length ? (maxScore || 18) : 0;
    if (redFlagsTriggered.length) riskScore = 96;
    else {
      if (p.skinType === 'sens' && sumPotent >= 2) riskScore = Math.min(92, riskScore + 12);
      if (st.red !== null && st.red >= 65 && sumPotent >= 1) riskScore = Math.min(92, riskScore + 10);
      if (st.deltaRed !== null && st.deltaRed >= 6 && sumPotent >= 1) riskScore = Math.min(92, riskScore + 8);
    }

    var riskTier = 'safe';
    if (redFlagsTriggered.length || riskScore >= 85) riskTier = 'block';
    else if (riskScore >= 60) riskTier = 'high';
    else if (riskScore >= 35) riskTier = 'caution';

    // 排序：红线/刺激/pH 在前，协同在后
    var rank = { BLOCK: 0, RISK_IRRIT: 1, RISK_PH: 2, SAFE_LOW: 3, SYNERGY: 4 };
    findings.sort(function (x, y) { return (rank[x.level] || 9) - (rank[y.level] || 9); });

    return {
      riskScore: Math.round(riskScore),
      riskTier: riskTier,
      items: list,
      findings: findings,
      gaps: gaps,
      redFlagsTriggered: redFlagsTriggered,
      potentCount: sumPotent,
      hasSpf: hasSpf,
      hasBarrier: hasBarrier
    };
  }

  function buildSchedule(items, ctx) {
    ctx = ctx || readUserContext();
    var audit = auditRoutine(items, ctx);
    var p = ctx.profile || {};
    var st = ctx.skinTrend || {};
    var amOrder = [];
    var paused = [];
    var retItems = [], acidItems = [], copperItems = [], barrierItems = [], mildPmItems = [];

    audit.items.forEach(function (it) {
      var r = applyRedlineCheck(it.mechanisms, ctx);
      if (r.blocked) {
        var alt = '建议暂时停用，改用温和的玻色因、信号肽或神经酰胺修护霜过渡。';
        if (p.hasPreg && (it.mechanisms.indexOf('RET_STRONG') >= 0 || it.mechanisms.indexOf('RET_MILD') >= 0)) {
          alt = '孕哺/备孕期禁用维 A，可替换为玻色因、信号肽或屏障修护面霜。';
        }
        paused.push({ name: it.name, reason: r.notes[0], alt: alt });
        return;
      }
      var m = it.mechanisms;
      var isSpf = m.indexOf('SPF') >= 0;
      var isVitc = m.indexOf('VITC_LAA') >= 0 || m.indexOf('VITC_DERIV') >= 0;
      var isRet = m.indexOf('RET_STRONG') >= 0 || m.indexOf('RET_MILD') >= 0;
      var isAcid = m.indexOf('AHA') >= 0 || m.indexOf('BHA') >= 0;
      var isCopper = m.indexOf('PEP_CU') >= 0;
      var isBarrier = m.indexOf('BARRIER') >= 0;

      if (isSpf) {
        amOrder.push({ rank: 90, name: it.name, mech: '广谱防晒', note: '早间最后一步，足量约 1g / 两根手指长度' });
      } else if (isVitc) {
        amOrder.push({ rank: 10, name: it.name, mech: m.indexOf('VITC_LAA') >= 0 ? '原型维C' : '维C衍生物', note: '洁面擦干后第一步涂抹，辅助日间抗氧' });
      } else if (isRet) {
        retItems.push(it);
      } else if (isAcid) {
        acidItems.push(it);
      } else if (isCopper) {
        copperItems.push(it);
      } else if (isBarrier) {
        barrierItems.push(it);
        amOrder.push({ rank: 60, name: it.name, mech: '屏障修护', note: '保湿打底，防晒前薄涂即可' });
      } else {
        var note = '早晚皆可按先水后乳顺序薄涂';
        if (it.slotPref === 'pm') {
          mildPmItems.push(it);
        } else {
          amOrder.push({ rank: 30, name: it.name, mech: m.length && MECH_MAP[m[0]] ? MECH_MAP[m[0]].short : '功效保湿', note: note });
          mildPmItems.push(it);
        }
      }
    });

    amOrder.sort(function (a, b) { return a.rank - b.rank; });
    amOrder = amOrder.map(function (x, i) { return { step: i + 1, name: x.name, mech: x.mech, note: x.note }; });
    if (!audit.hasSpf) {
      amOrder.push({ step: amOrder.length + 1, name: '需补充：广谱防晒（SPF30+ / PA+++）', mech: '缺失提醒', note: '白天不涂防晒，晚间抗老效果易打折扣' });
    }

    var barrierName = barrierItems.length ? barrierItems[0].name : '温和修护保湿霜';
    var gentleNames = mildPmItems.map(function (x) { return x.name; });
    var isConservative = (p.skinType === 'sens' || p.tolerance === 'beginner' || (st.red !== null && st.red >= 65) || (st.deltaRed !== null && st.deltaRed >= 6));

    // 生成 7 天 PM 轮换
    var days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var pattern;
    if (!retItems.length && !acidItems.length) {
      pattern = copperItems.length
        ? ['copper', 'repair', 'copper', 'repair', 'copper', 'repair', 'repair']
        : ['repair', 'repair', 'repair', 'repair', 'repair', 'repair', 'repair'];
    } else if (isConservative) {
      if (retItems.length && acidItems.length) pattern = ['acid', 'repair', 'repair', 'retinoid', 'repair', 'repair', 'repair'];
      else if (retItems.length) pattern = ['retinoid', 'repair', 'repair', 'retinoid', 'repair', 'repair', 'repair'];
      else pattern = ['acid', 'repair', 'repair', 'acid', 'repair', 'repair', 'repair'];
    } else if (p.tolerance === 'high' && !(st.red !== null && st.red >= 55)) {
      if (retItems.length && acidItems.length) pattern = ['retinoid', 'acid', 'repair', 'retinoid', 'retinoid', 'repair', 'repair'];
      else if (retItems.length) pattern = ['retinoid', 'retinoid', 'repair', 'retinoid', 'retinoid', 'repair', 'repair'];
      else pattern = ['acid', 'repair', 'acid', 'repair', 'acid', 'repair', 'repair'];
    } else {
      if (retItems.length && acidItems.length) pattern = ['acid', 'retinoid', 'repair', 'repair', 'acid', 'retinoid', 'repair'];
      else if (retItems.length) pattern = ['retinoid', 'repair', 'retinoid', 'repair', 'retinoid', 'repair', 'repair'];
      else pattern = ['acid', 'repair', 'acid', 'repair', 'repair', 'repair', 'repair'];
    }

    var pmWeek = days.map(function (d, idx) {
      var mode = pattern[idx];
      var prods = [];
      var tip = '';
      if (mode === 'retinoid') {
        prods = [retItems[idx % retItems.length].name, barrierName];
        tip = isConservative ? '建议三明治缓冲：先薄涂修护打底 → 维 A → 再薄涂封层。' : '洁面擦干后上维 A，等待吸收后叠涂修护霜。';
      } else if (mode === 'acid') {
        prods = [acidItems[idx % acidItems.length].name, barrierName];
        tip = '薄涂或局部点涂酸类，避开眼周与鼻翼嘴角，随后补涂修护。';
      } else if (mode === 'copper' && copperItems.length) {
        prods = [copperItems[0].name].concat(barrierItems.length ? [barrierName] : []);
        tip = '当晚避开低 pH 酸类与原型维 C，安心发挥紧致修护作用。';
      } else {
        if (copperItems.length && idx % 2 === 1) prods.push(copperItems[0].name);
        else prods = prods.concat(gentleNames.slice(0, 2));
        prods.push(barrierName);
        tip = '纯修护缓冲夜：停掉所有猛药，把精力留给保湿与屏障稳态。';
      }
      var modeLabel = { retinoid: '维 A 夜', acid: '刷酸夜', copper: '铜肽夜', repair: '修护缓冲夜' }[mode];
      return { day: d, mode: mode, modeLabel: modeLabel, products: prods, tip: tip };
    });

    var summaryText = isConservative
      ? '已按「稳妥耐受模式」生成：每周保留充足修护缓冲夜，错开猛药冲突。'
      : (p.tolerance === 'high' ? '已按「进阶耐受模式」生成：维 A 与酸类严格错晚，保留每周修护日。' : '已按「均衡循环模式」生成：兼顾抗老效率与屏障恢复节奏。');

    return {
      audit: audit,
      amOrder: amOrder,
      pmWeek: pmWeek,
      paused: paused,
      summaryText: summaryText
    };
  }

  /**
   * 健壮提取 AI 成分表识别回复末尾的 <<<JSON:{...}>>> 结构
   * - 即使模型漏写闭合 >>> 或包了 markdown 代码块也能恢复
   * - 彻底清理残留 <<<JSON: 标签，绝不暴露给用户
   */
  function parseInciReply(rawTxt) {
    var raw = String(rawTxt || '');
    var jsonStr = '';
    var cleanTxt = raw;
    var closedMatch = raw.match(/<<<JSON:([\s\S]*?)>>>/i);
    if (closedMatch) {
      jsonStr = closedMatch[1].trim();
      cleanTxt = raw.replace(/<<<JSON:[\s\S]*?>>>/i, '').trim();
    } else {
      var openIdx = raw.search(/<<<JSON:/i);
      if (openIdx >= 0) {
        jsonStr = raw.slice(openIdx).replace(/^<<<JSON:/i, '').trim();
        cleanTxt = raw.slice(0, openIdx).trim();
      }
    }
    var parsed = null;
    if (jsonStr) {
      var cleaned = jsonStr
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/,\s*([}\]])/g, '$1')
        .trim();
      try {
        parsed = JSON.parse(cleaned);
      } catch (e1) {
        var objMatch = cleaned.match(/\{[\s\S]*\}/);
        if (objMatch) {
          try { parsed = JSON.parse(objMatch[0].replace(/,\s*([}\]])/g, '$1')); } catch (e2) { parsed = null; }
        }
      }
    }
    if (parsed && typeof parsed === 'object') {
      parsed.brand = String(parsed.brand || '待确认').trim();
      parsed.name = String(parsed.name || '识别单品').trim();
      parsed.actives = String(parsed.actives || '').trim();
      parsed.slot = normalizeSlot(parsed.slot);
      parsed.risks = Array.isArray(parsed.risks) ? parsed.risks.map(function (r) { return String(r); }).slice(0, 6) : [];
      parsed.conceptOnly = Boolean(parsed.conceptOnly);
    }
    return { cleanText: cleanTxt, parsed: parsed, hasJsonTag: Boolean(jsonStr) };
  }

  global.DEInteraction = {
    VERSION: '58.0.0',
    MECHANISMS: MECHANISMS,
    MECH_MAP: MECH_MAP,
    PAIR_RULES: PAIR_RULES,
    PAIR_RULES_LIST: PAIR_RULES_LIST,
    normalizeSlot: normalizeSlot,
    extractMechanisms: extractMechanisms,
    readUserContext: readUserContext,
    analyzePair: analyzePair,
    auditRoutine: auditRoutine,
    buildSchedule: buildSchedule,
    parseInciReply: parseInciReply
  };
})(typeof window !== 'undefined' ? window : globalThis);
