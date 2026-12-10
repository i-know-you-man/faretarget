export const DEFAULT_GEMINI_PRIMARY_MODEL = "gemini-3.8-flash";
export const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3-flash-preview";
export const DEFAULT_GEMINI_FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.1-flash-lite",
] as const;

const DEPRECATED_OR_INVALID_MODELS = /^(?:gemini-1\.|gemini-2\.|gemini-3\.5-flash-lite)/i;

export function resolveGeminiTextModels(): string[] {
  const envModel = (process.env.GEMINI_TEXT_MODEL || "").trim();
  const candidates: string[] = [];
  if (envModel && !DEPRECATED_OR_INVALID_MODELS.test(envModel)) {
    candidates.push(envModel);
  }
  candidates.push(DEFAULT_GEMINI_PRIMARY_MODEL, ...DEFAULT_GEMINI_FALLBACK_MODELS);
  return Array.from(new Set(candidates.filter(Boolean)));
}

export interface GeminiCandidate {
  content?: {
    parts?: Array<{ text?: string }>;
  };
  groundingMetadata?: {
    groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
  };
}

export interface GeminiGenerateContentResponse {
  candidates?: GeminiCandidate[];
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function sanitizeGoogleError(rawBody: string, status: number): string {
  const cleaned = (rawBody || "").replace(/key=[^&\s"']+/gi, "key=REDACTED").trim();
  try {
    const parsed = JSON.parse(cleaned) as {
      error?: { message?: string; status?: string; code?: number };
    };
    const msg = parsed.error?.message?.trim();
    const st = parsed.error?.status?.trim();
    if (msg) {
      return `Gemini HTTP ${status}${st ? ` (${st})` : ""}: ${msg.slice(0, 260)}`;
    }
  } catch {
    // Non-JSON error body
  }
  return cleaned
    ? `Gemini HTTP ${status}: ${cleaned.slice(0, 240)}`
    : `Gemini HTTP ${status}`;
}

export async function callGeminiGenerateContent(params: {
  apiKey: string;
  payload: Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  status: number;
  model: string;
  data?: GeminiGenerateContentResponse;
  error?: string;
}> {
  const apiKey = (params.apiKey || "").trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 422,
      model: DEFAULT_GEMINI_PRIMARY_MODEL,
      error: "GEMINI_API_KEY ยังไม่ได้ตั้งค่า",
    };
  }

  const models = resolveGeminiTextModels();
  const timeoutMs = Math.min(params.timeoutMs ?? 25_000, 20_000);
  let lastStatus = 502;
  let lastError = "Gemini API request failed";
  let lastModel = models[0] || DEFAULT_GEMINI_PRIMARY_MODEL;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    lastModel = model;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onCallerAbort = () => controller.abort();
    if (params.signal) {
      if (params.signal.aborted) {
        clearTimeout(timer);
        return {
          ok: false,
          status: 499,
          model,
          error: "คำขอถูกยกเลิก",
        };
      }
      params.signal.addEventListener("abort", onCallerAbort, { once: true });
    }

    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params.payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (params.signal) {
        params.signal.removeEventListener("abort", onCallerAbort);
      }

      if (resp.ok) {
        const data = (await resp.json()) as GeminiGenerateContentResponse;
        return { ok: true, status: resp.status, model, data };
      }

      const rawErr = await resp.text().catch(() => "");
      lastStatus = resp.status;
      lastError = sanitizeGoogleError(rawErr, resp.status);

      // Retry next fallback model automatically on HTTP 404, 400, 429, or 503
      if (
        (resp.status === 404 ||
          resp.status === 400 ||
          resp.status === 429 ||
          resp.status === 503) &&
        i < models.length - 1
      ) {
        if ((resp.status === 429 || resp.status === 503) && !params.signal?.aborted) {
          await new Promise((r) => setTimeout(r, 500));
        }
        continue;
      }

      return { ok: false, status: lastStatus, model, error: lastError };
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError" && params.signal?.aborted) {
        return {
          ok: false,
          status: 499,
          model,
          error: "คำขอถูกยกเลิก",
        };
      }
      lastStatus = 504;
      lastError =
        err instanceof Error
          ? err.message.replace(/key=[^&\s"']+/gi, "key=REDACTED")
          : "Gemini network request failed";
    }
  }

  return { ok: false, status: lastStatus, model: lastModel, error: lastError };
}

export function extractGeminiResponseText(data?: GeminiGenerateContentResponse): string {
  return (
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim() || ""
  );
}
