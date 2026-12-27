function normalizeOrigin(val) {
  if (!val || val === "*") return "*";
  try { return new URL(val.trim()).origin; }
  catch { return val.trim().replace(/\/+$/, ""); }
}

export default async (req) => {
  const reqOrigin = req.headers.get("origin") || "";
  const configured = normalizeOrigin(process.env.ALLOWED_ORIGIN || "*");
  const allowOrigin = configured === "*" ? "*" : (reqOrigin && normalizeOrigin(reqOrigin) === configured ? reqOrigin : configured);
  const cors = {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
    status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" }
  });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const defaultModel = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const reqUrl = new URL(req.url);

  if (req.method === "GET") {
    const info = {
      ok: true,
      service: "derma-evidence-gemini-proxy-netlify",
      hasApiKey: Boolean(apiKey),
      configuredOrigin: configured,
      defaultModel,
      features: ["failover-503-429", "multimodal-inci"]
    };
    if (reqUrl.searchParams.get("models") === "1" && apiKey) {
      const mr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
      const md = await mr.json().catch(() => ({}));
      info.modelsStatus = mr.status;
      if (mr.ok) {
        info.availableModels = (md.models || [])
          .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
          .map(m => m.name.replace(/^models\//, ""))
          .filter(n => /gemini/i.test(n));
      } else {
        info.modelsError = md?.error?.message || "无法列出模型";
      }
    }
    return json(info);
  }

  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
  if (!apiKey) return json({ error: "Netlify 未配置 GEMINI_API_KEY 环境变量" }, 500);

  try {
    const body = await req.json();
    const { prompt, context, imageBase64, mimeType } = body || {};
    if (!prompt || typeof prompt !== "string") return json({ error: "Missing prompt" }, 400);

    const sys = "你是「循证肌研所」的独立抗衰老护肤 AI 顾问。请基于提供的站内单品数据、用户肤况档案与循证知识简洁回答，不构成医疗诊断。";
    const parts = [{ text: `${sys}\n\n站内参考与用户档案：\n${context || "无"}\n\n用户问题：${prompt}` }];
    if (imageBase64 && typeof imageBase64 === "string" && imageBase64.length < 6000000) {
      parts.push({
        inline_data: {
          mime_type: (mimeType && /^image\//.test(mimeType)) ? mimeType : "image/jpeg",
          data: imageBase64
        }
      });
    }

    const models = [...new Set([defaultModel, "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-helium"])];
    const errors = [];

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts }] })
      });
      const data = await upstream.json().catch(() => ({}));
      if (upstream.ok) {
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) return json({ reply, model });
        errors.push(`${model}: 返回空内容`);
        break;
      }
      const msg = data?.error?.message || "未知上游错误";
      errors.push(`HTTP ${upstream.status} (${model}): ${msg}`);
      // 遇到 404/400/403/429(限流)/503(高峰) 自动切换下一个备用模型
      if (![400, 403, 404, 429, 503].includes(upstream.status)) break;
    }

    return json({ error: errors.join(" | ") }, 502);
  } catch (err) {
    return json({ error: String(err && err.message || err) }, 500);
  }
};
