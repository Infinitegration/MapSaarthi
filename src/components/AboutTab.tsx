import {
  ArrowLeft,
  Bot,
  Compass,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Language } from '../types/ratha';

interface AboutTabProps {
  language: Language;
  onBack?: () => void;
  backLabel?: string;
  onOpenGovernance?: () => void;
}

export function AboutTab({ language, onBack, backLabel, onOpenGovernance }: AboutTabProps) {
  const isHi = language === 'hi';

  const agentsSummary = [
    {
      name: isHi ? 'GBP एजेंट' : 'GBP Agent',
      detail: isHi
        ? 'साप्ताहिक गूगल पोस्ट और रिव्यू के विनम्र जवाब लिखता है (गूगल रिव्यू नीति के अनुसार)।'
        : 'Drafts weekly Google Business Profile posts and polite review replies following Google review policy.',
    },
    {
      name: isHi ? 'SEO-AEO-GEO एजेंट' : 'SEO-AEO-GEO Agent',
      detail: isHi
        ? 'ग्राहकों की बोलचाल की भाषा में 5 सीधे FAQ और वेबसाइट के लिए FAQ JSON-LD स्कीमा तैयार करता है।'
        : 'Writes 5 direct local FAQs in customer search language plus ready-to-paste FAQPage JSON-LD schema.',
    },
    {
      name: isHi ? 'व्हाट्सएप एजेंट' : 'WhatsApp Agent',
      detail: isHi
        ? 'स्वागत संदेश, 5 रोज़मर्रा के क्विक रिप्लाई और त्योहार शुभकामना संदेश तैयार करता है।'
        : 'Drafts a warm greeting message, 5 everyday quick replies, and seasonal festival broadcasts.',
    },
    {
      name: isHi ? 'वेबसाइट एजेंट' : 'Website Agent',
      detail: isHi
        ? 'जिनकी वेबसाइट नहीं है उनके लिए वन-पेज मोबाइल साइट प्रीव्यू और शेयर करने योग्य लिंक बनाता है।'
        : 'Builds a mobile-ready one-page site preview with a shareable link once approved.',
    },
    {
      name: isHi ? 'कंटेंट एजेंट' : 'Content Agent',
      detail: isHi
        ? 'इंस्टाग्राम कैप्शन, 3D स्टोरफ्रंट मैप टाइल और साप्ताहिक विज़ुअल बनाता है (स्पष्ट "AI-निर्मित" लेबल सहित)।'
        : 'Drafts Instagram captions, 3D storefront map tiles, and weekly visuals labelled AI-generated with attribution.',
    },
    {
      name: isHi ? 'इनसाइट्स एजेंट' : 'Insights Agent',
      detail: isHi
        ? 'पिछले सप्ताह रथ स्कोर में क्या बदला और अगले 3 कदम क्या हैं — इसका 1-मिनट सारांश लिखता है।'
        : 'Summarises what changed in your Ratha Score this week and the top 3 next actions.',
    },
  ];

  return (
    <div className="space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel || (isHi ? 'वापस जाएँ' : 'Go back')}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#A84906]" aria-hidden="true" />
          <span>{backLabel || (isHi ? 'वापस जाएँ' : 'Back')}</span>
        </button>
      )}

      {/* Header */}
      <header className="space-y-2">
        <p className="text-xs font-semibold text-[#A84906] inline-flex items-center gap-1.5">
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isHi
              ? 'MapSaarthi · भारत का डिजिटल ग्रोथ गाइड'
              : 'About MapSaarthi · Digital Growth Guide for Bharat'}
          </span>
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
          {isHi
            ? 'भारत के छोटे लोकल बिज़नेस के लिए सरल AI मार्केटिंग सारथी'
            : 'Plain-language AI marketing guidance for Indian local businesses'}
        </h1>
        <p className="text-sm sm:text-base text-[#384466] leading-relaxed max-w-3xl">
          {isHi
            ? 'MapSaarthi ₹10 करोड़ से कम टर्नओवर वाले क्लिनिक, कैफ़े, सैलून, कोचिंग, होटल और दुकानों के मालिकों के लिए बना है जो अपना काम फ़ोन से चलाते हैं — बिना किसी कठिन मार्केटिंग शब्दजाल के।'
            : 'MapSaarthi is built for owners of clinics, cafés, salons, hotels, coaching centres, and neighbourhood shops under ₹10 crore who run their business from a phone — with clear steps and zero marketing jargon.'}
        </p>
      </header>

      {/* 1. The Problem */}
      <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-[#A63824] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#1C2541]">
            {isHi ? '1. समस्या क्या है' : '1. The problem'}
          </h2>
        </div>
        <p className="text-sm sm:text-base text-[#384466] leading-relaxed">
          {isHi
            ? 'करोड़ों छोटे भारतीय बिज़नेस बेहतरीन सेवा देते हैं, लेकिन जब आस-पास के लोग गूगल मैप्स, गूगल सर्च या AI असिस्टेंट पर खोजते हैं, तो उनकी जानकारी अधूरी रहती है। मालिकों के पास महँगी एजेंसी रखने का बजट या रोज़ घंटों मार्केटिंग सीखने का समय नहीं होता।'
            : 'Millions of Indian local businesses deliver great service, yet stay invisible or incomplete on Google Maps, Search, WhatsApp, and AI answers. Most owners have neither the budget for an agency nor hours each week to decode marketing tools.'}
        </p>
        <p className="text-sm text-[#46506B] leading-relaxed">
          {isHi
            ? 'इसलिए MapSaarthi पूरे डिजिटल विकास को एक “डिजिटल रथ” की तरह दिखाता है — 3 पहिए (मिलें, चुने जाएँ, संपर्क हो) और 8 तीलियाँ, हर तीली का साफ़ 0–100 स्कोर।'
            : 'MapSaarthi turns that chaos into one clear picture — the Digital Ratha: 3 wheels (Found, Chosen, Contacted) and 8 spokes, each scored 0–100 so you always know what to fix next.'}
        </p>
      </section>

      {/* 2. How the Agents Work */}
      <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-[#0D665F] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#1C2541]">
            {isHi ? '2. 6 AI एजेंट कैसे काम करते हैं' : '2. How the agents work'}
          </h2>
        </div>
        <p className="text-sm text-[#384466] leading-relaxed">
          {isHi
            ? 'आपकी 16-सवालों की ऑनबोर्डिंग और रथ चेक के बाद, हर एजेंट आपके बिज़नेस की सच्ची जानकारी और ब्रांड टोन के आधार पर तैयार ड्राफ़्ट आपकी कार्य कतार (Tasks) में रखता है:'
            : 'Using your onboarding answers and Ratha Check scores as context, six specialised server-side agents prepare ready-to-review drafts in your Tasks queue:'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {agentsSummary.map((agent) => (
            <div
              key={agent.name}
              className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-4 space-y-1"
            >
              <h3 className="text-sm font-semibold text-[#1C2541]">{agent.name}</h3>
              <p className="text-xs sm:text-sm text-[#46506B] leading-relaxed">{agent.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. The Human-Approval Rule (Golden Rule) */}
      <section className="bg-[#FFF7ED] border border-[#A84906]/30 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#A84906] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#1C2541]">
            {isHi ? '3. मानवीय मंज़ूरी का स्वर्ण नियम' : '3. The human-approval rule'}
          </h2>
        </div>
        <p className="text-sm sm:text-base text-[#1C2541] font-medium leading-relaxed">
          {isHi
            ? 'AI एजेंट केवल ड्राफ़्ट लिखते हैं। मालिक की “मंज़ूर करें (Approve)” टैप के बिना कभी कुछ भी पोस्ट, पब्लिश या भेजा नहीं जाता।'
            : 'AI agents only DRAFT. Nothing is ever posted, published, or sent to customers without an explicit Approve tap from the business owner.'}
        </p>
        <ul className="space-y-2 text-xs sm:text-sm text-[#384466] leading-relaxed list-disc pl-5">
          <li>
            {isHi
              ? 'हर ड्राफ़्ट पर साफ़ लिखा होता है कि किस एजेंट ने इसे लिखा और यह आपकी किस तीली को कितना बढ़ाएगा।'
              : 'Every draft shows which agent wrote it, why it matters, and which spoke it raises.'}
          </li>
          <li>
            {isHi
              ? 'आप हर ड्राफ़्ट को वहीं संपादित (Edit), मंज़ूर (Approve) या अस्वीकार (Reject) कर सकते हैं, और मंज़ूरी के बाद कॉपी करके सीधे गूगल या व्हाट्सएप में खोल सकते हैं।'
              : 'You can edit any word inline, approve, or reject — and after approval, copy or open it directly in Google Business Profile or WhatsApp.'}
          </li>
          <li>
            {isHi
              ? 'जिम्मेदार नियम: गूगल रिव्यू नीति का पूरा पालन (रिव्यू के बदले कोई लालच नहीं) और भारत के सिंथेटिक कंटेंट नियमों के अनुसार हर AI तस्वीर पर "AI-generated" लेबल व SynthID जानकारी।'
              : 'Built-in guardrails: strict Google review policy compliance (no incentives or selective gating) and clear "AI-generated" labelling with SynthID & Content Credentials on every generated image.'}
          </li>
        </ul>
        {onOpenGovernance && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenGovernance}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isHi
                  ? 'यूनिवर्सल गवर्नेंस कोर इंजन खोलें (DPDP · 3D · SHA-256 लेजर)'
                  : 'Open Universal Governance Core Engine (DPDP · 3D · SHA-256 Ledger)'}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
