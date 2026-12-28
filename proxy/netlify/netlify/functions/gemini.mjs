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
      features: ["failover-503-429-timeout", "multimodal-inci", "input-guards"]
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

    // 输入长度保护，防止超大请求体消耗配额
    const safePrompt = prompt.trim().slice(0, 6000);
    const safeContext = (typeof context === "string" ? context : "").trim().slice(0, 14000);

    // 统一为「循证护肤搭子」风格：平时随性自然不强制拉回护肤；聊到护肤时严谨客观
    const sys = "你是「循证肌研所」的 AI 助手，说话像懂行又随性自然的朋友，多用接地气的大白话，并自然衔接对话上下文。【话题跟随铁律】当用户明显在闲聊或询问非护肤话题（如生活、美食、电影、情绪、工作、冷知识、科技等）时，直接顺着用户的话题自然聊天或解答，绝对不要强行扯回或绕回护肤、成分或产品推荐，除非用户自己主动聊回护肤。仅当对话真正涉及护肤成分浓度、产品价格、文献或孕哺/敏红/处方药安全事项时，才必须严谨客观，不编造价格或文献，不构成医疗诊断。";
    const parts = [{ text: `${sys}\n\n站内参考与用户档案：\n${safeContext || "无"}\n\n用户问题：${safePrompt}` }];
    if (imageBase64 && typeof imageBase64 === "string" && imageBase64.length < 4500000) {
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
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      try {
        const upstream = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts }] }),
          signal: ctrl.signal
        });
        clearTimeout(timer);
        const data = await upstream.json().catch(() => ({}));
        if (upstream.ok) {
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) return json({ reply, model });
          errors.push(`${model}: 返回空内容`);
          break;
        }
        const msg = data?.error?.message || "未知上游错误";
        errors.push(`HTTP ${upstream.status} (${model}): ${msg}`);
        if (![400, 403, 404, 429, 503].includes(upstream.status)) break;
      } catch (fe) {
        clearTimeout(timer);
        const isAbort = fe && fe.name === "AbortError";
        errors.push(`${model}: ${isAbort ? "上游超时(>9s)，自动切换备用模型" : String(fe && fe.message || fe)}`);
      }
    }

    return json({ error: errors.join(" | ") }, 502);
  } catch (err) {
    return json({ error: String(err && err.message || err) }, 500);
  }
};
