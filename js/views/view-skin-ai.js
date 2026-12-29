/* view-skin-ai.js — 浏览器本地五区光学肤况评估（原图零上传，修复预览重绘与格式报错） */
import { SKIN_DISCLAIMER } from '../core/config.js';
import { Actions, getState } from '../core/store.js';
import { clamp, esc, showToast } from '../core/dom.js';
import { askGemini, buildUserContextText } from '../core/ai.js';
import { icon } from '../components/icons.js';

function srgbToLab(r, g, b) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

function analyzeCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width, h = canvas.height;
  const sampleZone = (rx, ry, rw, rh) => {
    const x0 = Math.floor(rx * w), y0 = Math.floor(ry * h);
    const zw = Math.max(8, Math.floor(rw * w)), zh = Math.max(8, Math.floor(rh * h));
    const data = ctx.getImageData(x0, y0, zw, zh).data;
    let sumL = 0, sumA = 0, sumB = 0, glare = 0, varAcc = 0, n = 0;
    let prevL = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const { L, a, b: bl } = srgbToLab(r, g, b);
      sumL += L; sumA += a; sumB += bl;
      if (L > 86) glare++;
      if (n > 0) varAcc += Math.abs(L - prevL);
      prevL = L;
      n++;
    }
    return {
      medL: sumL / (n || 1),
      medA: sumA / (n || 1),
      medB: sumB / (n || 1),
      glarePct: glare / (n || 1),
      texGrad: varAcc / (n || 1)
    };
  };

  const zF = sampleZone(0.32, 0.16, 0.36, 0.16);
  const zT = sampleZone(0.40, 0.34, 0.20, 0.24);
  const zCL = sampleZone(0.18, 0.42, 0.20, 0.22);
  const zCR = sampleZone(0.62, 0.42, 0.20, 0.22);

  const avgL = (zF.medL + zT.medL + zCL.medL + zCR.medL) / 4;
  const avgB = (zF.medB + zT.medB + zCL.medB + zCR.medB) / 4;
  const avgA = (zCL.medA + zCR.medA) / 2;
  const itaDeg = Math.atan2(avgL - 50, Math.max(1, avgB)) * (180 / Math.PI);
  const expectedB = itaDeg > 45 ? 12 : (itaDeg > 25 ? 16 : 20);
  const bExcess = Math.max(0, avgB - expectedB);

  const red = Math.round(clamp((avgA - 5.5) * 3.0 + 26, 8, 96));
  const oil = Math.round(clamp((zT.glarePct * 0.65 + ((zCL.glarePct + zCR.glarePct) / 2) * 0.35) * 420 + 20, 8, 96));
  const tex = Math.round(clamp((zCL.texGrad + zCR.texGrad) * 4.5 + 16, 8, 96));
  const dull = Math.round(clamp(bExcess * 2.8 + (100 - avgL) * 0.45, 8, 96));
  const itaLabel = itaDeg > 55 ? '极浅肤色' : itaDeg > 41 ? '浅肤色' : itaDeg > 28 ? '中等肤色' : itaDeg > 10 ? '偏深肤色' : '深肤色';

  // Draw crisp violet hairline sampling overlays on the preview canvas
  ctx.strokeStyle = 'rgba(137, 0, 225, 0.85)';
  ctx.lineWidth = Math.max(1.5, w / 320);
  [[0.32, 0.16, 0.36, 0.16], [0.40, 0.34, 0.20, 0.24], [0.18, 0.42, 0.20, 0.22], [0.62, 0.42, 0.20, 0.22]].forEach(([rx, ry, rw, rh]) => {
    ctx.strokeRect(rx * w, ry * h, rw * w, rh * h);
  });

  return { dt: new Date().toISOString().slice(0, 10), ita: Math.round(itaDeg), itaLabel, red, oil, tex, dull };
}

export function renderSkinAi(container) {
  let latest = getState().skinHistory?.slice(-1)[0] || null;
  let previewDataUrl = '';
  let statusMsg = '';
  let statusErr = false;
  let aiInsight = '';

  const processFile = (file) => {
    if (!file) return;
    if (/\.heic$|\.heif$/i.test(file.name || '') || /heic|heif/i.test(file.type || '')) {
      statusMsg = '当前浏览器不支持直接解码 HEIC/HEIF 照片，请在手机相册转为 JPG/PNG 或直接截图后再上传。';
      statusErr = true;
      showToast('请将 HEIC 转为 JPG/PNG 后上传');
      paint();
      return;
    }
    statusMsg = '正在本地分析五区光学指标…';
    statusErr = false;
    paint();

    const reader = new FileReader();
    reader.onerror = () => {
      statusMsg = '读取照片文件失败，请重新选择 JPG 或 PNG 图片。';
      statusErr = true;
      paint();
    };
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        statusMsg = '图片解码失败（可能是不支持的格式或文件已损坏），请换用 JPG / PNG / WebP 照片重试。';
        statusErr = true;
        showToast('图片解码失败，请换 JPG/PNG');
        paint();
      };
      img.onload = () => {
        try {
          const off = document.createElement('canvas');
          const maxW = 640;
          const scale = Math.min(1, maxW / (img.naturalWidth || img.width || 640));
          off.width = Math.max(120, Math.round((img.naturalWidth || img.width || 480) * scale));
          off.height = Math.max(90, Math.round((img.naturalHeight || img.height || 360) * scale));
          off.getContext('2d').drawImage(img, 0, 0, off.width, off.height);
          latest = analyzeCanvas(off);
          previewDataUrl = off.toDataURL('image/jpeg', 0.88);
          Actions.addSkinScan(latest);
          statusMsg = `分析完成（已标注采样区，原图未上传任何服务器）：${file.name || '已选照片'}`;
          statusErr = false;
          showToast('测肤分析已完成');
          paint();
        } catch (err) {
          statusMsg = `本地光学分析失败：${err.message || '浏览器限制了像素读取'}`;
          statusErr = true;
          paint();
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const paint = () => {
    const hist = getState().skinHistory || [];
    container.innerHTML = `
      <section class="band-dark band-tight">
        <div class="container">
          <div class="eyebrow">LOCAL 5-ZONE OPTICAL ANALYSIS</div>
          <h1 style="font-size:30px;color:#FFFFFF;margin:6px 0;">本地五区光学测肤 <span class="ai-mark">AI</span></h1>
          <p style="font-size:13px;color:#D6CBE0;">照片仅在你的浏览器 Canvas 内完成 CIE L*a*b* 与 ITA° 计算，<strong>原图零上传</strong>。</p>
        </div>
      </section>

      <section class="band">
        <div class="container">
          <div class="callout is-warn" style="margin-bottom:20px;font-size:12.5px;">${esc(SKIN_DISCLAIMER)}</div>
          <div class="skin-grid">
            <div>
              <div class="skin-canvas-box" id="skin-preview-box" role="button" tabindex="0" aria-label="点击上传正面自然光素颜照片" style="cursor:pointer;">
                ${previewDataUrl
                  ? `<img src="${previewDataUrl}" alt="本地测肤采样预览" />`
                  : `<div style="color:#D6CBE0;font-size:13px;text-align:center;padding:24px;line-height:1.7;">
                      ${icon('camera', 26)}
                      <div style="margin-top:8px;font-weight:700;color:#FFFFFF;">点击此处上传或拖拽素颜照片</div>
                      <div style="font-size:11px;color:#AB82C5;margin-top:4px;">支持 JPG / PNG / WebP · 原图仅存内存，刷新即销毁</div>
                    </div>`
                }
              </div>
              <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <input type="file" id="skin-file" accept="image/jpeg,image/png,image/webp,image/*" hidden />
                <label for="skin-file" class="btn btn-primary" style="cursor:pointer;flex:1;">${icon('camera', 15)}<span>${previewDataUrl ? '重新选择照片' : '选择照片 / 拍照'}</span></label>
                <button type="button" class="btn btn-dark" id="skin-ai-btn"${latest ? '' : ' disabled'}>${icon('spark', 14)}<span>AI 趋势解读</span></button>
              </div>
              ${statusMsg ? `<div class="callout${statusErr ? ' is-warn' : ''}" style="margin-top:10px;font-size:12px;">${esc(statusMsg)}</div>` : ''}
            </div>

            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <h3 style="font-size:17px;">最近一次光学趋势</h3>
                ${latest ? `<span class="grade-badge grade-c num">ITA° ${esc(latest.ita)} · ${esc(latest.itaLabel || '')}</span>` : ''}
              </div>
              ${latest ? `
                <div>
                  ${[['泛红倾向', latest.red], ['油光反射', latest.oil], ['纹理颗粒', latest.tex], ['暗沉偏黄', latest.dull]].map(([l, v]) => `
                    <div class="skin-metric-row">
                      <span style="font-weight:700;color:#111114;">${l}</span>
                      <div class="score-bar"><i style="width:${clamp(v, 5, 100)}%;"></i></div>
                      <span class="num" style="text-align:right;font-weight:800;color:#57068C;">${v}</span>
                    </div>
                  `).join('')}
                </div>
                <div style="font-size:12px;color:#6D6D6D;">历史记录已自动联动「我的护肤柜」与「冲突检测」（泛红 ≥ 65 会自动加严刺激提醒）。</div>
              ` : '<div class="empty-state" style="padding:24px;">尚未进行本地光学测肤。点击左侧「选择照片 / 拍照」即可生成趋势指标。</div>'}
              ${aiInsight ? `<div class="callout" style="white-space:pre-wrap;font-size:12.5px;">${esc(aiInsight)}</div>` : ''}
            </div>
          </div>

          ${hist.length ? `
            <div style="margin-top:28px;">
              <div class="sec-head"><h2>历史光学趋势记录（${hist.length}）</h2></div>
              <div class="tbl-wrap">
                <table class="h-table">
                  <thead><tr><th>日期</th><th class="col-num">泛红</th><th class="col-num">油光</th><th class="col-num">纹理</th><th class="col-num">暗沉</th><th class="col-num">ITA°</th></tr></thead>
                  <tbody>
                    ${[...hist].reverse().slice(0, 10).map((h) => `
                      <tr><td class="num">${esc(h.dt)}</td><td class="col-num num">${esc(h.red)}</td><td class="col-num num">${esc(h.oil)}</td><td class="col-num num">${esc(h.tex)}</td><td class="col-num num">${esc(h.dull)}</td><td class="col-num num">${esc(h.ita ?? '—')}</td></tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          ` : ''}
        </div>
      </section>
    `;

    const fileInp = container.querySelector('#skin-file');
    const previewBox = container.querySelector('#skin-preview-box');

    fileInp?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      e.target.value = ''; // allow selecting the same photo again
      if (f) processFile(f);
    });

    previewBox?.addEventListener('click', () => fileInp?.click());
    previewBox?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInp?.click();
      }
    });
    previewBox?.addEventListener('dragover', (e) => {
      e.preventDefault();
      previewBox.style.borderColor = '#8900E1';
    });
    previewBox?.addEventListener('dragleave', () => {
      previewBox.style.borderColor = '';
    });
    previewBox?.addEventListener('drop', (e) => {
      e.preventDefault();
      previewBox.style.borderColor = '';
      const f = e.dataTransfer?.files?.[0];
      if (f) processFile(f);
    });

    container.querySelector('#skin-ai-btn')?.addEventListener('click', async () => {
      if (!latest) return;
      aiInsight = '正在结合你的护肤柜与测肤数值生成建议…';
      paint();
      try {
        const res = await askGemini({
          prompt: `基于以下本地可见光像素估算趋势（泛红${latest.red}/油光${latest.oil}/纹理${latest.tex}/暗沉${latest.dull}，ITA°${latest.ita}），结合我的护肤柜给出 3 条可执行的精简调整建议（强调非医疗诊断）。`,
          context: buildUserContextText('本地光学测肤解读')
        });
        aiInsight = res.reply;
      } catch (err) {
        aiInsight = `AI 解读暂不可用（${err.message || '网络异常'}）。`;
      }
      paint();
    });
  };

  paint();
}
