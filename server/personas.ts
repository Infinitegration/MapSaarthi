import { Type } from '@google/genai';
import { GEMINI_MODELS } from './geminiConfig.ts';
import { getGeminiClient } from './geminiClient.ts';
import { parseGeminiJson } from './jsonUtils.ts';

export interface PersonaBusinessInput {
  name: string;
  category?: string;
  locality?: string;
  city?: string;
  revenueBand?: string;
  segment?: string;
  growthGoal12m?: string;
  hasWebsite?: boolean;
  websiteUrl?: string;
  gbpLinkOrName?: string;
  socialLinks?: string;
  runsAds?: boolean;
  adsDetails?: string;
  bestCustomers?: string;
  topCompetitors?: string;
  whatMakesUsSpecial?: string;
  contactChannels?: string[];
  weeklyMarketingTime?: string;
  brandToneWords?: string[];
  brandVoice?: string;
  idealCustomer?: string;
  mainGoal?: string;
}

export interface PersonaScoreInput {
  rathaScore?: number;
  spokes?: Record<string, number>;
  groundingFound?: boolean;
  groundingNotice?: string;
  spokeDetails?: Record<
    string,
    {
      bestCompetitorScore?: number;
      subChecks?: Array<{ label: string; passed: boolean; reason: string }>;
    }
  >;
  topFixes?: Array<{ title: string; spokeKey: string; reason: string }>;
  competitors?: Array<{
    name: string;
    rathaScore?: number;
    estimatedRating?: number | null;
    estimatedReviewCount?: number | null;
    profileCompleteness?: string;
  }>;
}

export interface GeneratedPersonaPayload {
  name: string;
  age: number;
  ageRange: string;
  roleTag: string;
  photoDescription: string;
  neighbourhood: string;
  dayInLife: string;
  summary: string;
  searches: string[];
  goals: string;
  hesitations: string;
  channels: string[];
  preferredChannel: string;
  sayThis: string[];
  neverSayThis: string[];
  evidence: string;
  generatedByAi: boolean;
}

export interface AskPersonaInput {
  persona: {
    name: string;
    age?: number;
    ageRange?: string;
    roleTag?: string;
    neighbourhood?: string;
    dayInLife?: string;
    summary?: string;
    searches?: string[];
    goals?: string;
    hesitations?: string;
    channels?: string[];
    sayThis?: string[];
    neverSayThis?: string[];
    evidence?: string;
  };
  business: {
    name: string;
    category?: string;
    locality?: string;
    city?: string;
    whatMakesUsSpecial?: string;
  };
  draft: string;
  language: 'en' | 'hi';
}

export interface AskPersonaResult {
  verdict: string;
  honestReaction: string;
  oneImprovement: string;
  improvedSnippet: string;
  modelUsed: string;
}

function buildContextSummary(business: PersonaBusinessInput, score?: PersonaScoreInput): string {
  const lines: string[] = [
    `Business Name: ${business.name}`,
    `Category: ${business.category || 'Local business'}`,
    `Location: ${[business.locality, business.city].filter(Boolean).join(', ') || 'India'}`,
    `Revenue Band / Segment: ${business.revenueBand || 'Under ₹10 Cr'} (${business.segment || 'S1/S2'})`,
    `12-Month Goal: ${business.growthGoal12m || business.mainGoal || 'Steady local customers'}`,
    `Best Customers (Owner answer): ${business.bestCustomers || business.idealCustomer || 'Local families and nearby residents'}`,
    `What Makes Us Special: ${business.whatMakesUsSpecial || 'Personal care, honest pricing, local trust'}`,
    `Top Competitors: ${business.topCompetitors || 'Nearby local businesses'}`,
    `Has Website: ${business.hasWebsite ? `Yes (${business.websiteUrl || 'provided'})` : 'No website yet'}`,
    `Google Business Profile: ${business.gbpLinkOrName || 'Not specified'}`,
    `Social Links: ${business.socialLinks || 'Not specified'}`,
    `Contact Channels: ${(business.contactChannels || []).join(', ') || 'WhatsApp, Calls, Walk-in'}`,
    `Brand Tone Words: ${(business.brandToneWords || []).join(', ') || business.brandVoice || 'Warm, honest, helpful'}`,
  ];

  if (score) {
    if (typeof score.rathaScore === 'number') {
      lines.push(`Latest Ratha Score: ${score.rathaScore}/100`);
    }
    if (score.spokes) {
      lines.push(
        `8 Spoke Scores: ${Object.entries(score.spokes)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      );
    }
    if (score.groundingNotice) {
      lines.push(`Ratha Check Grounding Note: ${score.groundingNotice}`);
    }
    if (score.spokeDetails) {
      const checkSnippets: string[] = [];
      for (const [spoke, detail] of Object.entries(score.spokeDetails)) {
        for (const chk of detail?.subChecks?.slice(0, 2) ?? []) {
          checkSnippets.push(`[${spoke} ${chk.passed ? 'PASS' : 'FAIL'}] ${chk.label}: ${chk.reason}`);
        }
      }
      if (checkSnippets.length > 0) {
        lines.push(`Ratha Check Sub-Check Signals:\n${checkSnippets.slice(0, 10).join('\n')}`);
      }
    }
    if (score.topFixes && score.topFixes.length > 0) {
      lines.push(
        `Top 3 Ratha Fixes: ${score.topFixes.map((f) => `${f.title} (${f.reason})`).join(' | ')}`
      );
    }
    if (score.competitors && score.competitors.length > 0) {
      lines.push(
        `Competitor Benchmarks: ${score.competitors
          .map(
            (c) =>
              `${c.name} (Ratha ${c.rathaScore ?? 'N/A'}, rating ${c.estimatedRating ?? 'unlisted'}, reviews ${c.estimatedReviewCount ?? 'unlisted'})`
          )
          .join('; ')}`
      );
    }
  }

  return lines.join('\n');
}

async function generateStructuredWithFallback(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  preferPro?: boolean;
}) {
  const ai = getGeminiClient();
  const primaryModel = params.preferPro ? GEMINI_MODELS.strategyAndAudit : GEMINI_MODELS.shortDraft;
  const fallbackModel = GEMINI_MODELS.grounding;

  try {
    const response = await ai.models.generateContent({
      model: primaryModel,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    });
    return { text: (response.text ?? '{}').trim(), modelUsed: primaryModel };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      params.preferPro &&
      (msg.includes('403') ||
        msg.includes('429') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('RESOURCE_EXHAUSTED'))
    ) {
      const response = await ai.models.generateContent({
        model: fallbackModel,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });
      return { text: (response.text ?? '{}').trim(), modelUsed: fallbackModel };
    }
    throw err;
  }
}

export async function generateTargetPersonas(input: {
  business: PersonaBusinessInput;
  scoreSnapshot?: PersonaScoreInput;
  language: 'en' | 'hi';
}): Promise<{ personas: GeneratedPersonaPayload[]; modelUsed: string }> {
  const { business, scoreSnapshot, language } = input;
  const isHi = language === 'hi';
  const langLabel = isHi
    ? 'simple everyday Hindi (Devanagari script) with natural Hinglish search phrases where Indian customers actually type them'
    : 'plain, warm Indian English with natural Hinglish search phrases where Indian customers actually type them';

  const contextBlock = buildContextSummary(business, scoreSnapshot);

  const schema = {
    type: Type.OBJECT,
    properties: {
      personas: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: 'Realistic Indian customer name (e.g., Priya, Ramesh ji, Ankit)' },
            age: { type: Type.INTEGER, description: 'Specific representative age between 18 and 75' },
            roleTag: { type: Type.STRING, description: 'Short 2-5 word role like Working mother or Retired government officer' },
            neighbourhood: { type: Type.STRING, description: 'Specific locality/area in the business city' },
            photoDescription: {
              type: Type.STRING,
              description: 'A single vivid one-line visual portrait description (no real photo URLs, just a warm 1-line scene description)',
            },
            dayInLife: {
              type: Type.STRING,
              description: '2-3 plain sentences describing a day in their life and the moment they look for this business',
            },
            summary: { type: Type.STRING, description: 'One concise plain-language summary line' },
            searches: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 realistic phrases they actually type or speak into Google/Maps, in Hinglish where natural',
            },
            goals: { type: Type.STRING, description: 'What they want most from this business (1-2 plain sentences)' },
            hesitations: { type: Type.STRING, description: 'What they fear or worry about before choosing (1-2 plain sentences)' },
            channels: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 channels they actually use (e.g. Google Maps reviews, WhatsApp, Phone call, Instagram)',
            },
            sayThis: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 concrete short lines the brand SHOULD say to win this customer',
            },
            neverSayThis: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 concrete lines or habits the brand should NEVER say to this customer',
            },
            evidence: {
              type: Type.STRING,
              description: '1-2 sentences citing which onboarding answers, Ratha Check signals, review themes, or local search patterns this persona is based on',
            },
          },
          required: [
            'name',
            'age',
            'roleTag',
            'neighbourhood',
            'photoDescription',
            'dayInLife',
            'summary',
            'searches',
            'goals',
            'hesitations',
            'channels',
            'sayThis',
            'neverSayThis',
            'evidence',
          ],
        },
      },
    },
    required: ['personas'],
  };

  const prompt = `Using the owner's onboarding answers AND the Ratha Check findings below, generate EXACTLY 3 distinct, realistic target customer personas for this Indian local business.

${contextBlock}

REQUIREMENTS:
1. Write all descriptions in ${langLabel}. Zero marketing jargon.
2. Make the 3 personas genuinely distinct in age, life stage, urgency, and preferred channels (e.g., busy family decision-maker, trust-focused senior/established buyer, quick mobile-first young buyer — adapted naturally to the business's exact category and locality).
3. photoDescription MUST be a single evocative one-line text description (do NOT include URLs or claim real photos).
4. searches MUST be 3–4 authentic queries in the customer's own words, using natural Hinglish where real Indian customers search that way (e.g., "best ... near me", "timings aur fees ...", etc.).
5. sayThis and neverSayThis MUST be exact, practical brand lines the business owner can actually use on WhatsApp, Google Business Profile, or in-person.
6. evidence MUST honestly explain which onboarding answers, Ratha Check sub-checks, review themes, or local search patterns support this persona. Never invent fake star ratings or review counts that were not in the context.`;

  const { text, modelUsed } = await generateStructuredWithFallback({
    prompt,
    systemInstruction:
      'You are MapSaarthi’s customer insight guide for small Indian local businesses. Write warmly, practically, and without marketing jargon. Always return valid JSON.',
    responseSchema: schema,
    preferPro: true,
  });

  const parsed = parseGeminiJson<{ personas?: Array<Record<string, unknown>> }>(text, {});
  const rawList: Array<Record<string, unknown>> = Array.isArray(parsed?.personas)
    ? parsed.personas
    : [];

  const defaultArea = [business.locality, business.city].filter(Boolean).join(', ') || 'India';

  const cleanPersonas: GeneratedPersonaPayload[] = rawList.slice(0, 3).map((item, idx) => {
    const rawAge = Number(item.age);
    const age = Number.isFinite(rawAge) ? Math.max(16, Math.min(85, Math.round(rawAge))) : 32 + idx * 12;
    const channels = Array.isArray(item.channels)
      ? item.channels.map((c) => String(c || '').trim().slice(0, 60)).filter(Boolean).slice(0, 6)
      : ['Google Maps', 'WhatsApp'];
    const searches = Array.isArray(item.searches)
      ? item.searches.map((s) => String(s || '').trim().slice(0, 150)).filter(Boolean).slice(0, 5)
      : [];
    const sayThis = Array.isArray(item.sayThis)
      ? item.sayThis.map((s) => String(s || '').trim().slice(0, 210)).filter(Boolean).slice(0, 4)
      : [];
    const neverSayThis = Array.isArray(item.neverSayThis)
      ? item.neverSayThis.map((s) => String(s || '').trim().slice(0, 210)).filter(Boolean).slice(0, 4)
      : [];

    const name = String(item.name || `Customer ${idx + 1}`).trim().slice(0, 100);
    const roleTag = String(item.roleTag || '').trim().slice(0, 100);
    const summary =
      String(item.summary || item.dayInLife || '').trim().slice(0, 380) ||
      `${name} from ${defaultArea}`;

    return {
      name,
      age,
      ageRange: isHi ? `${age} वर्ष` : `${age} yrs`,
      roleTag,
      photoDescription: String(item.photoDescription || '').trim().slice(0, 270),
      neighbourhood: String(item.neighbourhood || defaultArea).trim().slice(0, 100),
      dayInLife: String(item.dayInLife || summary).trim().slice(0, 580),
      summary,
      searches,
      goals: String(item.goals || '').trim().slice(0, 380) || (isHi ? 'भरोसेमंद लोकल सेवा' : 'Reliable local service'),
      hesitations:
        String(item.hesitations || '').trim().slice(0, 380) ||
        (isHi ? 'फ़ीस और समय की अस्पष्टता' : 'Unclear fees or wait time'),
      channels,
      preferredChannel: channels.slice(0, 3).join(' + ').slice(0, 95) || 'WhatsApp',
      sayThis,
      neverSayThis,
      evidence: String(item.evidence || '').trim().slice(0, 480),
      generatedByAi: true,
    };
  });

  if (cleanPersonas.length === 0) {
    throw new Error('Could not generate customer personas from Gemini. Please try again.');
  }

  return { personas: cleanPersonas, modelUsed };
}

export async function askPersonaAboutDraft(input: AskPersonaInput): Promise<AskPersonaResult> {
  const { persona, business, draft, language } = input;
  const isHi = language === 'hi';
  const langLabel = isHi
    ? 'natural everyday Hindi (Devanagari script, with light Hinglish words where natural for this person)'
    : 'natural, candid Indian English (with light Hinglish words if natural for this person)';

  const schema = {
    type: Type.OBJECT,
    properties: {
      verdict: {
        type: Type.STRING,
        description: 'Short 3-8 word gut-check reaction (e.g., "Would message on WhatsApp" or "Needs clearer price first")',
      },
      honestReaction: {
        type: Type.STRING,
        description: '2-4 sentences in first person ("I...") giving this persona’s honest, unfiltered reaction to the draft',
      },
      oneImprovement: {
        type: Type.STRING,
        description: 'Exactly ONE clear, practical improvement tailored to this persona’s wants and fears',
      },
      improvedSnippet: {
        type: Type.STRING,
        description: 'A short revised version of the owner’s draft with that one improvement applied',
      },
    },
    required: ['verdict', 'honestReaction', 'oneImprovement', 'improvedSnippet'],
  };

  const prompt = `Roleplay strictly as this specific Indian local customer and react honestly to a marketing draft written by "${business.name}" (${business.category || 'local business'} in ${[business.locality, business.city].filter(Boolean).join(', ')}).

PERSONA PROFILE:
- Name & Age: ${persona.name} (${persona.age ? `${persona.age} years old` : persona.ageRange || 'local customer'}${persona.roleTag ? `, ${persona.roleTag}` : ''})
- Area: ${persona.neighbourhood || business.locality || 'Local area'}
- Day in their life: ${persona.dayInLife || persona.summary || ''}
- Searches for: ${(persona.searches || []).join(' | ') || 'Local trusted option'}
- Wants: ${persona.goals || ''}
- Fears: ${persona.hesitations || ''}
- Channels used: ${(persona.channels || []).join(', ') || ''}
- Lines that work on them ("Say this"): ${(persona.sayThis || []).join(' | ') || ''}
- Lines that turn them off ("Never say this"): ${(persona.neverSayThis || []).join(' | ') || ''}

OWNER'S DRAFT TO TEST:
"""
${draft.slice(0, 2000)}
"""

INSTRUCTIONS:
1. Respond in ${langLabel}.
2. Be genuinely honest — not flattering! If the draft misses prices, timings, empathy, or feels salesy/generic to THIS persona, say so politely and clearly in first person.
3. Give EXACTLY ONE concrete suggested improvement (the single highest-leverage tweak for this persona).
4. Provide a crisp improvedSnippet showing the owner's draft with that one improvement applied.`;

  const { text, modelUsed } = await generateStructuredWithFallback({
    prompt,
    systemInstruction:
      'You are roleplaying a real local Indian customer reacting candidly to a small business draft. Be warm, honest, specific, and jargon-free.',
    responseSchema: schema,
    preferPro: false,
  });

  const parsed = parseGeminiJson<Record<string, unknown>>(text, {});

  return {
    verdict: String(parsed.verdict || (isHi ? 'ईमानदार प्रतिक्रिया' : 'Honest gut check')).slice(0, 120),
    honestReaction: String(parsed.honestReaction || '').trim().slice(0, 1000),
    oneImprovement: String(parsed.oneImprovement || '').trim().slice(0, 600),
    improvedSnippet: String(parsed.improvedSnippet || '').trim().slice(0, 2000),
    modelUsed,
  };
}
