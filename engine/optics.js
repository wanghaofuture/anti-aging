/* optics.js — 纯本地浏览器 CIE L*a*b* 与 ITA° 五区光学分析（零上传原图） */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function srgbToLab(r, g, b) {
  const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function decodeAndAnalyzeImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('未选择文件'));
    if (/\.heic$|\.heif$/i.test(file.name || '') || /heic|heif/i.test(file.type || '')) {
      return reject(new Error('当前浏览器无法直接解码 HEIC/HEIF 照片，请先在相册转存为 JPG/PNG 或截图上传。'));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败，请使用 JPG、PNG 或 WebP 格式。'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 640 / (img.naturalWidth || img.width || 640));
          canvas.width = Math.max(120, Math.round((img.naturalWidth || img.width || 480) * scale));
          canvas.height = Math.max(90, Math.round((img.naturalHeight || img.height || 360) * scale));
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const w = canvas.width, h = canvas.height;
          const zones = [
            { k: 'F',  rx: 0.32, ry: 0.16, rw: 0.36, rh: 0.16 },
            { k: 'T',  rx: 0.40, ry: 0.34, rw: 0.20, rh: 0.24 },
            { k: 'CL', rx: 0.18, ry: 0.42, rw: 0.20, rh: 0.22 },
            { k: 'CR', rx: 0.62, ry: 0.42, rw: 0.20, rh: 0.22 }
          ];
          const sample = ({ rx, ry, rw, rh }) => {
            const x0 = Math.floor(rx * w), y0 = Math.floor(ry * h);
            const zw = Math.max(8, Math.floor(rw * w)), zh = Math.max(8, Math.floor(rh * h));
            const data = ctx.getImageData(x0, y0, zw, zh).data;
            let sL = 0, sA = 0, sB = 0, glare = 0, tex = 0, prevL = 0, n = 0;
            for (let i = 0; i < data.length; i += 16) {
              const { L, a, b } = srgbToLab(data[i], data[i + 1], data[i + 2]);
              sL += L; sA += a; sB += b;
              if (L > 86) glare++;
              if (n > 0) tex += Math.abs(L - prevL);
              prevL = L; n++;
            }
            return { L: sL / (n || 1), a: sA / (n || 1), b: sB / (n || 1), glare: glare / (n || 1), tex: tex / (n || 1) };
          };
          const [zF, zT, zCL, zCR] = zones.map(sample);
          const avgL = (zF.L + zT.L + zCL.L + zCR.L) / 4;
          const avgB = (zF.b + zT.b + zCL.b + zCR.b) / 4;
          const avgA = (zCL.a + zCR.a) / 2;
          const ita = Math.atan2(avgL - 50, Math.max(1, avgB)) * (180 / Math.PI);
          const baseB = ita > 45 ? 12 : (ita > 25 ? 16 : 20);
          const result = {
            dt: new Date().toISOString().slice(0, 10),
            ita: Math.round(ita),
            itaLabel: ita > 55 ? '极浅肤色' : ita > 41 ? '浅肤色' : ita > 28 ? '中等肤色' : ita > 10 ? '偏深肤色' : '深肤色',
            red: Math.round(clamp((avgA - 5.5) * 3.0 + 26, 8, 96)),
            oil: Math.round(clamp((zT.glare * 0.65 + ((zCL.glare + zCR.glare) / 2) * 0.35) * 420 + 20, 8, 96)),
            tex: Math.round(clamp((zCL.tex + zCR.tex) * 4.5 + 16, 8, 96)),
            dull: Math.round(clamp(Math.max(0, avgB - baseB) * 2.8 + (100 - avgL) * 0.45, 8, 96))
          };

          // Minimal Swiss violet hairline sampling reticle overlay
          ctx.strokeStyle = 'rgba(137, 0, 225, 0.9)';
          ctx.lineWidth = Math.max(1.5, w / 340);
          zones.forEach((z) => ctx.strokeRect(z.rx * w, z.ry * h, z.rw * w, z.rh * h));

          resolve({ scan: result, previewUrl: canvas.toDataURL('image/jpeg', 0.88) });
        } catch (err) {
          reject(new Error(`像素分析失败：${err.message || '未知错误'}`));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const OPTICAL_DISCLAIMER = '普通手机可见光无法替代专业美容院 UV 伍德灯或偏振光皮肤镜（不测深层卟啉痤疮菌）；以上数值为浏览器本地像素表面光学趋势估算，仅供日常护肤追踪参考，不作医学诊断。';
