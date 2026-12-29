/* config.js — 全站唯一配置与本地存储键名中心 */
export const APP_VERSION = '3.0.0';
export const SITE_NAME = '循证肌研所';
export const SITE_EN = 'DERMA EVIDENCE LAB';

// 唯一 AI 代理端点（避免在多个页面硬编码）
export const AI_PROXY_URL = 'https://anti-aging-proxy.netlify.app/.netlify/functions/gemini';

// 统一本地存储键名（与旧版 100% 兼容，无损继承老用户数据）
export const STORAGE_KEYS = {
  SHELF:        'de_my_shelf_v1',
  SHELF_LEGACY: 'de_shelf_items',
  PROFILE:      'de_user_profile_v1',
  SKIN_HIST:    'de_skin_history_v1',
  CYCLE_LOG:    'de_cycle_log_v1',
  INCI_HIST:    'de_inci_history_v1',
  EXT_CMP_HIST: 'de_ext_cmp_hist_v1',
  EV_AI_CACHE:  'de_ev_ai_cache_v1',
  FX_CACHE:     'de_fx_cache_v1',
  AI_CFG:       'de_ai_live_cfg',
  AI_HIST:      'de_ai_hist_v1'
};

// 全量备份键列表（修正旧版遗漏 cycle_log 与 ai_hist 的问题）
export const BACKUP_KEYS = [
  STORAGE_KEYS.SHELF,
  STORAGE_KEYS.PROFILE,
  STORAGE_KEYS.SKIN_HIST,
  STORAGE_KEYS.CYCLE_LOG,
  STORAGE_KEYS.INCI_HIST,
  STORAGE_KEYS.EXT_CMP_HIST,
  STORAGE_KEYS.EV_AI_CACHE,
  STORAGE_KEYS.AI_HIST
];

// 基础汇率兜底（优先使用 live FX / data/prices.json）
export const FX_BASELINE = {
  CNY: 1.0,
  USD: 6.71,
  GBP: 8.56,
  CHF: 7.70,
  JPY: 0.0415,
  EUR: 7.35
};

export const SKIN_TYPES = {
  norm:  '中性',
  dry:   '偏干',
  oily:  '偏油',
  combo: '混合',
  sens:  '敏感 / 屏障偏薄'
};

export const TOLERANCE_LEVELS = {
  beginner: '新手 / 谨慎建立耐受',
  mid:      '中阶 / 已耐受基础活性',
  high:     '高阶 / 长期使用高浓度'
};

export const RED_FLAGS = {
  preg:  '备孕 / 孕期 / 哺乳期',
  drug:  '正在使用处方药（维A酸等）',
  acute: '急性泛红 / 破损 / 湿疹期',
  proc:  '近 14 天内刚做医美项目'
};

export const SKIN_DISCLAIMER = '普通手机可见光无法替代专业美容院 UV 伍德灯或偏振光皮肤镜（不测深层卟啉痤疮菌）；以上指标均为浏览器本地像素表面光学趋势估算，仅供日常护肤追踪参考，不作医学诊断。如出现持续渗出、剧烈刺痛或严重色素异常，请优先线下就诊皮肤科。';
