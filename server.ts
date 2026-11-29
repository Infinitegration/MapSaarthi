import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { Type } from '@google/genai';
import { GEMINI_MODELS } from './server/geminiConfig.ts';
import { getGeminiClient } from './server/geminiClient.ts';
import {
  GENERATED_MEDIA_DIR,
  runAgentTeamMember,
  type AgentId,
} from './server/agents.ts';
import {
  askPersonaAboutDraft,
  generateTargetPersonas,
} from './server/personas.ts';
import { generateStorefront3DTile } from './server/storefrontTile.ts';
import { GmpQuotaError, searchPlaceStorefronts } from './server/placesStorefront.ts';
import {
  getStorefrontPipelineJob,
  startStorefrontPipelineJob,
} from './server/storefrontJobs.ts';
import { parseGeminiJson } from './server/jsonUtils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPOKE_AGENT_MAP: Record<string, { name: string; roleEn: string; roleHi: string; wheel: 'found' | 'chosen' | 'contacted' }> = {
  gbp: { name: 'Khoj', roleEn: 'Google Profile Helper', roleHi: 'गूगल प्रोफ़ाइल सहायक', wheel: 'found' },
  seo: { name: 'Khoj', roleEn: 'Search Helper', roleHi: 'सर्च सहायक', wheel: 'found' },
  aeo: { name: 'Gyani', roleEn: 'AI Answers Helper', roleHi: 'एआई उत्तर सहायक', wheel: 'found' },
  reviews: { name: 'Vaani', roleEn: 'Review Helper', roleHi: 'रिव्यू सहायक', wheel: 'chosen' },
  website: { name: 'Shilpi', roleEn: 'Website Helper', roleHi: 'वेबसाइट सहायक', wheel: 'chosen' },
  content: { name: 'Katha', roleEn: 'Content Helper', roleHi: 'कंटेंट सहायक', wheel: 'chosen' },
  whatsapp: { name: 'Setu', roleEn: 'WhatsApp Helper', roleHi: 'व्हाट्सएप सहायक', wheel: 'contacted' },
  social: { name: 'Rang', roleEn: 'Social Helper', roleHi: 'सोशल सहायक', wheel: 'contacted' },
};

function formatGeminiError(error: unknown): { status: number; message: string; code: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message: 'Gemini API key is not set in Settings > Secrets yet.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'Please check your Gemini API key in Settings > Secrets. Pro and Nano Banana models require a billing-enabled key.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message: 'Gemini quota reached. If using a Pro or image model, select a billing-enabled key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: raw,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '12mb' }));
  app.use('/api/media', express.static(GENERATED_MEDIA_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'MapSaarthi',
      models: GEMINI_MODELS,
    });
  });

  // Fast short drafts via Flash-Lite (Golden Rule: returns a DRAFT only)
  app.post('/api/ai/draft', async (req, res) => {
    try {
      const {
        businessName,
        category,
        locality,
        city,
        spokeKey,
        language = 'en',
        whatMakesUsSpecial = '',
        contextNote = '',
      } = req.body ?? {};

      if (!businessName || !spokeKey || !SPOKE_AGENT_MAP[spokeKey]) {
        res.status(400).json({ error: 'Please provide businessName and a valid spokeKey.' });
        return;
      }

      const agent = SPOKE_AGENT_MAP[spokeKey];
      const langLabel = language === 'hi' ? 'simple everyday Hindi (Devanagari script)' : 'plain, warm Indian English';
      const ai = getGeminiClient();

      const prompt = `Create ONE short, ready-to-approve marketing draft for an Indian local business.
Business: ${businessName} (${category || 'Local business'}) in ${locality || ''}, ${city || 'India'}.
Spoke platform: ${spokeKey}.
What makes them special: ${whatMakesUsSpecial || 'Friendly local service and trustworthy care'}.
Extra owner note: ${contextNote || 'Focus on practical local customers nearby'}.
Write in ${langLabel}. Use plain words and zero marketing jargon. Keep content concise (under 90 words).`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.shortDraft,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a practical local-business helper for MapSaarthi in India. You only write drafts for the business owner to approve. Never use marketing jargon.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short plain title under 70 characters' },
              reason: { type: Type.STRING, description: 'One clear sentence explaining why this draft helps the business' },
              content: { type: Type.STRING, description: 'The actual ready-to-use draft message, reply, or post' },
            },
            required: ['title', 'reason', 'content'],
          },
        },
      });

      const parsed = parseGeminiJson<Record<string, unknown>>(response.text, {});
      res.json({
        agentName: agent.name,
        agentRole: language === 'hi' ? agent.roleHi : agent.roleEn,
        spokeKey,
        wheelKey: agent.wheel,
        title: String(parsed.title || 'New Draft').slice(0, 150),
        reason: String(parsed.reason || 'Suggested to improve this spoke.').slice(0, 380),
        content: String(parsed.content || '').slice(0, 1900),
        modelUsed: GEMINI_MODELS.shortDraft,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Strategy & Ratha Check audit via Gemini Pro
  app.post('/api/ai/audit', async (req, res) => {
    try {
      const {
        businessName,
        category,
        locality,
        city,
        whatMakesUsSpecial = '',
        idealCustomer = '',
        mainGoal = '',
        language = 'en',
      } = req.body ?? {};

      if (!businessName || !city) {
        res.status(400).json({ error: 'Please provide businessName and city.' });
        return;
      }

      const ai = getGeminiClient();
      const langLabel = language === 'hi' ? 'simple everyday Hindi (Devanagari)' : 'plain Indian English';

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.strategyAndAudit,
        contents: `Perform a starter Digital Ratha Check for an Indian small local business:
Name: ${businessName}
Type: ${category || 'Local business'}
Area: ${locality || ''}, ${city}
What makes them special: ${whatMakesUsSpecial || 'Personal care and reliability'}
Ideal customer: ${idealCustomer || 'Families and local residents nearby'}
Main goal: ${mainGoal || 'Get more steady local calls and walk-ins'}
Output in ${langLabel}. Provide realistic starter 0-100 estimates for the 8 spokes (gbp, seo, aeo, reviews, website, content, whatsapp, social), 2 starter draft tasks, and 2 local customer personas. Keep all text plain with no marketing jargon.`,
        config: {
          systemInstruction:
            'You are MapSaarthi, the Digital Growth Guide for Bharat. Give warm, grounded, jargon-free guidance for small Indian businesses under 10 crore revenue.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              spokes: {
                type: Type.OBJECT,
                properties: {
                  gbp: { type: Type.INTEGER },
                  seo: { type: Type.INTEGER },
                  aeo: { type: Type.INTEGER },
                  reviews: { type: Type.INTEGER },
                  website: { type: Type.INTEGER },
                  content: { type: Type.INTEGER },
                  whatsapp: { type: Type.INTEGER },
                  social: { type: Type.INTEGER },
                },
                required: ['gbp', 'seo', 'aeo', 'reviews', 'website', 'content', 'whatsapp', 'social'],
              },
              starterTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    spokeKey: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    content: { type: Type.STRING },
                  },
                  required: ['spokeKey', 'title', 'reason', 'content'],
                },
              },
              personas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    ageRange: { type: Type.STRING },
                    neighbourhood: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    goals: { type: Type.STRING },
                    hesitations: { type: Type.STRING },
                    preferredChannel: { type: Type.STRING },
                  },
                  required: ['name', 'ageRange', 'neighbourhood', 'summary', 'goals', 'hesitations', 'preferredChannel'],
                },
              },
            },
            required: ['spokes', 'starterTasks', 'personas'],
          },
        },
      });

      const parsed = parseGeminiJson<Record<string, unknown>>(response.text, {});
      res.json({
        ...parsed,
        modelUsed: GEMINI_MODELS.strategyAndAudit,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Campaign image draft via Nano Banana image model
  app.post('/api/ai/image', async (req, res) => {
    try {
      const { prompt, aspectRatio = '1:1' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Please provide an image prompt.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.image,
        contents: {
          parts: [{ text: prompt.slice(0, 600) }],
        },
        config: {
          imageConfig: {
            aspectRatio,
          },
        },
      });

      let imageUrl: string | null = null;
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!imageUrl) {
        res.status(502).json({ error: 'No image was returned by the image model.' });
        return;
      }

      res.json({ imageUrl, modelUsed: GEMINI_MODELS.image });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Audio transcription for onboarding answers in English or Hindi
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'en', questionContext = '' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Please provide recorded audio data.' });
        return;
      }

      // Strip codec suffixes such as "audio/webm;codecs=opus" -> "audio/webm"
      const cleanMime = String(mimeType).split(';')[0].trim() || 'audio/webm';
      const allowedMimes = new Set([
        'audio/webm',
        'audio/mp4',
        'audio/mpeg',
        'audio/mp3',
        'audio/ogg',
        'audio/wav',
        'audio/x-wav',
        'audio/aac',
      ]);
      const safeMime = allowedMimes.has(cleanMime) ? cleanMime : 'audio/webm';

      const ai = getGeminiClient();
      const langHint =
        language === 'hi'
          ? 'The speaker may be speaking in Hindi (use Devanagari script) or English. Keep brand names, URLs, and numbers clear.'
          : 'The speaker may be speaking in English, Hindi, or Hinglish. Transcribe accurately in the language spoken.';

      const prompt = `Transcribe this spoken business onboarding answer accurately.${
        questionContext ? ` Question context: ${String(questionContext).slice(0, 140)}.` : ''
      } ${langHint} Return ONLY the clean transcribed answer text with no preamble, labels, or quotes.`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.transcribe,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: audioBase64,
              },
            },
            { text: prompt },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error:
            language === 'hi'
              ? 'आवाज़ साफ़ नहीं सुनाई दी। कृपया थोड़ा पास आकर दोबारा बोलें।'
              : 'Could not hear any speech clearly. Please try recording again.',
        });
        return;
      }

      res.json({
        transcript: transcript.slice(0, 1000),
        modelUsed: GEMINI_MODELS.transcribe,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Grounded Digital Ratha Check audit: Google Search + Google Maps grounding -> strict JSON output
  app.post('/api/ai/ratha-check', async (req, res) => {
    try {
      const {
        name = '',
        category = '',
        locality = '',
        city = '',
        revenueBand = '',
        segment = '',
        growthGoal12m = '',
        hasWebsite = false,
        websiteUrl = '',
        gbpLinkOrName = '',
        socialLinks = '',
        runsAds = false,
        adsDetails = '',
        bestCustomers = '',
        topCompetitors = '',
        whatMakesUsSpecial = '',
        contactChannels = [],
        weeklyMarketingTime = '',
        brandToneWords = [],
        language = 'en',
      } = req.body ?? {};

      const bizName = String(name || '').trim();
      const bizLocality = String(locality || '').trim();
      const bizCity = String(city || '').trim();

      if (!bizName && !bizCity) {
        res.status(400).json({ error: 'Please provide at least a business name or city to run the Ratha Check.' });
        return;
      }

      const competitorsList = String(topCompetitors || '')
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);

      const ai = getGeminiClient();
      const sources: Array<{ title: string; uri: string; sourceType: 'web' | 'maps' }> = [];
      const seenUris = new Set<string>();

      const addSource = (title: string, uri: string, sourceType: 'web' | 'maps') => {
        const cleanUri = String(uri || '').trim();
        if (!cleanUri || seenUris.has(cleanUri) || sources.length >= 12) return;
        seenUris.add(cleanUri);
        sources.push({
          title: String(title || cleanUri).slice(0, 120),
          uri: cleanUri.slice(0, 300),
          sourceType,
        });
      };

      // Step 1: Run Google Search grounding and Google Maps grounding in parallel
      // (Note: googleMaps cannot be combined with googleSearch in one call, and disallows responseMimeType/responseSchema)
      const searchQuery = `Look up this Indian local business and its named competitors using live web search.
Business: "${bizName}" (${category || 'local business'}) in ${bizLocality}, ${bizCity}, India.
Google Business Profile / Maps name provided: ${gbpLinkOrName || 'not provided'}.
Website provided: ${hasWebsite && websiteUrl ? websiteUrl : 'none'}.
Social links provided: ${socialLinks || 'none'}.
Named competitors to benchmark: ${competitorsList.length > 0 ? competitorsList.join(', ') : 'none named'}.

Report ONLY factual information actually found in search results:
1) Whether this business appears in web search, its website accessibility/quality, SEO presence, AI/FAQ clarity, reviews/ratings if publicly listed, and social presence.
2) For each named competitor, report rating, review count, and profile completeness ONLY if actually found. If NOT found, explicitly write "NOT FOUND".
Never invent ratings, review counts, or URLs.`;

      const mapsQuery = `Look up "${gbpLinkOrName || bizName}" in ${bizLocality}, ${bizCity}, India on Google Maps.${
        competitorsList.length > 0
          ? ` Also look up these local competitors in ${bizLocality}, ${bizCity}: ${competitorsList.join(', ')}.`
          : ''
      } Report exact Google Maps star ratings, review counts, photos/hours completeness ONLY for places actually found. If a place is not found on Maps, explicitly state "NOT FOUND ON MAPS".`;

      const [searchResult, mapsResult] = await Promise.allSettled([
        ai.models.generateContent({
          model: GEMINI_MODELS.grounding,
          contents: searchQuery,
          config: {
            tools: [{ googleSearch: {} }],
          },
        }),
        ai.models.generateContent({
          model: GEMINI_MODELS.grounding,
          contents: mapsQuery,
          config: {
            tools: [{ googleMaps: {} }],
          },
        }),
      ]);

      let searchNotes = 'No web search evidence found.';
      let mapsNotes = 'Google Maps grounding was unavailable or returned no places.';
      let searchChunkCount = 0;
      let mapsChunkCount = 0;

      if (searchResult.status === 'fulfilled') {
        searchNotes = (searchResult.value.text ?? '').trim() || searchNotes;
        const chunks = searchResult.value.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        for (const chunk of chunks) {
          if (chunk.web?.uri) {
            searchChunkCount += 1;
            addSource(chunk.web.title || 'Web result', chunk.web.uri, 'web');
          }
        }
      }

      if (mapsResult.status === 'fulfilled') {
        mapsNotes = (mapsResult.value.text ?? '').trim() || mapsNotes;
        const chunks = mapsResult.value.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        for (const chunk of chunks) {
          if (chunk.maps?.uri) {
            mapsChunkCount += 1;
            addSource(chunk.maps.title || 'Google Maps listing', chunk.maps.uri, 'maps');
          }
        }
      }

      // If BOTH grounding lookups failed due to API key / quota error, surface the real error
      if (searchResult.status === 'rejected' && mapsResult.status === 'rejected') {
        throw searchResult.reason;
      }

      const hasAnyGroundingChunks = searchChunkCount + mapsChunkCount > 0;
      const langLabel =
        language === 'hi'
          ? 'simple everyday Hindi (Devanagari script) with zero marketing jargon'
          : 'plain, warm Indian English with zero marketing jargon';

      // Step 2: Synthesize strict JSON audit from grounding evidence + owner onboarding answers
      const spokeSchema = {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER, description: '0 to 100 integer score' },
          bestCompetitorScore: {
            type: Type.INTEGER,
            description: '0 to 100 estimated score of the strongest competitor on this spoke (or local category benchmark if no competitors named)',
          },
          subChecks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING, description: 'Short plain check name (max 70 chars)' },
                passed: { type: Type.BOOLEAN },
                reason: { type: Type.STRING, description: 'One plain-language sentence explaining pass or fail (max 160 chars)' },
              },
              required: ['label', 'passed', 'reason'],
            },
          },
        },
        required: ['score', 'bestCompetitorScore', 'subChecks'],
      };

      const auditResponseSchema = {
        type: Type.OBJECT,
        properties: {
          groundingFound: {
            type: Type.BOOLEAN,
            description: 'True ONLY if public search or Google Maps evidence actually matched this specific business. False if nothing reliable was found.',
          },
          groundingNotice: {
            type: Type.STRING,
            description: 'One plain sentence explaining what public info was found, or plainly stating that nothing was found online and scores are based only on the owner answers.',
          },
          spokes: {
            type: Type.OBJECT,
            properties: {
              gbp: spokeSchema,
              seo: spokeSchema,
              aeo: spokeSchema,
              reviews: spokeSchema,
              website: spokeSchema,
              content: spokeSchema,
              whatsapp: spokeSchema,
              social: spokeSchema,
            },
            required: ['gbp', 'seo', 'aeo', 'reviews', 'website', 'content', 'whatsapp', 'social'],
          },
          topFixes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                spokeKey: { type: Type.STRING },
                title: { type: Type.STRING },
                impactLabel: { type: Type.STRING, description: 'e.g. High impact / बड़ा असर' },
                reason: { type: Type.STRING },
              },
              required: ['rank', 'spokeKey', 'title', 'impactLabel', 'reason'],
            },
          },
          competitors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                rathaScore: { type: Type.INTEGER, description: 'Estimated 0-100 overall Ratha score' },
                estimatedRating: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Star rating 1.0-5.0 ONLY if found in grounding; MUST be null if not found',
                },
                estimatedReviewCount: {
                  type: Type.INTEGER,
                  nullable: true,
                  description: 'Review count ONLY if found in grounding; MUST be null if not found',
                },
                profileCompleteness: {
                  type: Type.STRING,
                  description: 'Short label like "Strong (85%)", "Partial (55%)", or "Not found online"',
                },
                grounded: { type: Type.BOOLEAN },
              },
              required: ['name', 'rathaScore', 'profileCompleteness', 'grounded'],
            },
          },
        },
        required: ['groundingFound', 'groundingNotice', 'spokes', 'topFixes', 'competitors'],
      };

      const synthesisPrompt = `You are MapSaarthi's Digital Ratha auditor for small Indian local businesses.
Produce a strict JSON audit in ${langLabel}.

OWNER ONBOARDING ANSWERS:
- Business name: ${bizName || 'Not shared'}
- Category: ${category || 'Local business'}
- Locality & City: ${bizLocality}, ${bizCity}
- Revenue band / Segment: ${revenueBand || 'Not shared'} (${segment || 'Unset'})
- 12-month goal: ${growthGoal12m || 'Not shared'}
- Has website: ${hasWebsite ? `Yes (${websiteUrl || 'URL not shared'})` : 'No website'}
- Google Business Profile: ${gbpLinkOrName || 'Not shared'}
- Social links: ${socialLinks || 'None shared'}
- Runs ads: ${runsAds ? `Yes (${adsDetails || 'details not shared'})` : 'No'}
- Best customers: ${bestCustomers || 'Not shared'}
- Named competitors: ${competitorsList.length > 0 ? competitorsList.join(', ') : 'None named'}
- What makes them different: ${whatMakesUsSpecial || 'Not shared'}
- Contact channels: ${Array.isArray(contactChannels) && contactChannels.length > 0 ? contactChannels.join(', ') : 'Not shared'}
- Weekly marketing time: ${weeklyMarketingTime || 'Not shared'}
- Brand tone words: ${Array.isArray(brandToneWords) && brandToneWords.length > 0 ? brandToneWords.join(', ') : 'Not shared'}

LIVE GOOGLE SEARCH GROUNDING EVIDENCE (${searchChunkCount} web sources):
${searchNotes}

LIVE GOOGLE MAPS GROUNDING EVIDENCE (${mapsChunkCount} maps sources):
${mapsNotes}

STRICT RULES:
1. NEVER invent Google ratings, review counts, or fake facts.
2. If grounding found no verified public listing for "${bizName}" in ${bizCity} (or if ${hasAnyGroundingChunks ? 'the sources do not match this exact business' : 'zero sources were returned'}), set "groundingFound": false, state plainly in "groundingNotice" that public search/Maps found nothing so scores are based only on the owner's answers, and do NOT invent any ratings or reviews.
3. For EVERY ONE of the 8 spokes (gbp, seo, aeo, reviews, website, content, whatsapp, social), return a 0–100 integer score, a bestCompetitorScore (0–100), and 2 to 4 subChecks (each with label, passed boolean, and a one-line plain reason).
4. Return exactly 3 "topFixes" ranked 1, 2, 3 by real impact. spokeKey must be one of: gbp, seo, aeo, reviews, website, content, whatsapp, social.
5. For "competitors": include an entry for EVERY competitor named by the owner (${competitorsList.length > 0 ? competitorsList.join(', ') : 'return an empty array if none were named'}). Set estimatedRating and estimatedReviewCount to null whenever grounding did not find verified numbers for that competitor.`;

      let synthResponse;
      let modelUsed: string = GEMINI_MODELS.strategyAndAudit;
      try {
        synthResponse = await ai.models.generateContent({
          model: GEMINI_MODELS.strategyAndAudit,
          contents: synthesisPrompt,
          config: {
            systemInstruction:
              'You are MapSaarthi, the honest Digital Growth Guide for Bharat. Never fabricate reviews or ratings. Use simple, jargon-free language.',
            responseMimeType: 'application/json',
            responseSchema: auditResponseSchema,
          },
        });
      } catch (proError) {
        const msg = proError instanceof Error ? proError.message : String(proError);
        // If Pro requires a paid key not yet attached, transparently run synthesis on Gemini 4 Hydrogen
        if (msg.includes('403') || msg.includes('429') || msg.includes('PERMISSION_DENIED') || msg.includes('RESOURCE_EXHAUSTED')) {
          modelUsed = GEMINI_MODELS.grounding;
          synthResponse = await ai.models.generateContent({
            model: GEMINI_MODELS.grounding,
            contents: synthesisPrompt,
            config: {
              systemInstruction:
                'You are MapSaarthi, the honest Digital Growth Guide for Bharat. Never fabricate reviews or ratings. Use simple, jargon-free language.',
              responseMimeType: 'application/json',
              responseSchema: auditResponseSchema,
            },
          });
        } else {
          throw proError;
        }
      }

      const parsed = parseGeminiJson<{
        groundingFound?: boolean;
        groundingNotice?: string;
        spokes?: Record<string, Record<string, unknown>>;
        topFixes?: Array<Record<string, unknown>>;
        competitors?: Array<Record<string, unknown>>;
      }>(synthResponse.text, {});
      const validSpokeKeys = ['gbp', 'seo', 'aeo', 'reviews', 'website', 'content', 'whatsapp', 'social'] as const;

      const clamp = (n: unknown) => {
        const num = Number(n);
        if (!Number.isFinite(num)) return 30;
        return Math.max(0, Math.min(100, Math.round(num)));
      };

      const cleanSpokesScores: Record<string, number> = {};
      const cleanSpokeDetails: Record<
        string,
        {
          bestCompetitorScore: number;
          subChecks: Array<{ label: string; passed: boolean; reason: string }>;
        }
      > = {};

      for (const key of validSpokeKeys) {
        const rawSpoke = parsed?.spokes?.[key] ?? {};
        cleanSpokesScores[key] = clamp(rawSpoke.score);
        const rawChecks = Array.isArray(rawSpoke.subChecks) ? rawSpoke.subChecks : [];
        cleanSpokeDetails[key] = {
          bestCompetitorScore: clamp(rawSpoke.bestCompetitorScore ?? 70),
          subChecks: rawChecks.slice(0, 4).map((c: Record<string, unknown>) => ({
            label: String(c.label || 'Check').slice(0, 90),
            passed: Boolean(c.passed),
            reason: String(c.reason || '').slice(0, 200),
          })),
        };
      }

      const rawFixes = Array.isArray(parsed?.topFixes) ? parsed.topFixes : [];
      const cleanTopFixes = rawFixes.slice(0, 3).map((f: Record<string, unknown>, idx: number) => {
        const sKey = validSpokeKeys.includes(String(f.spokeKey) as (typeof validSpokeKeys)[number])
          ? String(f.spokeKey)
          : 'gbp';
        return {
          rank: idx + 1,
          spokeKey: sKey,
          title: String(f.title || 'Improve key spoke').slice(0, 140),
          impactLabel: String(f.impactLabel || (language === 'hi' ? 'बड़ा असर' : 'High impact')).slice(0, 40),
          reason: String(f.reason || '').slice(0, 260),
        };
      });

      const rawCompetitors = Array.isArray(parsed?.competitors) ? parsed.competitors : [];
      const cleanCompetitors = rawCompetitors.slice(0, 5).map((c: Record<string, unknown>) => {
        const isGrounded = Boolean(c.grounded) && hasAnyGroundingChunks;
        const ratingNum =
          isGrounded && c.estimatedRating !== null && c.estimatedRating !== undefined && Number.isFinite(Number(c.estimatedRating))
            ? Math.max(1, Math.min(5, Math.round(Number(c.estimatedRating) * 10) / 10))
            : null;
        const reviewNum =
          isGrounded && c.estimatedReviewCount !== null && c.estimatedReviewCount !== undefined && Number.isFinite(Number(c.estimatedReviewCount))
            ? Math.max(0, Math.round(Number(c.estimatedReviewCount)))
            : null;
        return {
          name: String(c.name || 'Competitor').slice(0, 100),
          rathaScore: clamp(c.rathaScore ?? 55),
          estimatedRating: ratingNum,
          estimatedReviewCount: reviewNum,
          profileCompleteness: String(
            c.profileCompleteness || (language === 'hi' ? 'ऑनलाइन जानकारी नहीं मिली' : 'Not found online')
          ).slice(0, 60),
          grounded: isGrounded,
        };
      });

      const groundingFound = Boolean(parsed?.groundingFound) && hasAnyGroundingChunks;
      const defaultNotice = groundingFound
        ? language === 'hi'
          ? 'गूगल सर्च/मैप्स से मिली सार्वजनिक जानकारी और आपके जवाबों के आधार पर यह रथ चेक तैयार किया गया है।'
          : 'Scored using public Google Search/Maps findings together with your onboarding answers.'
        : language === 'hi'
        ? 'गूगल सर्च और मैप्स पर अभी आपके बिज़नेस की पक्की लिस्टिंग नहीं मिली, इसलिए यह स्कोर केवल आपके जवाबों के आधार पर है — कोई भी रिव्यू या रेटिंग अनुमान से नहीं जोड़ी गई है।'
        : 'Public search and Google Maps found no verified listing for your business yet, so this score is based only on your answers — no ratings or reviews were invented.';

      res.json({
        groundingFound,
        groundingNotice: String(parsed?.groundingNotice || defaultNotice).slice(0, 380),
        spokes: cleanSpokesScores,
        spokeDetails: cleanSpokeDetails,
        topFixes: cleanTopFixes,
        competitors: cleanCompetitors,
        sources,
        modelUsed,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 6-Agent Team endpoint (Golden Rule: always returns DRAFT payloads, never publishes)
  app.post('/api/agents/run', async (req, res) => {
    try {
      const { agentId, language = 'en', business, options, scoreContext } = req.body ?? {};
      const validAgents: AgentId[] = ['gbp', 'seo_aeo_geo', 'whatsapp', 'website', 'content', 'insights'];
      if (!agentId || !validAgents.includes(agentId)) {
        res.status(400).json({ error: 'Please provide a valid agentId (gbp, seo_aeo_geo, whatsapp, website, content, insights).' });
        return;
      }
      if (!business || !business.name) {
        res.status(400).json({ error: 'Please provide business context to run the agent.' });
        return;
      }

      const result = await runAgentTeamMember({
        agentId,
        language: language === 'hi' ? 'hi' : 'en',
        business,
        options: options || {},
        scoreContext: scoreContext || {},
      });

      res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Generate 3 target customer personas from onboarding answers + Ratha Check
  app.post('/api/personas/generate', async (req, res) => {
    try {
      const { business, scoreSnapshot, language = 'en' } = req.body ?? {};
      if (!business || !business.name) {
        res.status(400).json({ error: 'Please provide business details to generate personas.' });
        return;
      }

      const result = await generateTargetPersonas({
        business,
        scoreSnapshot: scoreSnapshot || undefined,
        language: language === 'hi' ? 'hi' : 'en',
      });

      res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // "Ask [name]" — honest persona reaction + one suggested improvement for any pasted draft
  app.post('/api/personas/ask', async (req, res) => {
    try {
      const { persona, business, draft, language = 'en' } = req.body ?? {};
      if (!persona || !persona.name) {
        res.status(400).json({ error: 'Please select a persona to ask.' });
        return;
      }
      if (!draft || typeof draft !== 'string' || draft.trim().length < 5) {
        res.status(400).json({ error: 'Please paste a draft (post, WhatsApp message, or reply) to test.' });
        return;
      }

      const result = await askPersonaAboutDraft({
        persona,
        business: business || { name: 'Your Business' },
        draft: draft.trim(),
        language: language === 'hi' ? 'hi' : 'en',
      });

      res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Server-side Google Maps Platform Places API (New) proxy (avoids browser CORS trap CF1)
  app.post('/api/maps/place-storefront', async (req, res) => {
    try {
      const { query, language = 'en', maxPlaces = 3, maxPhotosPerPlace = 3 } = req.body ?? {};
      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Please enter a business name and locality to search Google Maps.' });
        return;
      }

      const result = await searchPlaceStorefronts({
        textQuery: query.trim(),
        language: language === 'hi' ? 'hi' : 'en',
        maxPlaces: Number(maxPlaces) || 3,
        maxPhotosPerPlace: Number(maxPhotosPerPlace) || 3,
      });

      res.json(result);
    } catch (error) {
      if (error instanceof GmpQuotaError) {
        res.status(429).json({ error: error.message, code: error.code });
        return;
      }
      const msg = error instanceof Error ? error.message : 'Unable to search Google Places right now.';
      res.status(502).json({ error: msg, code: 'MAPS_PROXY_ERROR' });
    }
  });

  // Interactive Photorealistic 3D Storefront & Map Tile ("3D Chariot View")
  app.post('/api/ai/generate-3d-tile', async (req, res) => {
    try {
      const {
        business,
        lighting = 'daylight',
        customHighlights = '',
        language = 'en',
        selectedPhotoUri,
        placeMetadata,
        autoFetchPlacesPhoto = false,
      } = req.body ?? {};
      if (!business || typeof business.name !== 'string' || !business.name.trim()) {
        res.status(400).json({ error: 'Please provide your business name to generate a 3D storefront map tile.' });
        return;
      }

      const result = await generateStorefront3DTile({
        business,
        lighting: lighting === 'evening' ? 'evening' : 'daylight',
        customHighlights: typeof customHighlights === 'string' ? customHighlights : '',
        language: language === 'hi' ? 'hi' : 'en',
        selectedPhotoUri: typeof selectedPhotoUri === 'string' ? selectedPhotoUri : undefined,
        placeMetadata: placeMetadata && typeof placeMetadata === 'object' ? placeMetadata : undefined,
        autoFetchPlacesPhoto: Boolean(autoFetchPlacesPhoto),
      });

      res.json(result);
    } catch (error) {
      if (error instanceof GmpQuotaError) {
        res.status(429).json({ error: error.message, code: error.code });
        return;
      }
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Async Building-to-3D Pipeline Jobs: enqueue + live status polling
  app.post('/api/ai/3d-jobs', (req, res) => {
    const {
      business,
      lighting = 'daylight',
      customHighlights = '',
      language = 'en',
      selectedPhotoUri,
      placeMetadata,
      autoFetchPlacesPhoto = false,
    } = req.body ?? {};

    if (!business || typeof business.name !== 'string' || !business.name.trim()) {
      res.status(400).json({
        error: 'Please provide your business name to start the 3D storefront pipeline.',
      });
      return;
    }

    const job = startStorefrontPipelineJob({
      business,
      lighting: lighting === 'evening' ? 'evening' : 'daylight',
      customHighlights: typeof customHighlights === 'string' ? customHighlights : '',
      language: language === 'hi' ? 'hi' : 'en',
      selectedPhotoUri: typeof selectedPhotoUri === 'string' ? selectedPhotoUri : undefined,
      placeMetadata: placeMetadata && typeof placeMetadata === 'object' ? placeMetadata : undefined,
      autoFetchPlacesPhoto: Boolean(autoFetchPlacesPhoto),
    });

    res.status(202).json({ job });
  });

  app.get('/api/ai/3d-jobs/:jobId', (req, res) => {
    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) {
      res.status(400).json({ error: 'Missing jobId parameter.' });
      return;
    }

    const job = getStorefrontPipelineJob(jobId);
    if (!job) {
      res.status(404).json({ error: '3D build job not found or expired.' });
      return;
    }

    res.json({ job });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MapSaarthi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
