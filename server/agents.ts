import fs from 'fs';
import path from 'path';
import { Type } from '@google/genai';
import { GEMINI_MODELS } from './geminiConfig.ts';
import { getGeminiClient } from './geminiClient.ts';
import { generateStorefront3DTile } from './storefrontTile.ts';
import { parseGeminiJson } from './jsonUtils.ts';

export type AgentId = 'gbp' | 'seo_aeo_geo' | 'whatsapp' | 'website' | 'content' | 'insights';
export type SpokeKey = 'gbp' | 'seo' | 'aeo' | 'reviews' | 'website' | 'content' | 'whatsapp' | 'social';
export type WheelKey = 'found' | 'chosen' | 'contacted';
export type ActionChannel = 'gbp' | 'whatsapp' | 'website' | 'instagram' | 'general';

export interface AgentBusinessContext {
  name: string;
  category: string;
  locality: string;
  city: string;
  revenueBand?: string;
  segment?: string;
  growthGoal12m?: string;
  hasWebsite?: boolean;
  websiteUrl?: string;
  gbpLinkOrName?: string;
  socialLinks?: string;
  bestCustomers?: string;
  topCompetitors?: string;
  whatMakesUsSpecial?: string;
  contactChannels?: string[];
  weeklyMarketingTime?: string;
  brandToneWords?: string[];
  brandVoice?: string;
  whatsappNumber?: string;
}

export interface AgentScoreSummary {
  rathaScore: number;
  foundScore: number;
  chosenScore: number;
  contactedScore: number;
  spokes: Record<SpokeKey, number>;
  periodLabel?: string;
}

export interface AgentRunInput {
  agentId: AgentId;
  language: 'en' | 'hi';
  business: AgentBusinessContext;
  options?: {
    gbpMode?: 'post' | 'review_reply';
    gbpPostType?: 'offer' | 'update' | 'event';
    reviewText?: string;
    reviewerName?: string;
    reviewRating?: number;
    festivalName?: string;
    topicNote?: string;
    searchLanguageHint?: string;
    contentMode?: 'instagram_post' | 'storefront_3d_tile';
    tileLighting?: 'daylight' | 'evening';
    customHighlights?: string;
  };
  scoreContext?: {
    latest?: AgentScoreSummary | null;
    previous?: AgentScoreSummary | null;
    approvedCount?: number;
    draftCount?: number;
  };
}

export interface AgentDraftResult {
  agentId: AgentId;
  agentName: string;
  agentRole: string;
  spokeKey: SpokeKey;
  wheelKey: WheelKey;
  expectedLift: number;
  actionChannel: ActionChannel;
  title: string;
  reason: string;
  content: string;
  faqJsonLd?: string;
  websitePreview?: {
    businessName: string;
    category: string;
    locality: string;
    city: string;
    heroHeadline: string;
    heroSubheadline: string;
    ctaLabel: string;
    services: Array<{ name: string; description: string; priceNote?: string }>;
    reviewHighlights: Array<{ author: string; quote: string }>;
    faqs: Array<{ question: string; answer: string }>;
    hoursNote: string;
    addressNote: string;
    whatsappNumber: string;
    whatsappMessage: string;
    mapQuery: string;
  };
  imageUrl?: string;
  imageDisclosure?: string;
  imageAttribution?: string;
  imageError?: string;
  complianceNote?: string;
  modelUsed: string;
}

export const GENERATED_MEDIA_DIR = path.resolve(process.cwd(), 'generated-media');

function ensureMediaDir() {
  if (!fs.existsSync(GENERATED_MEDIA_DIR)) {
    fs.mkdirSync(GENERATED_MEDIA_DIR, { recursive: true });
  }
}

export function saveGeneratedImage(base64Data: string, mimeType: string): string {
  ensureMediaDir();
  const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : mimeType.includes('webp') ? 'webp' : 'png';
  const fileName = `ms_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const fullPath = path.join(GENERATED_MEDIA_DIR, fileName);
  fs.writeFileSync(fullPath, Buffer.from(base64Data, 'base64'));
  return `/api/media/${fileName}`;
}

function formatBrandContext(b: AgentBusinessContext): string {
  const tone =
    Array.isArray(b.brandToneWords) && b.brandToneWords.length > 0
      ? b.brandToneWords.join(', ')
      : b.brandVoice || 'Warm, honest, neighbourhood-friendly';
  const channels =
    Array.isArray(b.contactChannels) && b.contactChannels.length > 0
      ? b.contactChannels.join(', ')
      : 'Phone calls, WhatsApp, walk-in';

  return `BUSINESS BRAND CONTEXT:
- Name: ${b.name}
- Category: ${b.category || 'Local business'}
- Locality & City: ${b.locality || ''}, ${b.city || 'India'}
- Segment / Revenue: ${b.segment || 'S1/S2'} (${b.revenueBand || 'small local business'})
- What makes them different: ${b.whatMakesUsSpecial || 'Personal care, honest advice, and reliable local service'}
- Best customers: ${b.bestCustomers || 'Nearby families and local residents'}
- 12-month goal: ${b.growthGoal12m || 'Steady local enquiries and repeat customers'}
- Website: ${b.hasWebsite && b.websiteUrl ? b.websiteUrl : 'No website yet'}
- Google Business Profile: ${b.gbpLinkOrName || b.name}
- Contact channels: ${channels}
- WhatsApp number: ${b.whatsappNumber || 'Not provided'}
- Brand tone: ${tone}`;
}

function getLangInstruction(language: 'en' | 'hi'): string {
  return language === 'hi'
    ? 'simple, warm everyday Hindi (Devanagari script) that Indian local customers actually speak — zero heavy marketing jargon'
    : 'plain, warm Indian English — zero marketing jargon';
}

async function generateJsonWithProFallback(
  prompt: string,
  systemInstruction: string,
  responseSchema: Record<string, unknown>
): Promise<{ text: string; modelUsed: string }> {
  const ai = getGeminiClient();
  try {
    const res = await ai.models.generateContent({
      model: GEMINI_MODELS.strategyAndAudit,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
    return { text: (res.text ?? '{}').trim(), modelUsed: GEMINI_MODELS.strategyAndAudit };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('403') || msg.includes('429') || msg.includes('PERMISSION_DENIED') || msg.includes('RESOURCE_EXHAUSTED')) {
      const res = await ai.models.generateContent({
        model: GEMINI_MODELS.grounding,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      return { text: (res.text ?? '{}').trim(), modelUsed: GEMINI_MODELS.grounding };
    }
    throw err;
  }
}

// 1. GBP Agent: weekly Google Business Profile posts (offer/update/event) OR polite review replies
export async function runGbpAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language, options } = input;
  const isHi = language === 'hi';
  const mode = options?.gbpMode === 'review_reply' ? 'review_reply' : 'post';
  const postType = options?.gbpPostType || 'update';
  const ai = getGeminiClient();

  if (mode === 'review_reply') {
    const reviewText = String(options?.reviewText || '').trim();
    const reviewerName = String(options?.reviewerName || '').trim();
    const prompt = `${formatBrandContext(business)}

Write a warm, polite, policy-compliant reply to this customer Google review in ${getLangInstruction(language)}.
Reviewer name: ${reviewerName || 'Customer'}
Review text: "${reviewText || 'Good service and helpful staff, slightly busy in the evening.'}"

STRICT GOOGLE REVIEW POLICY RULES:
- Never offer discounts, freebies, gifts, or incentives in exchange for reviews or updated ratings.
- Never ask only happy customers to leave reviews.
- Thank the customer respectfully; if there is feedback/concern, invite them calmly to message or call to resolve it privately.
- Keep it concise (45–90 words) and authentic to the business tone.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODELS.shortDraft,
      contents: prompt,
      config: {
        systemInstruction:
          'You are the GBP Agent for MapSaarthi. Draft polite Google review replies that strictly follow Google review policies (no incentives, no review gating). Only draft; never publish.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            reason: { type: Type.STRING },
            content: { type: Type.STRING },
          },
          required: ['title', 'reason', 'content'],
        },
      },
    });

    const parsed = parseGeminiJson<Record<string, unknown>>(response.text, {});
    return {
      agentId: 'gbp',
      agentName: isHi ? 'GBP एजेंट (खोज)' : 'GBP Agent',
      agentRole: isHi ? 'गूगल प्रोफ़ाइल और रिव्यू सहायक' : 'Google Profile & Reviews',
      spokeKey: 'reviews',
      wheelKey: 'chosen',
      expectedLift: 4,
      actionChannel: 'gbp',
      title: String(parsed.title || (isHi ? 'गूगल रिव्यू का विनम्र जवाब' : 'Polite Google review reply')).slice(0, 150),
      reason: String(
        parsed.reason ||
          (isHi
            ? 'रिव्यू का समय पर और आत्मीय जवाब देने से नए ग्राहकों का भरोसा तुरंत बढ़ता है।'
            : 'Replying warmly to reviews shows nearby customers you care and lifts your Reviews spoke.')
      ).slice(0, 380),
      content: String(parsed.content || '').slice(0, 4200),
      complianceNote: isHi
        ? 'गूगल रिव्यू नीति के अनुरूप: कोई लालच/ऑफर नहीं और केवल खुश ग्राहकों से रिव्यू माँगने की बात नहीं।'
        : 'Follows Google review policy: no incentives offered and no asking only happy customers.',
      modelUsed: GEMINI_MODELS.shortDraft,
    };
  }

  const prompt = `${formatBrandContext(business)}

Write ONE ready-to-approve weekly Google Business Profile "${postType}" post in ${getLangInstruction(language)}.
Post type: ${postType} (${postType === 'offer' ? 'a fair, clear seasonal/service offer' : postType === 'event' ? 'a local community event, camp, workshop, or special day' : 'a helpful weekly update on timings, services, or availability'}).
Owner note: ${options?.topicNote || 'Highlight what makes this business trustworthy for nearby families.'}

STRICT GOOGLE POLICY RULES:
- Never promise discounts/gifts in exchange for leaving a Google review.
- Keep it practical, warm, and 60–110 words with a clear local call to action (call, walk in, or WhatsApp).`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODELS.shortDraft,
    contents: prompt,
    config: {
      systemInstruction:
        'You are the GBP Agent for MapSaarthi. Write weekly Google Business Profile posts (offer, update, or event) for small Indian businesses. Follow Google policies strictly. Only draft.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          content: { type: Type.STRING },
        },
        required: ['title', 'reason', 'content'],
      },
    },
  });

  const parsed = parseGeminiJson<Record<string, unknown>>(response.text, {});
  return {
    agentId: 'gbp',
    agentName: isHi ? 'GBP एजेंट (खोज)' : 'GBP Agent',
    agentRole: isHi ? 'गूगल प्रोफ़ाइल सहायक' : 'Google Business Profile',
    spokeKey: 'gbp',
    wheelKey: 'found',
    expectedLift: 5,
    actionChannel: 'gbp',
    title: String(parsed.title || (isHi ? 'साप्ताहिक गूगल बिज़नेस पोस्ट' : `Weekly Google ${postType} post`)).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'हर सप्ताह ताज़ा गूगल पोस्ट डालने से मैप्स पर आपकी रैंकिंग और कॉल दोनों बढ़ते हैं।'
          : 'Weekly Google Business updates signal an active local business and bring more Maps calls.')
    ).slice(0, 380),
    content: String(parsed.content || '').slice(0, 4200),
    complianceNote: isHi
      ? 'गूगल नीति के अनुरूप: बिना रिव्यू-प्रलोभन के साफ़ लोकल अपडेट।'
      : 'Google Business Profile compliant: transparent local info, zero review incentives.',
    modelUsed: GEMINI_MODELS.shortDraft,
  };
}

// 2. SEO-AEO-GEO Agent: 5 FAQs in the language customers search in + valid FAQPage JSON-LD schema
export async function runSeoAeoGeoAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language, options } = input;
  const isHi = language === 'hi';
  const searchLang =
    options?.searchLanguageHint ||
    (isHi
      ? 'natural everyday Hindi / Hinglish phrasing that local customers type or speak into Google and AI assistants'
      : 'natural Indian English phrasing that local customers type or ask Google Search, ChatGPT, and Gemini');

  const prompt = `${formatBrandContext(business)}

Generate EXACTLY 5 high-intent local customer FAQs in ${searchLang}.
Rules:
1. Write questions exactly as nearby customers in ${business.locality || ''}, ${business.city || 'India'} actually search or ask aloud (covering timings/location, core services, pricing transparency, booking/WhatsApp, and what makes ${business.name} special).
2. Keep each answer short and direct (1–2 clear sentences, under 45 words) so Google Search and AI assistants can quote it cleanly.
3. Never invent fake star ratings, fake awards, or unverified medical/legal claims.`;

  const { text, modelUsed } = await generateJsonWithProFallback(
    prompt,
    'You are the SEO-AEO-GEO Agent for MapSaarthi. Write 5 crisp local customer FAQs with direct answers for Indian small businesses. Only draft.',
    {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        reason: { type: Type.STRING },
        faqs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              answer: { type: Type.STRING },
            },
            required: ['question', 'answer'],
          },
        },
      },
      required: ['title', 'reason', 'faqs'],
    }
  );

  const parsed = parseGeminiJson<Record<string, unknown>>(text, {});
  const rawFaqs = Array.isArray(parsed.faqs) ? parsed.faqs.slice(0, 5) : [];
  const faqs = rawFaqs.map((f: Record<string, unknown>) => ({
    question: String(f.question || '').trim(),
    answer: String(f.answer || '').trim(),
  })).filter((f: { question: string; answer: string }) => f.question && f.answer);

  const formattedContent = faqs
    .map((f: { question: string; answer: string }, idx: number) =>
      isHi
        ? `${idx + 1}. प्र: ${f.question}\n   उ: ${f.answer}`
        : `${idx + 1}. Q: ${f.question}\n   A: ${f.answer}`
    )
    .join('\n\n');

  const faqSchemaObject = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f: { question: string; answer: string }) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };

  const faqJsonLd = `<script type="application/ld+json">\n${JSON.stringify(faqSchemaObject, null, 2)}\n</script>`;

  return {
    agentId: 'seo_aeo_geo',
    agentName: isHi ? 'SEO-AEO-GEO एजेंट (ज्ञानी)' : 'SEO-AEO-GEO Agent',
    agentRole: isHi ? 'सर्च और एआई उत्तर सहायक' : 'Search & AI Answers',
    spokeKey: 'aeo',
    wheelKey: 'found',
    expectedLift: 7,
    actionChannel: 'website',
    title: String(
      parsed.title || (isHi ? '5 लोकल ग्राहक FAQ और वेबसाइट स्कीमा' : '5 Local Search FAQs + FAQ JSON-LD Schema')
    ).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'सीधे 5 सवाल-जवाब और FAQ स्कीमा जोड़ने से गूगल सर्च और एआई उत्तरों में आपका नाम जल्दी आता है।'
          : 'Adding 5 direct local Q&As with FAQPage schema helps Google Search and AI tools recommend your business.')
    ).slice(0, 380),
    content: formattedContent.slice(0, 4400),
    faqJsonLd: faqJsonLd.slice(0, 7900),
    modelUsed,
  };
}

// 3. WhatsApp Agent: greeting message, 5 quick replies, and festival broadcast
export async function runWhatsappAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language, options } = input;
  const isHi = language === 'hi';
  const ai = getGeminiClient();
  const festival = options?.festivalName?.trim() || (isHi ? 'आगामी त्योहार / सप्ताहांत' : 'upcoming local festival / weekend');

  const prompt = `${formatBrandContext(business)}

Create a practical WhatsApp Front Desk kit in ${getLangInstruction(language)} with THREE clearly structured parts:
1. Greeting message (for new enquiries — warm welcome, locality, and asking how to help)
2. Quick replies for the 5 most common customer questions (e.g., timings, location/directions, pricing/fees, booking/availability, what makes them special)
3. Festival broadcast message for "${festival}" (warm, non-spammy, polite opt-out feel, no aggressive sales push)

Keep every message short, human, and ready to paste into WhatsApp Business.`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODELS.shortDraft,
    contents: prompt,
    config: {
      systemInstruction:
        'You are the WhatsApp Agent for MapSaarthi. Write warm, crisp WhatsApp Business messages for Indian local owners. Never spammy. Only draft.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          greeting: { type: Type.STRING },
          quickReplies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                reply: { type: Type.STRING },
              },
              required: ['topic', 'reply'],
            },
          },
          festivalBroadcast: { type: Type.STRING },
        },
        required: ['title', 'reason', 'greeting', 'quickReplies', 'festivalBroadcast'],
      },
    },
  });

  const parsed = parseGeminiJson<Record<string, unknown>>(response.text, {});
  const quickReplies = Array.isArray(parsed.quickReplies) ? parsed.quickReplies.slice(0, 5) : [];

  const qrBlock = quickReplies
    .map((q: Record<string, unknown>, i: number) => `${i + 1}. [${String(q.topic || 'Question')}]\n${String(q.reply || '')}`)
    .join('\n\n');

  const content = isHi
    ? `【1. स्वागत संदेश (Greeting)】\n${String(parsed.greeting || '')}\n\n【2. 5 आम सवालों के तुरंत जवाब (Quick Replies)】\n${qrBlock}\n\n【3. त्योहार संदेश (${festival})】\n${String(parsed.festivalBroadcast || '')}`
    : `1. GREETING MESSAGE\n${String(parsed.greeting || '')}\n\n2. 5 QUICK REPLIES\n${qrBlock}\n\n3. FESTIVAL BROADCAST (${festival})\n${String(parsed.festivalBroadcast || '')}`;

  return {
    agentId: 'whatsapp',
    agentName: isHi ? 'व्हाट्सएप एजेंट (सेतु)' : 'WhatsApp Agent',
    agentRole: isHi ? 'व्हाट्सएप फ्रंट डेस्क सहायक' : 'WhatsApp Front Desk',
    spokeKey: 'whatsapp',
    wheelKey: 'contacted',
    expectedLift: 5,
    actionChannel: 'whatsapp',
    title: String(
      parsed.title || (isHi ? 'व्हाट्सएप स्वागत, 5 त्वरित जवाब और त्योहार संदेश' : 'WhatsApp greeting, 5 quick replies & festival broadcast')
    ).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'तुरंत और विनम्र व्हाट्सएप जवाब से पूछताछ सीधे बुकिंग या विज़िट में बदलती है।'
          : 'Ready-to-paste greeting and quick replies cut response time and turn chats into visits.')
    ).slice(0, 380),
    content: content.slice(0, 4400),
    modelUsed: GEMINI_MODELS.shortDraft,
  };
}

// 4. Website Agent: One-page site preview (hero, services, reviews, FAQ, map, WhatsApp button)
export async function runWebsiteAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language } = input;
  const isHi = language === 'hi';

  const prompt = `${formatBrandContext(business)}

Design a clean, warm, trustworthy ONE-PAGE local business website in ${getLangInstruction(language)} for ${business.name} in ${business.locality || ''}, ${business.city || 'India'}.
Include:
- heroHeadline (clear, locality-grounded, max 100 chars)
- heroSubheadline (warm explanation of what makes them special, max 200 chars)
- ctaLabel (e.g., "Book on WhatsApp" / "व्हाट्सएप पर संपर्क करें")
- services: 4 core services with plain descriptions and optional transparent starting-fee or duration note (if unknown, write "Ask on WhatsApp" rather than inventing exact prices)
- reviewHighlights: 2 honest highlight notes (IMPORTANT: never fabricate fake Google star counts or fake person names — label author as "Sample customer highlight — replace with your real Google review" / "उदाहरण — अपना असली ग्राहक रिव्यू यहाँ जोड़ें")
- faqs: 4 short direct customer Q&As
- hoursNote: clear general timing line (editable by owner)
- addressNote: locality + city landmark line
- whatsappMessage: prefilled polite WhatsApp enquiry message`;

  const { text, modelUsed } = await generateJsonWithProFallback(
    prompt,
    'You are the Website Agent for MapSaarthi. Create clean, mobile-first one-page websites for Indian small businesses with no website yet. Never invent fake reviews or prices. Only draft.',
    {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        reason: { type: Type.STRING },
        summaryNote: { type: Type.STRING },
        heroHeadline: { type: Type.STRING },
        heroSubheadline: { type: Type.STRING },
        ctaLabel: { type: Type.STRING },
        services: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              priceNote: { type: Type.STRING },
            },
            required: ['name', 'description'],
          },
        },
        reviewHighlights: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              author: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
            required: ['author', 'quote'],
          },
        },
        faqs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              answer: { type: Type.STRING },
            },
            required: ['question', 'answer'],
          },
        },
        hoursNote: { type: Type.STRING },
        addressNote: { type: Type.STRING },
        whatsappMessage: { type: Type.STRING },
      },
      required: [
        'title',
        'reason',
        'summaryNote',
        'heroHeadline',
        'heroSubheadline',
        'ctaLabel',
        'services',
        'reviewHighlights',
        'faqs',
        'hoursNote',
        'addressNote',
        'whatsappMessage',
      ],
    }
  );

  const parsed = parseGeminiJson<Record<string, unknown>>(text, {});
  const services = (Array.isArray(parsed.services) ? parsed.services : []).slice(0, 6).map((s: Record<string, unknown>) => ({
    name: String(s.name || 'Service').slice(0, 80),
    description: String(s.description || '').slice(0, 200),
    priceNote: String(s.priceNote || '').slice(0, 60),
  }));
  const reviewHighlights = (Array.isArray(parsed.reviewHighlights) ? parsed.reviewHighlights : [])
    .slice(0, 4)
    .map((r: Record<string, unknown>) => ({
      author: String(r.author || (isHi ? 'असली रिव्यू जोड़ें' : 'Add your real review')).slice(0, 80),
      quote: String(r.quote || '').slice(0, 240),
    }));
  const faqs = (Array.isArray(parsed.faqs) ? parsed.faqs : []).slice(0, 6).map((f: Record<string, unknown>) => ({
    question: String(f.question || '').slice(0, 140),
    answer: String(f.answer || '').slice(0, 260),
  }));

  const websitePreview = {
    businessName: String(business.name || 'Local Business').slice(0, 120),
    category: String(business.category || 'Local Business').slice(0, 60),
    locality: String(business.locality || '').slice(0, 100),
    city: String(business.city || '').slice(0, 80),
    heroHeadline: String(parsed.heroHeadline || business.name).slice(0, 180),
    heroSubheadline: String(parsed.heroSubheadline || business.whatMakesUsSpecial || '').slice(0, 320),
    ctaLabel: String(parsed.ctaLabel || (isHi ? 'व्हाट्सएप पर बात करें' : 'Message on WhatsApp')).slice(0, 60),
    services,
    reviewHighlights,
    faqs,
    hoursNote: String(parsed.hoursNote || (isHi ? 'सोम–शनि, सुबह 10 से रात 8 बजे' : 'Mon–Sat, 10:00 AM – 8:00 PM')).slice(0, 160),
    addressNote: String(parsed.addressNote || `${business.locality}, ${business.city}`).slice(0, 240),
    whatsappNumber: String(business.whatsappNumber || '').slice(0, 24),
    whatsappMessage: String(
      parsed.whatsappMessage ||
        (isHi ? `नमस्ते ${business.name}, मैं जानकारी लेना चाहता/चाहती हूँ।` : `Namaste ${business.name}, I would like to enquire about your services.`)
    ).slice(0, 240),
    mapQuery: `${business.gbpLinkOrName || business.name}, ${business.locality}, ${business.city}`.slice(0, 200),
  };

  const draftContent = `${String(parsed.summaryNote || websitePreview.heroHeadline)}\n\n${
    isHi ? 'शामिल सेक्शन:' : 'Included sections:'
  } Hero · ${services.length} ${isHi ? 'सेवाएँ' : 'Services'} · ${isHi ? 'रिव्यू' : 'Reviews'} · ${faqs.length} FAQs · ${
    isHi ? 'मैप' : 'Map'
  } · ${isHi ? 'व्हाट्सएप बटन' : 'WhatsApp button'}.\n\n${
    isHi
      ? 'मंज़ूर करने पर यह वन-पेज साइट सेव हो जाएगी और आपको तुरंत शेयर करने योग्य प्रीव्यू लिंक मिल जाएगा।'
      : 'Tap Approve to save this one-page site and get a shareable preview link you can put on Google Maps and WhatsApp.'
  }`;

  return {
    agentId: 'website',
    agentName: isHi ? 'वेबसाइट एजेंट (शिल्पी)' : 'Website Agent',
    agentRole: isHi ? 'वन-पेज वेबसाइट सहायक' : 'One-Page Website Builder',
    spokeKey: 'website',
    wheelKey: 'chosen',
    expectedLift: 12,
    actionChannel: 'website',
    title: String(
      parsed.title || (isHi ? `${business.name} के लिए वन-पेज वेबसाइट प्रीव्यू` : `One-page website preview for ${business.name}`)
    ).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'एक साफ़ मोबाइल वन-पेज साइट होने से गूगल और व्हाट्सएप से आने वाले ग्राहकों का भरोसा कई गुना बढ़ता है।'
          : 'A clean mobile one-page site with services, FAQs, Map pin, and WhatsApp button gives instant credibility.')
    ).slice(0, 380),
    content: draftContent.slice(0, 4400),
    websitePreview,
    modelUsed,
  };
}

// 5. Content Agent: Weekly Instagram caption + 1 Nano Banana image with India AI-generated labelling, SynthID/Content Credentials, and original/CC attribution
export async function runContentAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language, options } = input;
  const isHi = language === 'hi';
  const ai = getGeminiClient();

  if (options?.contentMode === 'storefront_3d_tile') {
    const lighting = options.tileLighting === 'evening' ? 'evening' : 'daylight';
    const tile = await generateStorefront3DTile({
      business,
      lighting,
      customHighlights: options.customHighlights || options.topicNote || '',
      language,
    });

    const lightingLabel =
      lighting === 'evening'
        ? isHi
          ? 'शाम की रोशनी (Evening Glamour)'
          : 'Evening Glamour'
        : isHi
        ? 'दिन की रौनक (Daylight Bustle)'
        : 'Daylight Bustle';

    const captionRes = await ai.models.generateContent({
      model: GEMINI_MODELS.shortDraft,
      contents: `${formatBrandContext(business)}
Write a short, warm Google Business Profile & WhatsApp showcase caption (55–90 words) in ${getLangInstruction(language)} to accompany an AI-generated isometric 3D storefront map tile of ${business.name} in ${business.locality || business.city} (${lightingLabel}).
Highlight how easy it is to spot the storefront corner, invite nearby families/customers to visit or message on WhatsApp, and end with the disclosure "${isHi ? 'दृश्य: AI-निर्मित 3D प्रीव्यू (AI-generated 3D preview)' : 'Visual: AI-generated 3D preview'}".`,
      config: {
        systemInstruction:
          'You are the Content Agent for MapSaarthi. Write warm, plain local showcase captions for Indian businesses. Only draft.',
      },
    });

    const draftText =
      (captionRes.text ?? '').trim() ||
      (isHi
        ? `${business.name}, ${business.locality || business.city} में आपका स्वागत है! हमारी लोकेशन पहचानना बेहद आसान है — आज ही पधारें या समय जानने के लिए WhatsApp करें।\n\nदृश्य: AI-निर्मित 3D प्रीव्यू (AI-generated 3D preview)`
        : `Spot ${business.name} right on the corner in ${business.locality || business.city}! Drop in during open hours or message us on WhatsApp for directions and bookings.\n\nVisual: AI-generated 3D preview`);

    return {
      agentId: 'content',
      agentName: isHi ? 'कंटेंट एजेंट (कथा)' : 'Content Agent',
      agentRole: isHi ? '3D स्टोरफ्रंट मैप टाइल व दृश्य सहायक' : '3D Storefront Tile & Visuals',
      spokeKey: 'gbp',
      wheelKey: 'found',
      expectedLift: 7,
      actionChannel: 'gbp',
      title: isHi
        ? `${business.name} — 3D स्टोरफ्रंट मैप टाइल (${lighting === 'evening' ? 'शाम' : 'दिन'})`
        : `3D Storefront Map Tile for ${business.name} (${lighting === 'evening' ? 'Evening' : 'Daylight'})`,
      reason: isHi
        ? 'आकर्षक 3D मैप टाइल और स्पष्ट लोकेशन पोस्ट गूगल मैप्स और व्हाट्सएप स्टेटस पर आपकी दुकान को तुरंत अलग दिखाती है।'
        : 'A crisp isometric 3D storefront tile makes your business stand out visually on Google Business Profile updates and WhatsApp shares.',
      content: draftText.slice(0, 4400),
      imageUrl: tile.imageUrl,
      imageDisclosure: tile.imageDisclosure,
      imageAttribution: tile.imageAttribution,
      modelUsed: tile.modelUsed,
    };
  }

  const captionPrompt = `${formatBrandContext(business)}

Write ONE warm weekly Instagram post caption in ${getLangInstruction(language)} PLUS a clean editorial image generation prompt (in English) for Nano Banana.
Optional owner topic: ${options?.topicNote || 'A helpful local tip or behind-the-scenes look that builds neighbourhood trust.'}

STRICT CONTENT & ATTRIBUTION RULES:
1. Keep the Instagram caption warm, local, 60–110 words, with 4–6 relevant local hashtags (include ${business.locality || business.city || 'India'}).
2. Include the disclosure line "${isHi ? 'तस्वीर: AI-निर्मित (AI-generated)' : 'Visual: AI-generated'}" naturally at the end of the caption in line with India's synthetic-content labelling rules.
3. The imagePrompt must describe an ORIGINAL, warm, tasteful editorial scene for this Indian local business — NO logos, NO copyrighted characters, NO watermarks, NO text overlays inside the image.`;

  const captionRes = await ai.models.generateContent({
    model: GEMINI_MODELS.shortDraft,
    contents: captionPrompt,
    config: {
      systemInstruction:
        'You are the Content Agent for MapSaarthi. Write authentic Instagram captions and original safe editorial visual prompts for Indian local businesses. Only draft.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          caption: { type: Type.STRING },
          imagePrompt: { type: Type.STRING },
        },
        required: ['title', 'reason', 'caption', 'imagePrompt'],
      },
    },
  });

  const parsed = parseGeminiJson<Record<string, unknown>>(captionRes.text, {});
  const visualPrompt = String(
    parsed.imagePrompt ||
      `Warm natural-light editorial photograph representing ${business.category || 'an Indian local business'} in ${business.city || 'India'}, welcoming sandstone and sunlit interior aesthetic, clean authentic composition, no text overlays, no logos.`
  ).slice(0, 500);

  let imageUrl: string | undefined;
  let imageError: string | undefined;

  try {
    // Nano Banana image generation via configured image model (no responseMimeType / responseSchema)
    const imgRes = await ai.models.generateContent({
      model: GEMINI_MODELS.image,
      contents: {
        parts: [{ text: visualPrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
        },
      },
    });

    for (const part of imgRes.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageUrl = saveGeneratedImage(part.inlineData.data, mime);
        break;
      }
    }
    if (!imageUrl) {
      imageError = isHi
        ? 'इमेज मॉडल ने अभी तस्वीर नहीं लौटाई — कैप्शन ड्राफ़्ट तैयार है।'
        : 'The image model did not return an image part — your Instagram caption draft is ready.';
    }
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('403') || raw.includes('429') || raw.includes('PERMISSION_DENIED') || raw.includes('RESOURCE_EXHAUSTED')) {
      imageError = isHi
        ? 'Nano Banana इमेज बनाने के लिए Settings > Secrets में बिलिंग-सक्षम Gemini API कुंजी चाहिए। आपका इंस्टाग्राम कैप्शन ड्राफ़्ट नीचे तैयार है।'
        : 'Nano Banana image generation requires a billing-enabled Gemini API key in Settings > Secrets. Your Instagram caption draft is saved below.';
    } else {
      imageError = isHi
        ? 'तस्वीर बनाते समय अस्थायी समस्या आई, लेकिन आपका कैप्शन ड्राफ़्ट तैयार है।'
        : `Image generation could not complete (${raw.slice(0, 90)}), but your caption draft is ready.`;
    }
  }

  const imageDisclosure = isHi
    ? 'AI-निर्मित (AI-generated) — भारत के सिंथेटिक कंटेंट लेबलिंग नियमों के अनुरूप। गूगल के मॉडल SynthID डिजिटल वॉटरमार्क और Content Credentials (C2PA) एम्बेड करते हैं।'
    : "AI-generated — labelled in line with India's synthetic-content labelling rules. Google's models embed SynthID digital watermarks and Content Credentials (C2PA).";

  const imageAttribution = isHi
    ? `स्रोत और लाइसेंस: ${business.name} के लिए मौलिक AI-निर्मित दृश्य (केवल Original / CC0 / CC BY / CC BY-SA सामग्री — कोई कॉपीराइट एसेट नहीं)।`
    : `Attribution & license: Original AI-generated visual created for ${business.name} (original / CC0 / CC BY / CC BY-SA material only — zero copyrighted third-party assets).`;

  return {
    agentId: 'content',
    agentName: isHi ? 'कंटेंट एजेंट (कथा)' : 'Content Agent',
    agentRole: isHi ? 'इंस्टाग्राम और Nano Banana दृश्य सहायक' : 'Instagram & Nano Banana Visuals',
    spokeKey: 'content',
    wheelKey: 'chosen',
    expectedLift: 6,
    actionChannel: 'instagram',
    title: String(parsed.title || (isHi ? 'साप्ताहिक इंस्टाग्राम पोस्ट और AI तस्वीर' : 'Weekly Instagram caption & AI visual')).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'हर सप्ताह एक उपयोगी लोकल पोस्ट और साफ़ लेबल वाली तस्वीर से सोशल और कंटेंट दोनों तीलियाँ मज़बूत होती हैं।'
          : 'One authentic local post and labelled visual each week lifts both Content and Social trust.')
    ).slice(0, 380),
    content: String(parsed.caption || '').slice(0, 4400),
    imageUrl,
    imageDisclosure,
    imageAttribution,
    imageError,
    modelUsed: `${GEMINI_MODELS.shortDraft} + ${GEMINI_MODELS.image}`,
  };
}

// 6. Insights Agent: Weekly summary of what changed and what to do next
export async function runInsightsAgent(input: AgentRunInput): Promise<AgentDraftResult> {
  const { business, language, scoreContext } = input;
  const isHi = language === 'hi';
  const latest = scoreContext?.latest;
  const previous = scoreContext?.previous;

  let lowestSpoke: SpokeKey = 'gbp';
  if (latest?.spokes) {
    const entries = Object.entries(latest.spokes) as Array<[SpokeKey, number]>;
    entries.sort((a, b) => a[1] - b[1]);
    lowestSpoke = entries[0]?.[0] || 'gbp';
  }

  const wheelForSpoke: Record<SpokeKey, WheelKey> = {
    gbp: 'found',
    seo: 'found',
    aeo: 'found',
    reviews: 'chosen',
    website: 'chosen',
    content: 'chosen',
    whatsapp: 'contacted',
    social: 'contacted',
  };

  const scoreLines = latest
    ? `Latest Ratha Score: ${latest.rathaScore}/100 (Found ${latest.foundScore}, Chosen ${latest.chosenScore}, Contacted ${latest.contactedScore}). Spokes: ${JSON.stringify(latest.spokes)}.`
    : 'No score snapshot yet.';
  const prevLines = previous
    ? `Previous Ratha Score (${previous.periodLabel || 'last check'}): ${previous.rathaScore}/100. Spokes: ${JSON.stringify(previous.spokes)}.`
    : 'No earlier snapshot for comparison yet (this is the baseline week).';

  const prompt = `${formatBrandContext(business)}

WEEKLY PERFORMANCE SNAPSHOT:
- ${scoreLines}
- ${prevLines}
- Tasks approved by owner so far: ${scoreContext?.approvedCount ?? 0}
- Pending drafts waiting: ${scoreContext?.draftCount ?? 0}
- Lowest spoke right now: ${lowestSpoke}

Write a calm, encouraging weekly summary in ${getLangInstruction(language)} structured in two short sections:
1. "What changed this week" (2–3 concrete bullet lines based strictly on the numbers above — never invent stats!)
2. "What to do next week" (3 simple, plain-language steps taking under ${business.weeklyMarketingTime || '1–2 hours'} total).`;

  const { text, modelUsed } = await generateJsonWithProFallback(
    prompt,
    'You are the Insights Agent for MapSaarthi. Write clear weekly progress briefings for Indian small business owners without jargon or fabricated numbers. Only draft.',
    {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        reason: { type: Type.STRING },
        content: { type: Type.STRING },
      },
      required: ['title', 'reason', 'content'],
    }
  );

  const parsed = parseGeminiJson<Record<string, unknown>>(text, {});
  return {
    agentId: 'insights',
    agentName: isHi ? 'इनसाइट्स एजेंट (सारथी)' : 'Insights Agent',
    agentRole: isHi ? 'साप्ताहिक प्रगति और अगला कदम' : 'Weekly Summary & Next Moves',
    spokeKey: lowestSpoke,
    wheelKey: wheelForSpoke[lowestSpoke],
    expectedLift: 3,
    actionChannel: 'general',
    title: String(parsed.title || (isHi ? 'इस सप्ताह का सार और अगले 3 कदम' : 'Weekly summary: what changed & what to do next')).slice(0, 150),
    reason: String(
      parsed.reason ||
        (isHi
          ? 'स्पष्ट साप्ताहिक समीक्षा से आप हर हफ़्ते सही 1–2 कामों पर ध्यान लगा पाते हैं।'
          : 'A crisp 1-minute weekly review keeps your focus on the highest-return local actions.')
    ).slice(0, 380),
    content: String(parsed.content || '').slice(0, 4400),
    modelUsed,
  };
}

export async function runAgentTeamMember(input: AgentRunInput): Promise<AgentDraftResult> {
  switch (input.agentId) {
    case 'gbp':
      return runGbpAgent(input);
    case 'seo_aeo_geo':
      return runSeoAeoGeoAgent(input);
    case 'whatsapp':
      return runWhatsappAgent(input);
    case 'website':
      return runWebsiteAgent(input);
    case 'content':
      return runContentAgent(input);
    case 'insights':
      return runInsightsAgent(input);
    default:
      throw new Error(`Unknown agentId: ${String(input.agentId)}`);
  }
}
