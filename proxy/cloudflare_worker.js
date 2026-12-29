function extractReplyText(data) {
  const cand = data?.candidates?.[0];
  const parts = cand?.content?.parts;
  if (!Array.isArray(parts)) return { reply: "", finishReason: cand?.finishReason || "" };
  const reply = parts
    .filter((p) => p && !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
  return { reply, finishReason: cand?.finishReason || "" };
}

function normalizeOrigin(val) {
  if (!val || val === "*") return "*";
  try { return new URL(val.trim()).origin; }
  catch { return val.trim().replace(/\/+$/, ""); }
}

function buildModels(env) {
  const primary = (env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const envFallbacks = (env.GEMINI_FALLBACK_MODELS || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
  const defaults = envFallbacks.length
    ? envFallbacks
    : ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-helium"];
  return [...new Set([primary, ...defaults])];
}

export default {
  async fetch(request, env) {
    const reqOrigin = request.headers.get("Origin") || "";
    const configured = normalizeOrigin(env.ALLOWED_ORIGIN || "*");
    const allowOrigin = configured === "*"
      ? "*"
      : (reqOrigin && normalizeOrigin(reqOrigin) === configured ? reqOrigin : configured);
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
      const models = buildModels(env);
      const info = {
        ok: true,
        service: "derma-evidence-gemini-proxy",
        hasApiKey: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim()),
        configuredOrigin: configured,
        defaultModel: models[0],
        fallbackModels: models.slice(1)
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
      const body = await request.json();
      const { prompt, context, system, imageBase64, mimeType } = body || {};
      if (!prompt || typeof prompt !== "string") return json({ error: "Missing prompt" }, 400);

      const sysText = (typeof system === "string" && system.trim())
        ? system.trim()
        : "你是「循证肌研所」的独立抗衰老护肤 AI 顾问。日常闲聊时自然回应用户话题；涉及护肤时基于提供的站内单品数据与循证知识简洁回答，不构成医疗诊断。";

      const userText = (context && String(context).trim())
        ? `站内参考数据：\n${String(context).trim()}\n\n用户问题：${prompt}`
        : prompt;

      const parts = [{ text: userText }];
      if (imageBase64 && typeof imageBase64 === "string") {
        parts.push({
          inline_data: {
            mime_type: (typeof mimeType === "string" && mimeType.trim()) ? mimeType.trim() : "image/jpeg",
            data: imageBase64
          }
        });
      }

      const payload = {
        system_instruction: { parts: [{ text: sysText }] },
        contents: [{ role: "user", parts }],
        generationConfig: { maxOutputTokens: 4096, temperature: 0.5 }
      };

      const key = env.GEMINI_API_KEY.trim();
      const models = buildModels(env);
      const errors = [];

      const callModel = async (model, timeoutMs) => {
        const ac = new AbortController();
        const tid = setTimeout(() => ac.abort(), timeoutMs);
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
          const upstream = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: ac.signal
          });
          const data = await upstream.json().catch(() => ({}));
          if (upstream.ok) {
            const { reply, finishReason } = extractReplyText(data);
            if (reply) return { reply, model, finishReason, truncated: finishReason === "MAX_TOKENS" };
            throw new Error(`${model}: 返回空内容(${finishReason || "EMPTY"})`);
          }
          const msg = data?.error?.message || "未知上游错误";
          const err = new Error(`HTTP ${upstream.status} (${model}): ${msg}`);
          err.status = upstream.status;
          throw err;
        } catch (e) {
          if (e?.name === "AbortError") {
            const te = new Error(`${model}: 上游超时(>${Math.round(timeoutMs / 1000)}s)`);
            te.status = 504;
            throw te;
          }
          throw e;
        } finally {
          clearTimeout(tid);
        }
      };

      // Primary-first (9s), then parallel backup race (14s) on 503/429/timeout
      try {
        const win = await callModel(models[0], 7500);
        return json(win);
      } catch (e) {
        errors.push(e.message || String(e));
        if (e.status === 401) {
          return json({ error: errors.join(" | ") }, 502);
        }
      }

      if (models.length > 1) {
        try {
          const win = await Promise.any(models.slice(1).map(m => callModel(m, 13000)));
          return json(win);
        } catch (agg) {
          const inner = (agg && agg.errors) ? agg.errors : [agg];
          for (const e of inner) errors.push(e?.message || String(e));
        }
      }

      return json({ error: errors.join(" | ") }, 502);
    } catch (e) {
      return json({ error: `Worker 异常: ${e?.message || String(e)}` }, 500);
    }
  }
};
