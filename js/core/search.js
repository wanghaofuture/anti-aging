/* search.js — 全局 Cmd/Ctrl+K 即时归一化检索索引 */
import { getCatalog, loadBrands, loadRefsPartitioned } from './data.js';

const TOOL_ITEMS = [
  { group: '决策工具', title: '智能早晚搭配方案', sub: '按肤质、预算与耐受度匹配', href: '#/tools?tab=quiz' },
  { group: '决策工具', title: '全库筛选与统一单价', sub: '137 款单品 /10ml 与月耗', href: '#/tools?tab=catalog' },
  { group: '决策工具', title: '双品 PK 雷达对比', sub: '4 维评分、成分冲突与年差价', href: '#/tools?tab=pk' },
  { group: '决策工具', title: '库外产品 AI 评估', sub: '联网解析站外任意产品对比', href: '#/tools?tab=ext' },
  { group: '决策工具', title: '成分冲突检测与排班', sub: '16 类活性物与 26 条规则', href: '#/ingredients?tab=conflict' },
  { group: '决策工具', title: '拍成分表 AI 解析', sub: '上传 INCI 图识别刺激与搭配', href: '#/ingredients?tab=inci' },
  { group: '决策工具', title: '防晒用量计算器', sub: '按脸部用量与补涂推算耗尽周期', href: '#/ingredients?tab=spf' },
  { group: '决策工具', title: '本地五区光学测肤 AI', sub: '零上传原图 · CIE Lab 与 ITA°', href: '#/skin-ai' },
  { group: '决策工具', title: '同机制省钱平替', sub: '计算重合度与年度节省金额', href: '#/dupes' },
  { group: '决策工具', title: '我的护肤柜与打卡', sub: 'PAO 效期、月耗与 7 天排班', href: '#/shelf' },
  { group: '决策工具', title: '隐私与加密同步中心', sub: '本地导出、AES-GCM 同步码与清空', href: '#/privacy' }
];

export async function runGlobalSearch(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  const [brands, refsPart] = await Promise.all([loadBrands(), loadRefsPartitioned()]);
  const cat = getCatalog();
  const mechs = (window.DEInteraction?.MECHANISMS) || [];

  if (!q) {
    return [
      ...TOOL_ITEMS.slice(0, 6),
      ...brands.slice(0, 4).map((b) => ({
        group: '热门品牌',
        title: b.brand,
        sub: `${b.origin} · ${b.count} 款 · 均分 ${b.avg.toFixed(1)}`,
        href: `#/brand/${b.slug}`
      }))
    ];
  }

  const out = [];
  TOOL_ITEMS.forEach((t) => {
    if (`${t.title} ${t.sub}`.toLowerCase().includes(q)) out.push(t);
  });

  brands.forEach((b) => {
    if (`${b.brand} ${b.origin} ${b.slug}`.toLowerCase().includes(q)) {
      out.push({
        group: '品牌档案',
        title: b.brand,
        sub: `${b.origin} · ${b.count} 款 · 均分 ${b.avg.toFixed(1)}`,
        href: `#/brand/${b.slug}`
      });
    }
  });

  cat.forEach((p) => {
    if (`${p.brand} ${p.name} ${p.actives} ${p.use} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)) {
      out.push({
        group: '单品库',
        title: `${p.brand} · ${p.name}`,
        sub: `${p.score} 分 · ${p.unit} · ${p.actives}`,
        href: `#/brand/${p.slug}?sku=${encodeURIComponent(p.id)}`,
        skuId: p.id
      });
    }
  });

  mechs.forEach((m) => {
    if (`${m.label || m.name || ''} ${m.id}`.toLowerCase().includes(q)) {
      out.push({
        group: '核心成分机制',
        title: m.label || m.name || m.id,
        sub: `刺激指数 ${m.irritancy} · 建议时段 ${m.slotPref || 'both'}`,
        href: '#/ingredients?tab=wiki'
      });
    }
  });

  (refsPart.relevant || []).forEach((r) => {
    if (`${r.title || ''} ${r.summary || ''} ${r.pathway || ''} ${r.pmid || ''}`.toLowerCase().includes(q)) {
      out.push({
        group: '循证文献',
        title: r.title || r.id,
        sub: `${r.grade || r.cat || ''}${r.year ? ' · ' + r.year : ''}`,
        href: '#/evidence'
      });
    }
  });

  return out.slice(0, 28);
}
