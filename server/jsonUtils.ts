/**
 * Robust JSON parser for Gemini structured responses.
 * Safely strips markdown code fences (```json ... ```) and extracts the
 * outermost JSON object or array if the model includes leading/trailing text.
 */
export function parseGeminiJson<T = Record<string, unknown>>(
  raw: string | undefined | null,
  fallback?: T
): T {
  const text = (raw ?? '').trim();
  if (!text) {
    if (fallback !== undefined) return fallback;
    throw new SyntaxError('Empty JSON payload from model');
  }

  // 1. Direct parse fast-path
  try {
    return JSON.parse(text) as T;
  } catch {
    // continue to cleanup heuristics
  }

  // 2. Strip markdown fences if present
  let cleaned = text;
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      // continue to balanced extraction
    }
  }

  // 3. Extract outermost {...} or [...]
  const firstObj = cleaned.indexOf('{');
  const firstArr = cleaned.indexOf('[');
  let start = -1;
  let end = -1;

  if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
    start = firstObj;
    end = cleaned.lastIndexOf('}');
  } else if (firstArr !== -1) {
    start = firstArr;
    end = cleaned.lastIndexOf(']');
  }

  if (start !== -1 && end > start) {
    const slice = cleaned.slice(start, end + 1);
    try {
      return JSON.parse(slice) as T;
    } catch {
      // fall through
    }
  }

  if (fallback !== undefined) {
    return fallback;
  }
  throw new SyntaxError('Unable to parse structured JSON from model output');
}
