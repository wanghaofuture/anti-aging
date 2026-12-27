function normalizeOrigin(val) {
  if (!val || val === "*") return "*";
  try { return new URL(val.trim()).origin; }
  catch { return val.trim().replace(/\/+$/, ""); }
}

export default {
  async fetch(request, env) {
    const reqOrigin = request.headers.get("Origin") || "";
    const configured = normalizeOrigin(env.ALLOWED_ORIGIN || "*");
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

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const reqUrl = new URL(request.url);
    if (request.method === "GET") {
      const info = {
        ok: true,
        service: "derma-evidence-gemini-proxy",
        hasApiKey: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim()),
        configuredOrigin: configured,
        defaultModel: env.GEMINI_MODEL || "gemini-3.5-flash-lite"
      };
      if (reqUrl.searchParams.get("models") === "1" && info.hasApiKey) {
        const mr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(env.GEMINI_API_KEY.trim())}`);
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

    if (request.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
    if (!env.GEMINI_API_KEY || !env.GEMINI_API_KEY.trim()) {
      return json({ error: "Worker 未配置 GEMINI_API_KEY Secret" }, 500);
    }

    try {
      const { prompt, context } = await request.json();
      if (!prompt || typeof prompt !== "string") return json({ error: "Missing prompt" }, 400);

      const sys = "你是「循证肌研所」的独立抗衰老护肤 AI 顾问。请基于提供的站内单品数据与循证知识简洁回答，不构成医疗诊断。";
      const fullText = `${sys}\n\n站内参考数据：\n${context || "无"}\n\n用户问题：${prompt}`;
      const key = env.GEMINI_API_KEY.trim();
      const models = [...new Set([env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-helium"])];
      const errors = [];

      for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
        const upstream = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: fullText }] }] })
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
        if (upstream.status !== 404 && upstream.status !== 400 && upstream.status !== 403) break;
      }

      return json({ error: errors.join(" | ") }, 502);
    } catch (err) {
      return json({ error: String(err && err.message || err) }, 500);
    }
  }
};
