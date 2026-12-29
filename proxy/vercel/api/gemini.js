function normalizeOrigin(val) {
  if (!val || val === "*") return "*";
  try { return new URL(val.trim()).origin; }
  catch { return val.trim().replace(/\/+$/, ""); }
}

export default async function handler(req, res) {
  const reqOrigin = req.headers.origin || "";
  const configured = normalizeOrigin(process.env.ALLOWED_ORIGIN || "*");
  const allowOrigin = configured === "*" ? "*" : (reqOrigin && normalizeOrigin(reqOrigin) === configured ? reqOrigin : configured);

  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") return res.status(204).end();

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const defaultModel = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();

  if (req.method === "GET") {
    const info = {
      ok: true,
      service: "derma-evidence-gemini-proxy-vercel",
      region: process.env.VERCEL_REGION || "iad1",
      hasApiKey: Boolean(apiKey),
      configuredOrigin: configured,
      defaultModel
    };
    const showModels = req.query && req.query.models === "1";
    if (showModels && apiKey) {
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
    return res.status(200).json(info);
  }

  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  if (!apiKey) return res.status(500).json({ error: "Vercel 未配置 GEMINI_API_KEY 环境变量" });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { prompt, context } = body;
    if (!prompt || typeof prompt !== "string") return res.status(400).json({ error: "Missing prompt" });

    const sys = "你是「循证肌研所」的独立抗衰老护肤 AI 顾问。请基于提供的站内单品数据与循证知识简洁回答，不构成医疗诊断。";
    const fullText = `${sys}\n\n站内参考数据：\n${context || "无"}\n\n用户问题：${prompt}`;
    const models = [...new Set([defaultModel, "gemini-3.5-flash-lite", "gemini-3.8-flash"])];
    const errors = [];

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: fullText }] }] })
      });
      const data = await upstream.json().catch(() => ({}));
      if (upstream.ok) {
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) return res.status(200).json({ reply, model, region: process.env.VERCEL_REGION || "iad1" });
        errors.push(`${model}: 返回空内容`);
        break;
      }
      const msg = data?.error?.message || "未知上游错误";
      errors.push(`HTTP ${upstream.status} (${model}): ${msg}`);
      if (upstream.status !== 404 && upstream.status !== 400 && upstream.status !== 403) break;
    }

    return res.status(502).json({ error: errors.join(" | ") });
  } catch (err) {
    return res.status(500).json({ error: String(err && err.message || err) });
  }
}
