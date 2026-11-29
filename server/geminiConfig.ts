/**
 * Central Gemini model configuration for MapSaarthi.
 * All Gemini model names live in this single file and are used exclusively on the server.
 */
export const GEMINI_MODELS = {
  /** Strongest available Gemini Pro model for strategy and Digital Ratha audits */
  strategyAndAudit: 'gemini-4-neon',
  /** Fastest Flash-Lite model for short owner-approved drafts */
  shortDraft: 'gemini-3.1-flash-lite',
  /** Nano Banana image model for marketing visuals */
  image: 'gemini-3.1-flash-lite-image',
  /** Audio transcription model for English & Hindi voice onboarding answers */
  transcribe: 'gemini-3.5-transcribe',
  /** Grounded search and maps lookup model */
  grounding: 'gemini-4-hydrogen',
} as const;

export type GeminiModelKey = keyof typeof GEMINI_MODELS;
