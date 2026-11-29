import { useState } from 'react';
import {
  BarChart3,
  Box,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  ActionChannel,
  AgentId,
  BusinessProfile,
  Language,
  RathaScoreSnapshot,
  SpokeKey,
  WebsitePreviewData,
  WheelKey,
} from '../types/ratha';
import { AiErrorBanner } from './AiErrorBanner';

export interface CreatedAgentDraftPayload {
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
  language: Language;
  faqJsonLd?: string;
  websitePreview?: WebsitePreviewData;
  imageUrl?: string;
  imageDisclosure?: string;
  imageAttribution?: string;
  complianceNote?: string;
}

interface AgentTeamPanelProps {
  language: Language;
  business: BusinessProfile;
  scores: RathaScoreSnapshot[];
  approvedCount: number;
  draftCount: number;
  initialSelectedAgent?: AgentId;
  initialGbpMode?: 'post' | 'review_reply';
  initialFestivalName?: string;
  onDraftCreated: (draft: CreatedAgentDraftPayload) => Promise<void>;
}

const AGENT_LIST: Array<{
  id: Exclude<AgentId, 'quick_draft'>;
  icon: typeof MapPin;
  color: string;
  nameEn: string;
  nameHi: string;
  descEn: string;
  descHi: string;
  liftEn: string;
  liftHi: string;
}> = [
  {
    id: 'gbp',
    icon: MapPin,
    color: '#0F766E',
    nameEn: 'GBP Agent',
    nameHi: 'GBP एजेंट',
    descEn: 'Weekly Google posts (offer / update / event) & polite review replies',
    descHi: 'साप्ताहिक गूगल पोस्ट (ऑफर / अपडेट / इवेंट) और रिव्यू के विनम्र जवाब',
    liftEn: '+4 to +5 pts',
    liftHi: '+4 से +5 अंक',
  },
  {
    id: 'seo_aeo_geo',
    icon: Search,
    color: '#0F766E',
    nameEn: 'SEO-AEO-GEO Agent',
    nameHi: 'SEO-AEO-GEO एजेंट',
    descEn: '5 FAQs in customer search language + ready-to-paste FAQ JSON-LD schema',
    descHi: 'ग्राहकों की भाषा में 5 सीधे FAQ + वेबसाइट के लिए FAQ JSON-LD स्कीमा',
    liftEn: '~+7 pts',
    liftHi: '~+7 अंक',
  },
  {
    id: 'whatsapp',
    icon: MessageCircle,
    color: '#3730A3',
    nameEn: 'WhatsApp Agent',
    nameHi: 'व्हाट्सएप एजेंट',
    descEn: 'Greeting message, 5 common quick replies & festival broadcast',
    descHi: 'स्वागत संदेश, 5 आम सवालों के तुरंत जवाब और त्योहार संदेश',
    liftEn: '~+5 pts',
    liftHi: '~+5 अंक',
  },
  {
    id: 'website',
    icon: Globe,
    color: '#B8432E',
    nameEn: 'Website Agent',
    nameHi: 'वेबसाइट एजेंट',
    descEn: 'One-page site preview (hero, services, reviews, FAQ, map, WhatsApp)',
    descHi: 'वन-पेज साइट प्रीव्यू (हीरो, सेवाएँ, रिव्यू, FAQ, मैप, व्हाट्सएप बटन)',
    liftEn: '~+12 pts',
    liftHi: '~+12 अंक',
  },
  {
    id: 'content',
    icon: ImageIcon,
    color: '#B8432E',
    nameEn: 'Content Agent',
    nameHi: 'कंटेंट एजेंट',
    descEn: 'Instagram captions, weekly Nano Banana visuals & 3D Storefront Map Tiles',
    descHi: 'इंस्टाग्राम कैप्शन, Nano Banana AI तस्वीर व 3D दुकान मैप टाइल',
    liftEn: '+6 to +7 pts',
    liftHi: '+6 से +7 अंक',
  },
  {
    id: 'insights',
    icon: BarChart3,
    color: '#C2590A',
    nameEn: 'Insights Agent',
    nameHi: 'इनसाइट्स एजेंट',
    descEn: 'Weekly summary of what changed in your Ratha Score & what to do next',
    descHi: 'इस सप्ताह क्या बदला और अगले सप्ताह क्या करें — 1-मिनट का सारांश',
    liftEn: '~+3 pts',
    liftHi: '~+3 अंक',
  },
];

export function AgentTeamPanel({
  language,
  business,
  scores,
  approvedCount,
  draftCount,
  initialSelectedAgent,
  initialGbpMode,
  initialFestivalName,
  onDraftCreated,
}: AgentTeamPanelProps) {
  const isHi = language === 'hi';
  const [selectedAgent, setSelectedAgent] = useState<Exclude<AgentId, 'quick_draft'>>(
    initialSelectedAgent && initialSelectedAgent !== 'quick_draft' ? initialSelectedAgent : 'gbp'
  );

  // Agent-specific inputs
  const [gbpMode, setGbpMode] = useState<'post' | 'review_reply'>(initialGbpMode || 'post');
  const [gbpPostType, setGbpPostType] = useState<'offer' | 'update' | 'event'>('update');
  const [reviewText, setReviewText] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [festivalName, setFestivalName] = useState(initialFestivalName || '');
  const [topicNote, setTopicNote] = useState('');
  const [contentMode, setContentMode] = useState<'instagram_post' | 'storefront_3d_tile'>('instagram_post');
  const [tileLighting, setTileLighting] = useState<'daylight' | 'evening'>('daylight');
  const [customHighlights, setCustomHighlights] = useState('');

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeMeta = AGENT_LIST.find((a) => a.id === selectedAgent) || AGENT_LIST[0];

  async function runSelectedAgent() {
    if (selectedAgent === 'gbp' && gbpMode === 'review_reply' && !reviewText.trim()) {
      setError(
        isHi
          ? 'जवाब लिखवाने के लिए कृपया ग्राहक का रिव्यू नीचे पेस्ट करें।'
          : 'Please paste the customer review text so the GBP Agent can draft a polite reply.'
      );
      return;
    }

    setRunning(true);
    setError(null);
    setNotice(null);

    try {
      const latest = scores.find((s) => s.isLatest) || scores[0] || null;
      const previous = scores.length > 1 ? scores.find((s) => s.id !== latest?.id) || null : null;

      const response = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: selectedAgent,
          language,
          business: {
            name: business.name,
            category: business.category,
            locality: business.locality,
            city: business.city,
            revenueBand: business.revenueBand,
            segment: business.segment,
            growthGoal12m: business.growthGoal12m || business.mainGoal,
            hasWebsite: business.hasWebsite,
            websiteUrl: business.websiteUrl,
            gbpLinkOrName: business.gbpLinkOrName,
            socialLinks: business.socialLinks,
            bestCustomers: business.bestCustomers || business.idealCustomer,
            topCompetitors: business.topCompetitors,
            whatMakesUsSpecial: business.whatMakesUsSpecial,
            contactChannels: business.contactChannels,
            weeklyMarketingTime: business.weeklyMarketingTime,
            brandToneWords: business.brandToneWords,
            brandVoice: business.brandVoice,
            whatsappNumber: business.whatsappNumber,
          },
          options: {
            gbpMode,
            gbpPostType,
            reviewText: reviewText.trim(),
            reviewerName: reviewerName.trim(),
            festivalName: festivalName.trim(),
            topicNote: topicNote.trim(),
            contentMode,
            tileLighting,
            customHighlights: customHighlights.trim(),
          },
          scoreContext: {
            latest: latest
              ? {
                  rathaScore: latest.rathaScore,
                  foundScore: latest.foundScore,
                  chosenScore: latest.chosenScore,
                  contactedScore: latest.contactedScore,
                  spokes: latest.spokes,
                  periodLabel: latest.periodLabel,
                }
              : null,
            previous: previous
              ? {
                  rathaScore: previous.rathaScore,
                  foundScore: previous.foundScore,
                  chosenScore: previous.chosenScore,
                  contactedScore: previous.contactedScore,
                  spokes: previous.spokes,
                  periodLabel: previous.periodLabel,
                }
              : null,
            approvedCount,
            draftCount,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Agent could not complete the draft right now.');
      }

      await onDraftCreated({
        agentId: data.agentId,
        agentName: data.agentName,
        agentRole: data.agentRole,
        spokeKey: data.spokeKey,
        wheelKey: data.wheelKey,
        expectedLift: typeof data.expectedLift === 'number' ? data.expectedLift : 4,
        actionChannel: data.actionChannel || 'general',
        title: data.title,
        reason: data.reason,
        content: data.content,
        language,
        faqJsonLd: data.faqJsonLd,
        websitePreview: data.websitePreview,
        imageUrl: data.imageUrl,
        imageDisclosure: data.imageDisclosure,
        imageAttribution: data.imageAttribution,
        complianceNote: data.complianceNote,
      });

      setReviewText('');
      setReviewerName('');
      setTopicNote('');
      setCustomHighlights('');
      setNotice(
        data.imageError
          ? data.imageError
          : isHi
          ? `${data.agentName} ने नया ड्राफ़्ट नीचे आपकी मंज़ूरी सूची में जोड़ दिया है।`
          : `${data.agentName} added a fresh draft to your approval queue below.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run agent right now.');
    } finally {
      setRunning(false);
    }
  }

  async function handleRunAgent(e: React.FormEvent) {
    e.preventDefault();
    await runSelectedAgent();
  }

  return (
    <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-[#C2590A]">
          {isHi ? 'आपकी 6-एजेंट टीम · केवल ड्राफ़्ट बनाती है' : 'Your 6-Agent Team · Drafts only, never publishes'}
        </p>
        <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2541]">
          {isHi ? 'किस एजेंट से नया ड्राफ़्ट बनवाना है?' : 'Run an AI agent for your business'}
        </h2>
      </div>

      {/* 6 Agent Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {AGENT_LIST.map((agent) => {
          const Icon = agent.icon;
          const active = selectedAgent === agent.id;
          const recommendWebsite = agent.id === 'website' && business.hasWebsite === false;
          return (
            <button
              key={agent.id}
              type="button"
              aria-pressed={active}
              aria-label={`${isHi ? agent.nameHi : agent.nameEn} (${isHi ? agent.liftHi : agent.liftEn})`}
              onClick={() => {
                setSelectedAgent(agent.id);
                setError(null);
                setNotice(null);
              }}
              className={`text-left p-4 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                active
                  ? 'bg-[#EFE8DA] border-[#A84906]'
                  : 'bg-[#F6F1E7] border-[#E4DAC9] hover:border-[#CFC1AA]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#1C2541]">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: agent.color }} />
                  <span>{isHi ? agent.nameHi : agent.nameEn}</span>
                </span>
                <span className="text-[11px] font-semibold text-[#0F766E] tabular-nums">
                  {isHi ? agent.liftHi : agent.liftEn}
                </span>
              </div>
              <p className="text-xs text-[#434E6B] leading-relaxed">
                {isHi ? agent.descHi : agent.descEn}
              </p>
              {recommendWebsite && (
                <p className="text-[11px] font-semibold text-[#C2590A]">
                  {isHi ? 'सुझाव: अभी आपकी वेबसाइट नहीं है' : 'Recommended: you have no website yet'}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Contextual Agent Options Form */}
      <form
        onSubmit={handleRunAgent}
        className="pt-4 border-t border-[#EFE8DA] space-y-4"
      >
        {/* 1. GBP Agent Inputs */}
        {selectedAgent === 'gbp' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGbpMode('post')}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                  gbpMode === 'post'
                    ? 'bg-[#1C2541] text-white border-[#1C2541]'
                    : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                }`}
              >
                {isHi ? 'साप्ताहिक गूगल पोस्ट' : 'Weekly GBP post'}
              </button>
              <button
                type="button"
                onClick={() => setGbpMode('review_reply')}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                  gbpMode === 'review_reply'
                    ? 'bg-[#1C2541] text-white border-[#1C2541]'
                    : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                }`}
              >
                {isHi ? 'रिव्यू का जवाब लिखवाएँ' : 'Reply to a pasted review'}
              </button>
            </div>

            {gbpMode === 'post' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'पोस्ट का प्रकार' : 'Post type'}
                  </span>
                  <select
                    value={gbpPostType}
                    onChange={(e) => setGbpPostType(e.target.value as 'offer' | 'update' | 'event')}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  >
                    <option value="update">{isHi ? 'अपडेट (Update)' : 'Update'}</option>
                    <option value="offer">{isHi ? 'ऑफर (Offer)' : 'Offer'}</option>
                    <option value="event">{isHi ? 'इवेंट / कैंप (Event)' : 'Event'}</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'कोई खास बात या समय? (वैकल्पिक)' : 'Topic, timing, or offer note (optional)'}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={topicNote}
                    onChange={(e) => setTopicNote(e.target.value)}
                    placeholder={
                      isHi
                        ? 'जैसे: रविवार सुबह नए स्लॉट या सप्ताहांत ऑफर'
                        : 'e.g., Sunday morning slots open or seasonal check-up'
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'ग्राहक का नाम (वैकल्पिक)' : 'Reviewer name (optional)'}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={isHi ? 'जैसे: राकेश शर्मा' : 'e.g., Rakesh Sharma'}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'ग्राहक का गूगल रिव्यू यहाँ पेस्ट करें' : 'Paste the customer review here'}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder={
                      isHi
                        ? 'जैसे: "बहुत अच्छा अनुभव रहा, बस शाम को 15 मिनट इंतज़ार करना पड़ा।"'
                        : 'e.g., "Friendly doctor and clean clinic, though evening wait was about 15 minutes."'
                    }
                    className="w-full p-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
                  />
                </label>
              </div>
            )}

            <p className="text-xs text-[#0F766E] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isHi
                  ? 'गूगल रिव्यू नीति का पालन: न कोई लालच/ऑफर, न केवल खुश ग्राहकों से रिव्यू माँगने की बात।'
                  : 'Follows Google review policy: no incentives for reviews and never asking only happy customers.'}
              </span>
            </p>
          </div>
        )}

        {/* 2. SEO-AEO-GEO Agent */}
        {selectedAgent === 'seo_aeo_geo' && (
          <p className="text-sm text-[#434E6B] leading-relaxed">
            {isHi
              ? 'आपके बिज़नेस के ब्रांड उत्तरों के आधार पर 5 ऐसे सवाल-जवाब तैयार होंगे जिन्हें ग्राहक गूगल और एआई पर पूछते हैं — साथ में वेबसाइट के लिए तैयार FAQ JSON-LD स्कीमा।'
              : 'Writes 5 direct FAQs in the natural language nearby customers actually search in, plus ready-to-paste FAQPage JSON-LD schema for your website.'}
          </p>
        )}

        {/* 3. WhatsApp Agent */}
        {selectedAgent === 'whatsapp' && (
          <label className="block space-y-1.5 max-w-md">
            <span className="text-xs font-semibold text-[#1C2541]">
              {isHi ? 'आगामी त्योहार या अवसर (वैकल्पिक)' : 'Upcoming festival or occasion for broadcast (optional)'}
            </span>
            <input
              type="text"
              maxLength={80}
              value={festivalName}
              onChange={(e) => setFestivalName(e.target.value)}
              placeholder={isHi ? 'जैसे: दिवाली, होली, ईद, नवरात्रि या सप्ताहांत' : 'e.g., Diwali, Holi, Eid, Winter Health Camp'}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
            />
          </label>
        )}

        {/* 4. Website Agent */}
        {selectedAgent === 'website' && (
          <p className="text-sm text-[#434E6B] leading-relaxed">
            {isHi
              ? 'हीरो सेक्शन, सेवाएँ, ग्राहक हाइलाइट्स, FAQ, गूगल मैप और व्हाट्सएप बटन के साथ पूरा वन-पेज साइट प्रीव्यू बनेगा। "मंज़ूर करें" दबाते ही यह सेव होकर शेयर करने योग्य प्रीव्यू लिंक देगा।'
              : 'Builds a complete mobile-first one-page website preview (hero, services, reviews, FAQ, map, and WhatsApp button). Tapping Approve stores it and creates a shareable preview link.'}
          </p>
        )}

        {/* 5. Content Agent */}
        {selectedAgent === 'content' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={contentMode === 'instagram_post'}
                onClick={() => setContentMode('instagram_post')}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                  contentMode === 'instagram_post'
                    ? 'bg-[#1C2541] text-white border-[#1C2541]'
                    : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                }`}
              >
                <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'साप्ताहिक इंस्टाग्राम पोस्ट' : 'Weekly Instagram post'}</span>
              </button>
              <button
                type="button"
                aria-pressed={contentMode === 'storefront_3d_tile'}
                onClick={() => setContentMode('storefront_3d_tile')}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                  contentMode === 'storefront_3d_tile'
                    ? 'bg-[#A84906] text-white border-[#A84906]'
                    : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                }`}
              >
                <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isHi ? '3D दुकान मैप टाइल बनाएँ' : 'Generate 3D Map Tile'}</span>
              </button>
            </div>

            {contentMode === 'instagram_post' ? (
              <label className="block space-y-1.5 max-w-lg">
                <span className="text-xs font-semibold text-[#1C2541]">
                  {isHi ? 'इस सप्ताह के पोस्ट का विषय (वैकल्पिक)' : 'Weekly Instagram post topic (optional)'}
                </span>
                <input
                  type="text"
                  maxLength={180}
                  value={topicNote}
                  onChange={(e) => setTopicNote(e.target.value)}
                  placeholder={
                    isHi
                      ? 'जैसे: सर्दियों में देखभाल का आसान टिप या नई सेवा की झलक'
                      : 'e.g., Quick monsoon care tip or behind-the-scenes local story'
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
                />
              </label>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#1C2541] mr-1">
                    {isHi ? 'रोशनी का समय:' : 'Lighting mood:'}
                  </span>
                  <button
                    type="button"
                    aria-pressed={tileLighting === 'daylight'}
                    onClick={() => setTileLighting('daylight')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                      tileLighting === 'daylight'
                        ? 'bg-[#A84906] text-white border-[#A84906]'
                        : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isHi ? 'दिन की रौनक' : 'Daylight Bustle'}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={tileLighting === 'evening'}
                    onClick={() => setTileLighting('evening')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                      tileLighting === 'evening'
                        ? 'bg-[#1C2541] text-white border-[#1C2541]'
                        : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isHi ? 'शाम की रोशनी' : 'Evening Glamour'}</span>
                  </button>
                </div>

                <label className="block space-y-1.5 max-w-lg">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'दुकान की खास झलक (वैकल्पिक)' : 'Custom storefront highlights (optional)'}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={customHighlights}
                    onChange={(e) => setCustomHighlights(e.target.value)}
                    placeholder={
                      isHi
                        ? 'जैसे: बाहर बैठने की जगह और चमकता साइनबोर्ड जोड़ें'
                        : 'e.g., add outdoor patio seating and glowing signboard'
                    }
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C]"
                  />
                </label>
              </div>
            )}

            <p className="text-xs text-[#434E6B] leading-relaxed">
              {isHi
                ? 'भारत के सिंथेटिक कंटेंट नियमों के अनुसार Nano Banana की हर तस्वीर पर "AI-निर्मित / AI-generated" लेबल, Google SynthID व Content Credentials (C2PA) की जानकारी और मूल/CC स्रोत श्रेय दिखाया जाएगा।'
                : "Every Nano Banana visual is clearly labelled 'AI-generated' per India's synthetic-content labelling rules, notes Google's SynthID & Content Credentials, and uses original / CC0 / CC BY / CC BY-SA safe material with attribution."}
            </p>
          </div>
        )}

        {/* 6. Insights Agent */}
        {selectedAgent === 'insights' && (
          <p className="text-sm text-[#434E6B] leading-relaxed">
            {isHi
              ? 'आपके हाल के रथ स्कोर, पिछले बदलाव और मंज़ूर कार्यों को देखकर 1-मिनट का साप्ताहिक सारांश और अगले 3 कदम तैयार करेगा।'
              : 'Reviews your latest Ratha Score, recent history, and approved tasks to draft a plain weekly summary of what changed and your next 3 moves.'}
          </p>
        )}

        {error && (
          <AiErrorBanner
            language={language}
            whatFailed={
              isHi
                ? `${activeMeta.nameHi} ड्राफ़्ट नहीं बना सका`
                : `${activeMeta.nameEn} could not create the draft`
            }
            detail={error}
            onRetry={runSelectedAgent}
            retrying={running}
          />
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-xl bg-[#E6F4F1] border border-[#0D665F]/25 text-sm text-[#0D665F]"
          >
            {notice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#46506B]">
            {isHi
              ? 'एजेंट केवल ड्राफ़्ट बनाएगा — आपके मंज़ूर किए बिना कुछ भी पब्लिश नहीं होगा।'
              : 'Drafts go into your Tasks queue — nothing is ever published without your Approve tap.'}
          </p>

          <button
            type="submit"
            disabled={running}
            aria-label={
              isHi
                ? `${activeMeta.nameHi} से ड्राफ़्ट बनवाएँ`
                : `Ask ${activeMeta.nameEn} to create a draft`
            }
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  {selectedAgent === 'content' && contentMode === 'storefront_3d_tile'
                    ? isHi
                      ? '3D स्टोरफ्रंट मैप टाइल बन रही है...'
                      : 'Generating 3D Map Tile draft...'
                    : isHi
                    ? 'एजेंट ड्राफ़्ट लिख रहा है...'
                    : `Running ${activeMeta.nameEn}...`}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {selectedAgent === 'content' && contentMode === 'storefront_3d_tile'
                    ? isHi
                      ? '3D मैप टाइल ड्राफ़्ट बनवाएँ'
                      : 'Generate 3D Map Tile draft'
                    : isHi
                    ? `${activeMeta.nameHi} से ड्राफ़्ट बनवाएँ`
                    : `Ask ${activeMeta.nameEn} to draft`}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
