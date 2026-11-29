import {
  AgentTask,
  BusinessProfile,
  CustomerPersona,
  Language,
  RathaScoreSnapshot,
  SpokeKey,
  SpokesMap,
  StorefrontHotspot,
  StorefrontLighting,
  StorefrontTileResult,
  WebsitePreviewData,
  computeWheelAndRathaScores,
} from '../types/ratha';
import { getDemoActiveWeeks } from '../utils/streak';
import landingHeroImage from '../assets/images/landing_bharat_owner_1795169480807.jpg';
import dentalDayTileImg from '../assets/images/storefront_dental_day_1795182939324.jpg';
import dentalEveningTileImg from '../assets/images/storefront_dental_evening_1795182952978.jpg';
import cafeDayTileImg from '../assets/images/storefront_cafe_day_1795182950981.jpg';
import cafeEveningTileImg from '../assets/images/storefront_cafe_evening_1795182945968.jpg';

export const LANDING_HERO_IMAGE = landingHeroImage;

export const DEMO_BUSINESS_EN: BusinessProfile = {
  id: 'demo_muskaan_dental',
  ownerId: 'demo_owner',
  onboardingStatus: 'completed',
  onboardingStep: 16,
  name: 'Muskaan Dental Care',
  category: 'Dental Clinic',
  locality: 'Gomti Nagar',
  city: 'Lucknow',
  revenueBand: '1Cr_10Cr',
  segment: 'S2',
  whatsappNumber: '+91 98390 00112',
  websiteUrl: 'muskaandentallucknow.in',
  brandVoice: 'Warm, gentle, family-friendly, and clear about fees before treatment.',
  whatMakesUsSpecial:
    'Painless root canals, child-friendly rooms, and transparent pricing with evening slots till 8:30 PM.',
  idealCustomer:
    'Gomti Nagar families, working parents, and senior citizens looking for a gentle neighbourhood dentist.',
  mainGoal: 'Steady monthly appointments from nearby Gomti Nagar and Vibhuti Khand residents.',
  activeWeeks: getDemoActiveWeeks(),
  streakCount: 3,
  lastActiveWeek: getDemoActiveWeeks().slice(-1)[0] || '',
};

export const DEMO_BUSINESS_HI: BusinessProfile = {
  ...DEMO_BUSINESS_EN,
  name: 'मुस्कान डेंटल केयर',
  category: 'डेंटल क्लिनिक',
  locality: 'गोमती नगर',
  city: 'लखनऊ',
  brandVoice: 'अपनापन भरा, शांत, परिवार के अनुकूल और इलाज से पहले साफ़ शुल्क बताने वाला।',
  whatMakesUsSpecial:
    'बिना दर्द रूट कैनाल, बच्चों के अनुकूल क्लिनिक और शाम 8:30 बजे तक समय।',
  idealCustomer:
    'गोमती नगर के परिवार, कामकाजी माता-पिता और वरिष्ठ नागरिक जो पास में भरोसेमंद डॉक्टर चाहते हैं।',
  mainGoal: 'गोमती नगर और विभूति खंड के निवासियों से हर महीने नियमित अपॉइंटमेंट।',
};

const sepCalc = computeWheelAndRathaScores({
  gbp: 68,
  seo: 44,
  aeo: 24,
  reviews: 76,
  website: 54,
  content: 38,
  whatsapp: 72,
  social: 56,
});

const octCalc = computeWheelAndRathaScores({
  gbp: 73,
  seo: 48,
  aeo: 31,
  reviews: 80,
  website: 58,
  content: 44,
  whatsapp: 78,
  social: 62,
});

const novCalc = computeWheelAndRathaScores({
  gbp: 78,
  seo: 52,
  aeo: 38,
  reviews: 84,
  website: 61,
  content: 49,
  whatsapp: 82,
  social: 68,
});

export function getDemoAuditPayload(lang: Language) {
  const isHi = lang === 'hi';
  return {
    groundingFound: true,
    groundingNotice: isHi
      ? 'सैंपल ऑडिट: मुस्कान डेंटल केयर (गोमती नगर, लखनऊ) के लिए गूगल मैप्स, वेबसाइट और 3 नज़दीकी क्लिनिकों के आधार पर स्कोर तैयार किया गया है।'
      : 'Sample audit: Scored from Muskaan Dental Care’s public Maps profile, website checks, and 3 Gomti Nagar clinics.',
    spokes: novCalc.spokes,
    spokeDetails: {
      gbp: {
        bestCompetitorScore: 88,
        subChecks: [
          {
            label: isHi ? 'शाम के क्लिनिक समय अपडेट' : 'Evening clinic hours listed',
            passed: true,
            reason: isHi
              ? 'सुबह 10 से रात 8:30 तक समय साफ़ दिखता है।'
              : 'Mon–Sat 10 AM–8:30 PM hours are clearly shown on Maps.',
          },
          {
            label: isHi ? 'असली क्लिनिक फ़ोटो' : 'Recent clinic photos uploaded',
            passed: true,
            reason: isHi
              ? 'रिसेप्शन और डेंटल चेयर की ताज़ा तस्वीरें मौजूद हैं।'
              : 'Clean reception and treatment room photos build first-look trust.',
          },
          {
            label: isHi ? 'सेवाओं की शुरुआती फ़ीस' : 'Starting treatment fees listed',
            passed: false,
            reason: isHi
              ? 'रूट कैनाल और स्केलिंग की शुरुआती फ़ीस जोड़ने से कॉल बढ़ते हैं।'
              : 'Adding fee ranges for scaling and root canal reduces hesitant drop-offs.',
          },
        ],
      },
      seo: {
        bestCompetitorScore: 76,
        subChecks: [
          {
            label: isHi ? 'गोमती नगर लोकेशन कीवर्ड' : 'Gomti Nagar locality in page titles',
            passed: true,
            reason: isHi
              ? 'होमपेज पर गोमती नगर और लखनऊ का साफ़ उल्लेख है।'
              : 'Homepage title clearly includes Gomti Nagar, Lucknow.',
          },
          {
            label: isHi ? 'अलग-अलग इलाज के पेज' : 'Dedicated pages per treatment',
            passed: false,
            reason: isHi
              ? 'दर्द-रहित रूट कैनाल और बच्चों के दांतों के लिए अलग पेज नहीं हैं।'
              : 'Missing separate pages for painless root canal and kids dentistry.',
          },
          {
            label: isHi ? 'मोबाइल पेज स्पीड' : 'Fast loading on 4G mobile',
            passed: true,
            reason: isHi
              ? 'फ़ोन पर साइट 3 सेकंड से कम में खुलती है।'
              : 'Site opens cleanly under 3 seconds on Indian 4G networks.',
          },
        ],
      },
      aeo: {
        bestCompetitorScore: 64,
        subChecks: [
          {
            label: isHi ? 'सीधे सवाल-जवाब (FAQ)' : 'Plain patient Q&A section',
            passed: false,
            reason: isHi
              ? 'वेबसाइट पर मरीज़ों के आम सवालों के सीधे 2-लाइन जवाब नहीं हैं।'
              : 'No plain-language FAQ answers for ChatGPT or Google AI to quote.',
          },
          {
            label: isHi ? 'डॉक्टर की योग्यता स्पष्ट' : 'Doctor credentials clearly written',
            passed: true,
            reason: isHi
              ? 'डॉ. प्रिया की डिग्री और अनुभव का विवरण मौजूद है।'
              : 'Doctor qualifications and years of practice are clearly stated.',
          },
          {
            label: isHi ? 'इलाज का समय और प्रक्रिया' : 'Clear visit duration info',
            passed: false,
            reason: isHi
              ? 'यह नहीं लिखा कि रूट कैनाल में कितनी विज़िट लगती हैं।'
              : 'Does not explain how many visits common procedures take.',
          },
        ],
      },
      reviews: {
        bestCompetitorScore: 86,
        subChecks: [
          {
            label: isHi ? '4.8 स्टार औसत रेटिंग' : 'Strong 4.8★ average rating',
            passed: true,
            reason: isHi
              ? '142 रिव्यू पर 4.8 रेटिंग मज़बूत लोकल भरोसा बनाती है।'
              : '4.8 stars across 142 reviews places you near the top in Gomti Nagar.',
          },
          {
            label: isHi ? 'हर रिव्यू पर जवाब' : 'Replies to recent reviews',
            passed: false,
            reason: isHi
              ? 'पिछले 4 रिव्यू पर अभी क्लिनिक की तरफ़ से जवाब नहीं गया है।'
              : '4 recent patient reviews have not received a warm reply yet.',
          },
          {
            label: isHi ? 'नए रिव्यू की नियमित गति' : 'Steady new reviews each month',
            passed: true,
            reason: isHi
              ? 'पिछले 30 दिनों में 7 नए रिव्यू आए हैं।'
              : '7 fresh reviews came in over the last 30 days.',
          },
        ],
      },
      website: {
        bestCompetitorScore: 79,
        subChecks: [
          {
            label: isHi ? 'मोबाइल-फ़्रेंडली लेआउट' : 'Clean mobile layout',
            passed: true,
            reason: isHi
              ? 'फ़ोन स्क्रीन पर अक्षर और बटन साफ़ पढ़े जाते हैं।'
              : 'Readable text and clear clinic address on phone screens.',
          },
          {
            label: isHi ? 'ऊपर दिखने वाला व्हाट्सएप बटन' : 'Top-of-screen WhatsApp booking button',
            passed: false,
            reason: isHi
              ? 'छोटे फ़ोन पर अपॉइंटमेंट बटन स्क्रॉल करने के बाद दिखता है।'
              : 'WhatsApp book button sits below the fold on budget Android screens.',
          },
          {
            label: isHi ? 'गूगल मैप्स डायरेक्शन लिंक' : 'One-tap Google Maps directions',
            passed: true,
            reason: isHi
              ? 'विभूति खंड लैंडमार्क और मैप पिन जुड़ा हुआ है।'
              : 'Clear landmark and one-tap directions link are present.',
          },
        ],
      },
      content: {
        bestCompetitorScore: 72,
        subChecks: [
          {
            label: isHi ? 'हिंदी और अंग्रेज़ी दोनों में जानकारी' : 'Bilingual Hindi + English tips',
            passed: false,
            reason: isHi
              ? 'केवल अंग्रेज़ी पोस्ट हैं; सरल हिंदी टिप्स से परिवार ज़्यादा जुड़ते हैं।'
              : 'Only English posts so far; simple Hindi tips widen family trust.',
          },
          {
            label: isHi ? 'बच्चों और वरिष्ठों के लिए गाइड' : 'Family & senior care posts',
            passed: true,
            reason: isHi
              ? 'दांतों की सफ़ाई पर 2 उपयोगी पोस्ट प्रकाशित हैं।'
              : 'Helpful basic hygiene tips published for parents.',
          },
          {
            label: isHi ? 'असली क्लिनिक वीडियो' : 'Short 45-sec doctor video tips',
            passed: false,
            reason: isHi
              ? 'डॉक्टर का छोटा परिचय वीडियो अभी नहीं डाला गया है।'
              : 'No short doctor intro video explaining painless visits yet.',
          },
        ],
      },
      whatsapp: {
        bestCompetitorScore: 74,
        subChecks: [
          {
            label: isHi ? 'तेज़ रिप्लाई समय' : 'Fast reply under 15 minutes',
            passed: true,
            reason: isHi
              ? 'रिसेप्शन शाम को भी जल्दी जवाब देता है।'
              : 'Clinic desk responds promptly during morning and evening hours.',
          },
          {
            label: isHi ? 'पता और समय का स्वागत संदेश' : 'Auto greeting with hours & pin',
            passed: true,
            reason: isHi
              ? 'नए मैसेज पर तुरंत क्लिनिक समय और लोकेशन मिल जाती है।'
              : 'Instant greeting shares clinic hours and Maps landmark.',
          },
          {
            label: isHi ? '6-माह चेकअप रिमाइंडर' : 'Gentle 6-month check-up nudges',
            passed: false,
            reason: isHi
              ? 'पुराने मरीज़ों को 6 महीने बाद सौम्य रिमाइंडर नहीं भेजा जा रहा।'
              : 'Past patients are not getting polite 6-month check-up reminders yet.',
          },
        ],
      },
      social: {
        bestCompetitorScore: 81,
        subChecks: [
          {
            label: isHi ? 'नियमित त्योहार व स्वास्थ्य पोस्ट' : 'Consistent weekly posting',
            passed: true,
            reason: isHi
              ? 'इंस्टाग्राम और फ़ेसबुक पर हर सप्ताह पोस्ट आते हैं।'
              : 'Active weekly updates on Instagram and Facebook.',
          },
          {
            label: isHi ? 'बायो में सीधा व्हाट्सएप लिंक' : 'Direct WhatsApp link in bio',
            passed: true,
            reason: isHi
              ? 'बायो से एक टैप में चैट खुलती है।'
              : 'Bio link opens WhatsApp booking directly.',
          },
          {
            label: isHi ? 'मरीज़ों की मुस्कान की कहानियाँ' : 'Real patient smile stories',
            passed: false,
            reason: isHi
              ? 'असली कहानियाँ (अनुमति से) सामान्य ग्राफ़िक्स से 3x ज़्यादा शेयर होती हैं।'
              : 'Permission-based local patient stories outperform stock graphics.',
          },
        ],
      },
    },
    topFixes: [
      {
        rank: 1,
        spokeKey: 'aeo' as const,
        title: isHi
          ? 'वेबसाइट पर 5 आम मरीज़ सवाल-जवाब जोड़ें'
          : 'Add 5 plain patient Q&As to your clinic page',
        impactLabel: isHi ? 'सबसे बड़ा असर' : 'Highest impact',
        reason: isHi
          ? 'आपका एआई उत्तर स्पोक 38 पर है (सबसे अच्छे प्रतिस्पर्धी से 26 अंक पीछे)। सीधे सवाल-जवाब सबसे तेज़ बढ़त देंगे।'
          : 'Your AI Answers spoke is 38 (26 pts behind the top local clinic). Plain Q&As lift both Search and AI recommendations.',
      },
      {
        rank: 2,
        spokeKey: 'seo' as const,
        title: isHi
          ? 'दर्द-रहित रूट कैनाल के लिए अलग पेज बनाएँ'
          : 'Create a dedicated Painless Root Canal page',
        impactLabel: isHi ? 'उच्च असर' : 'High impact',
        reason: isHi
          ? 'गोमती नगर में यह सबसे ज़्यादा खोजा जाने वाला डेंटल इलाज है।'
          : 'It is the highest-intent local dental search in Gomti Nagar and Vibhuti Khand.',
      },
      {
        rank: 3,
        spokeKey: 'reviews' as const,
        title: isHi
          ? 'हाल के 4 गूगल रिव्यू का आत्मीय जवाब दें'
          : 'Reply warmly to your 4 unanswered Google reviews',
        impactLabel: isHi ? 'तुरंत जीत' : 'Quick win',
        reason: isHi
          ? 'सिर्फ़ 5 मिनट में आपका रिव्यू स्पोक 84 से बढ़कर प्रतिस्पर्धियों से आगे निकल सकता है।'
          : 'Takes 5 minutes and pushes your Reviews spoke ahead of the top local competitor.',
      },
    ],
    competitors: [
      {
        name: isHi ? 'क्लोव डेंटल गोमती नगर' : 'Clove Dental Gomti Nagar',
        rathaScore: 76,
        estimatedRating: 4.7,
        estimatedReviewCount: 318,
        profileCompleteness: isHi ? 'मज़बूत (90%)' : 'Strong (90%)',
        grounded: true,
      },
      {
        name: isHi ? 'एपेक्स स्माइल स्टूडियो' : 'Apex Smile Studio',
        rathaScore: 68,
        estimatedRating: 4.8,
        estimatedReviewCount: 164,
        profileCompleteness: isHi ? 'अच्छा (78%)' : 'Good (78%)',
        grounded: true,
      },
      {
        name: isHi ? 'डॉ. वर्मा डेंटल क्लिनिक' : 'Dr. Verma Dental Clinic',
        rathaScore: 54,
        estimatedRating: 4.5,
        estimatedReviewCount: 72,
        profileCompleteness: isHi ? 'आंशिक (60%)' : 'Partial (60%)',
        grounded: true,
      },
    ],
    sources: [],
  };
}

export function getDemoScores(lang: Language): RathaScoreSnapshot[] {
  const latestAudit = getDemoAuditPayload(lang);
  return [
    {
      id: 'demo_score_nov',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      periodLabel: lang === 'hi' ? 'नवंबर 2026' : 'Nov 2026',
      isLatest: true,
      ...novCalc,
      groundingFound: latestAudit.groundingFound,
      groundingNotice: latestAudit.groundingNotice,
      spokeDetails: latestAudit.spokeDetails,
      topFixes: latestAudit.topFixes,
      competitors: latestAudit.competitors,
      sources: latestAudit.sources,
    },
    {
      id: 'demo_score_oct',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      periodLabel: lang === 'hi' ? 'अक्टूबर 2026' : 'Oct 2026',
      isLatest: false,
      ...octCalc,
    },
    {
      id: 'demo_score_sep',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      periodLabel: lang === 'hi' ? 'सितंबर 2026' : 'Sep 2026',
      isLatest: false,
      ...sepCalc,
    },
  ];
}

export function getDemoSpokeInsight(spoke: SpokeKey, lang: Language): string {
  const en: Record<SpokeKey, string> = {
    gbp: 'Photos and evening clinic hours are updated; adding 3 service price ranges will lift local map calls.',
    seo: 'Your clinic ranks for "dentist Gomti Nagar" but is missing a dedicated page for painless root canal.',
    aeo: 'AI tools rarely mention your clinic yet because common patient questions are not answered clearly on your site.',
    reviews: '4.8 rating across 142 reviews is your strongest trust builder. 4 recent reviews still need a warm reply.',
    website: 'Loads cleanly on mobile, but the WhatsApp booking button sits below the fold on smaller phones.',
    content: 'Short 45-second care tips in Hindi and English will help parents trust the clinic before their first visit.',
    whatsapp: 'Quick replies and appointment reminders work well. Adding a 6-month gentle check-up note brings families back.',
    social: 'Festival wishes go out regularly; adding real patient smile stories (with permission) will boost local shares.',
  };
  const hi: Record<SpokeKey, string> = {
    gbp: 'फ़ोटो और शाम का समय अपडेट है; 3 मुख्य सेवाओं की शुरुआती फ़ीस जोड़ने से गूगल मैप्स कॉल बढ़ेंगे।',
    seo: 'क्लिनिक "गोमती नगर डेंटिस्ट" पर दिखता है, लेकिन दर्द-रहित रूट कैनाल के लिए अलग पेज जोड़ना बाकी है।',
    aeo: 'एआई उत्तरों में आपका नाम कम आता है क्योंकि वेबसाइट पर मरीज़ों के आम सवालों के सीधे जवाब नहीं हैं।',
    reviews: '142 रिव्यू में 4.8 स्टार आपका सबसे बड़ा भरोसा हैं। हाल के 4 रिव्यू का आत्मीय जवाब देना बाकी है।',
    website: 'मोबाइल पर सही खुलती है, पर छोटे फ़ोन में व्हाट्सएप बुकिंग बटन थोड़ा नीचे चला जाता है।',
    content: 'दांतों की देखभाल पर 45 सेकंड के सरल हिंदी-अंग्रेज़ी टिप्स पहली बार आने वाले परिवारों का भरोसा बढ़ाते हैं।',
    whatsapp: 'तेज़ जवाब और रिमाइंडर बढ़िया चल रहे हैं। 6 महीने के रूटीन चेकअप का संदेश पुराने मरीज़ों को वापस लाएगा।',
    social: 'त्योहारों के पोस्ट नियमित हैं; अनुमति के साथ असली मरीज़ों की मुस्कान की कहानी साझा करने से रीच बढ़ेगी।',
  };
  return lang === 'hi' ? hi[spoke] : en[spoke];
}

export function getDemoWebsitePreview(lang: Language): WebsitePreviewData {
  const isHi = lang === 'hi';
  return {
    businessName: isHi ? 'मुस्कान डेंटल केयर' : 'Muskaan Dental Care',
    category: isHi ? 'डेंटल क्लिनिक' : 'Dental Clinic',
    locality: isHi ? 'गोमती नगर' : 'Gomti Nagar',
    city: isHi ? 'लखनऊ' : 'Lucknow',
    heroHeadline: isHi
      ? 'गोमती नगर में परिवार के लिए शांत और दर्द-रहित डेंटल केयर'
      : 'Gentle, painless family dental care in Gomti Nagar, Lucknow',
    heroSubheadline: isHi
      ? 'इलाज से पहले साफ़ शुल्क, बच्चों के अनुकूल क्लिनिक और शाम 8:30 बजे तक अपॉइंटमेंट।'
      : 'Transparent fee estimates before every procedure, kid-friendly rooms, and evening slots till 8:30 PM.',
    ctaLabel: isHi ? 'व्हाट्सएप पर समय बुक करें' : 'Book on WhatsApp',
    services: isHi
      ? [
          { name: 'दर्द-रहित रूट कैनाल', description: 'आधुनिक लोकल एनेस्थीसिया के साथ आरामदायक इलाज।', priceNote: '₹3,500 से शुरू' },
          { name: 'बच्चों के दाँतों की जाँच', description: 'बिना डर के कैविटी रोकथाम और स्माइल चेकअप।', priceNote: '₹500 परामर्श' },
          { name: 'स्केलिंग और सफ़ाई', description: '30 मिनट में मसूड़ों और दाँतों की सुरक्षित सफ़ाई।', priceNote: '₹1,200 से शुरू' },
          { name: 'कैप और डेंचर केयर', description: 'वरिष्ठ नागरिकों के लिए टिकाऊ और आरामदायक फिटिंग।', priceNote: 'जाँच के बाद तय' },
        ]
      : [
          { name: 'Painless Root Canal', description: 'Comfortable single or two-sitting care with gentle local anaesthesia.', priceNote: 'From ₹3,500' },
          { name: 'Kids Dental Check-up', description: 'Friendly, fear-free cavity prevention and fluoride care for children.', priceNote: '₹500 consultation' },
          { name: 'Scaling & Polishing', description: '30-minute gentle cleaning for healthy gums and stain removal.', priceNote: 'From ₹1,200' },
          { name: 'Crowns & Senior Dentures', description: 'Patient, well-fitted crowns and dentures built for everyday comfort.', priceNote: 'Estimate on visit' },
        ],
    reviewHighlights: isHi
      ? [
          { author: 'अंजलि वर्मा · गोमती नगर', quote: 'बेटे के दाँत का इलाज बिना किसी डर और दर्द के पूरा हुआ। फ़ीस भी पहले से साफ़ बताई गई।' },
          { author: 'रमेश शुक्ला · विजय खंड', quote: 'डॉक्टर बहुत धैर्य से समझाते हैं। शाम का समय कामकाजी परिवारों के लिए बहुत सुविधाजनक है।' },
        ]
      : [
          { author: 'Anjali Verma · Gomti Nagar', quote: 'My son felt completely relaxed during his visit, and every fee was explained clearly beforehand.' },
          { author: 'Ramesh Shukla · Vijay Khand', quote: 'Calm, unhurried care where the doctor explains every step in plain language.' },
        ],
    faqs: isHi
      ? [
          { question: 'क्या शाम को क्लिनिक खुला रहता है?', answer: 'हाँ, सोमवार से शनिवार सुबह 10 बजे से रात 8:30 बजे तक और रविवार सुबह 10:30 से 1:30 बजे तक।' },
          { question: 'क्या रूट कैनाल में दर्द होता है?', answer: 'नहीं, आधुनिक लोकल एनेस्थीसिया से अधिकांश मरीज़ आराम से इलाज पूरा कर लेते हैं।' },
          { question: 'अपॉइंटमेंट कैसे बुक करें?', answer: 'नीचे दिए व्हाट्सएप बटन पर टैप कर अपनी सुविधा का समय भेजें।' },
        ]
      : [
          { question: 'Are evening slots open for working families?', answer: 'Yes, Monday to Saturday 10:00 AM – 8:30 PM, and Sunday mornings 10:30 AM – 1:30 PM by appointment.' },
          { question: 'Is root canal treatment painful?', answer: 'We use gentle local anaesthesia so most patients complete treatment comfortably in 1–2 visits.' },
          { question: 'How do I book an appointment?', answer: 'Tap the WhatsApp button below with your preferred morning or evening slot.' },
        ],
    hoursNote: isHi ? 'सोम–शनि: 10:00 AM – 8:30 PM · रवि: 10:30 AM – 1:30 PM' : 'Mon–Sat: 10:00 AM – 8:30 PM · Sun: 10:30 AM – 1:30 PM',
    addressNote: isHi ? 'विभूति खंड मेन रोड, गोमती नगर, लखनऊ' : 'Vibhuti Khand Main Road, Gomti Nagar, Lucknow',
    whatsappNumber: '+919839000112',
    whatsappMessage: isHi
      ? 'नमस्ते मुस्कान डेंटल केयर, मुझे अपॉइंटमेंट के लिए समय जानना है।'
      : 'Namaste Muskaan Dental Care, I would like to book an appointment.',
    mapQuery: 'Muskaan Dental Care, Gomti Nagar, Lucknow',
  };
}

const DEMO_FAQ_JSON_LD_EN = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Is Muskaan Dental Care in Gomti Nagar open in the evening?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes, Monday to Saturday from 10:00 AM to 8:30 PM, with quick booking on WhatsApp."
      }
    },
    {
      "@type": "Question",
      "name": "Is root canal treatment painful at Muskaan Dental Care?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "We use gentle local anaesthesia so most patients finish comfortably in one or two visits."
      }
    }
  ]
}
</script>`;

export function getDemoTasks(lang: Language): AgentTask[] {
  if (lang === 'hi') {
    return [
      {
        id: 'demo_task_1',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        status: 'draft',
        agentId: 'seo_aeo_geo',
        agentName: 'SEO-AEO-GEO एजेंट (ज्ञानी)',
        agentRole: 'सर्च और एआई उत्तर सहायक',
        spokeKey: 'aeo',
        wheelKey: 'found',
        expectedLift: 7,
        actionChannel: 'website',
        title: 'वेबसाइट के लिए 5 लोकल मरीज़ सवाल-जवाब और FAQ स्कीमा',
        reason: 'आपका "एआई उत्तर" स्पोक अभी 38 पर है। सीधे सवाल-जवाब और JSON-LD स्कीमा जोड़ने से गूगल एआई और चैटजीपीटी गोमती नगर में आपका नाम सुझाएँगे।',
        content:
          '1. प्र: क्या मुस्कान डेंटल केयर, गोमती नगर में शाम को अपॉइंटमेंट मिलता है?\n   उ: हाँ, सोमवार से शनिवार सुबह 10 बजे से रात 8:30 बजे तक। आप सीधे व्हाट्सएप पर समय बुक कर सकते हैं।\n\n2. प्र: क्या रूट कैनाल में दर्द होता है?\n   उ: नहीं, हम आधुनिक लोकल एनेस्थीसिया के साथ आरामदायक और दर्द-रहित रूट कैनाल करते हैं।\n\n3. प्र: क्या बच्चों के दाँतों का अलग ध्यान रखा जाता है?\n   उ: हाँ, हमारे पास बच्चों के अनुकूल कमरा और बिना डर वाली चेकअप प्रक्रिया है।',
        faqJsonLd: DEMO_FAQ_JSON_LD_EN,
        language: 'hi',
      },
      {
        id: 'demo_task_2',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        status: 'draft',
        agentId: 'gbp',
        agentName: 'GBP एजेंट (खोज)',
        agentRole: 'गूगल प्रोफ़ाइल और रिव्यू सहायक',
        spokeKey: 'reviews',
        wheelKey: 'chosen',
        expectedLift: 4,
        actionChannel: 'gbp',
        title: 'अंजलि वर्मा के 5-स्टार गूगल रिव्यू का विनम्र जवाब',
        reason: 'नए रिव्यू पर 24 घंटे में विनम्र जवाब देने से "चुने जाने" (Chosen) का भरोसा मजबूत होता है।',
        content:
          'बहुत-बहुत धन्यवाद अंजलि जी! हमें खुशी है कि आपके बेटे के दाँत का इलाज बिना किसी डर और दर्द के पूरा हुआ। मुस्कान डेंटल केयर, गोमती नगर पर भरोसा रखने के लिए आभार।',
        complianceNote: 'गूगल रिव्यू नीति के अनुरूप: कोई लालच/ऑफर नहीं और केवल खुश ग्राहकों से रिव्यू माँगने की बात नहीं।',
        language: 'hi',
      },
      {
        id: 'demo_task_3',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        status: 'draft',
        agentId: 'whatsapp',
        agentName: 'व्हाट्सएप एजेंट (सेतु)',
        agentRole: 'व्हाट्सएप फ्रंट डेस्क सहायक',
        spokeKey: 'whatsapp',
        wheelKey: 'contacted',
        expectedLift: 5,
        actionChannel: 'whatsapp',
        title: 'व्हाट्सएप स्वागत संदेश और 6-माह चेकअप संदेश',
        reason: 'पिछले 6 महीने से न आए परिवारों को एक सौम्य याद दिलाने से हर हफ्ते 4–6 अतिरिक्त अपॉइंटमेंट बनते हैं।',
        content:
          'नमस्ते {{नाम}} जी, मुस्कान डेंटल केयर (गोमती नगर) से डॉ. प्रिया की टीम। आपके पिछले चेकअप को 6 महीने हो गए हैं। इस सप्ताह शाम के स्लॉट उपलब्ध हैं — समय बुक करने के लिए बस "हाँ" लिखकर भेजें।',
        language: 'hi',
      },
      {
        id: 'demo_task_4',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        status: 'approved',
        agentId: 'gbp',
        agentName: 'GBP एजेंट (खोज)',
        agentRole: 'गूगल प्रोफ़ाइल सहायक',
        spokeKey: 'gbp',
        wheelKey: 'found',
        expectedLift: 5,
        actionChannel: 'gbp',
        title: 'रविवार सुबह के क्लिनिक समय का गूगल अपडेट',
        reason: 'सप्ताहांत में गोमती नगर के कामकाजी लोग "ओपन नाउ डेंटिस्ट" सबसे ज़्यादा खोजते हैं।',
        content:
          'अब मुस्कान डेंटल केयर, गोमती नगर में हर रविवार सुबह 10:30 से दोपहर 1:30 बजे तक केवल पूर्व-अपॉइंटमेंट पर परामर्श उपलब्ध है।',
        language: 'hi',
      },
    ];
  }

  return [
    {
      id: 'demo_task_1',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      status: 'draft',
      agentId: 'seo_aeo_geo',
      agentName: 'SEO-AEO-GEO Agent',
      agentRole: 'Search & AI Answers',
      spokeKey: 'aeo',
      wheelKey: 'found',
      expectedLift: 7,
      actionChannel: 'website',
      title: 'Add 5 local patient FAQs + FAQ JSON-LD schema',
      reason:
        'Your AI Answers spoke is your lowest at 38. Clear local Q&As with schema help Google AI and ChatGPT recommend your Gomti Nagar clinic.',
      content:
        '1. Q: Is Muskaan Dental Care in Gomti Nagar open in the evening?\n   A: Yes, Monday to Saturday from 10:00 AM to 8:30 PM, with quick booking on WhatsApp.\n\n2. Q: Is root canal treatment painful here?\n   A: We use gentle local anaesthesia so most patients finish comfortably in one or two visits.\n\n3. Q: Do you share treatment fee estimates upfront?\n   A: Yes, we explain clear fee ranges before starting any dental procedure.',
      faqJsonLd: DEMO_FAQ_JSON_LD_EN,
      language: 'en',
    },
    {
      id: 'demo_task_2',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      status: 'draft',
      agentId: 'gbp',
      agentName: 'GBP Agent',
      agentRole: 'Google Profile & Reviews',
      spokeKey: 'reviews',
      wheelKey: 'chosen',
      expectedLift: 4,
      actionChannel: 'gbp',
      title: 'Reply to Anjali Verma’s 5-star Google review',
      reason:
        'Replying warmly within 24 hours shows nearby families that the doctor personally cares, keeping your Reviews spoke strong.',
      content:
        'Thank you so much, Anjali ji! We are glad your son felt relaxed and comfortable during his visit. Seeing little smiles leave without fear makes our day at Muskaan Dental Care, Gomti Nagar.',
      complianceNote: 'Follows Google review policy: no incentives offered and no asking only happy customers.',
      language: 'en',
    },
    {
      id: 'demo_task_3',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      status: 'draft',
      agentId: 'whatsapp',
      agentName: 'WhatsApp Agent',
      agentRole: 'WhatsApp Front Desk',
      spokeKey: 'whatsapp',
      wheelKey: 'contacted',
      expectedLift: 5,
      actionChannel: 'whatsapp',
      title: 'Gentle 6-month check-up WhatsApp nudge for past patients',
      reason:
        'Past patients already trust you. A polite WhatsApp nudge brings 4–6 extra bookings a week with zero ad spend.',
      content:
        'Namaste {{Name}} ji, warm wishes from Dr. Priya’s team at Muskaan Dental Care, Gomti Nagar. It has been 6 months since your last dental check-up. Evening slots are open this week — just reply YES if you would like us to hold a time.',
      language: 'en',
    },
    {
      id: 'demo_task_4',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      status: 'approved',
      agentId: 'gbp',
      agentName: 'GBP Agent',
      agentRole: 'Google Business Profile',
      spokeKey: 'gbp',
      wheelKey: 'found',
      expectedLift: 5,
      actionChannel: 'gbp',
      title: 'Post Sunday morning hours on Google Business Profile',
      reason:
        'Working families in Gomti Nagar search "dentist open Sunday near me" most often on Saturday nights.',
      content:
        'Muskaan Dental Care (Gomti Nagar) is now open Sundays from 10:30 AM to 1:30 PM by appointment. Call or WhatsApp us to reserve a slot.',
      language: 'en',
    },
  ];
}

export function getDemoPersonas(lang: Language): CustomerPersona[] {
  if (lang === 'hi') {
    return [
      {
        id: 'demo_persona_priya',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        name: 'प्रिया',
        age: 32,
        ageRange: '32 वर्ष',
        roleTag: 'कामकाजी माँ',
        photoDescription:
          'हल्के सूती कुर्ते में 32 वर्षीया कामकाजी माँ, ऑफिस ब्रेक में फ़ोन पर गूगल मैप्स के रिव्यू और क्लिनिक की तस्वीरें देखती हुई।',
        neighbourhood: 'गोमती नगर विस्तार, लखनऊ',
        dayInLife:
          'सुबह बच्चों को स्कूल भेजकर ऑफिस जाती हैं और शाम 6 बजे के बाद ही घर लौट पाती हैं। बच्चे के दाँत में दर्द या खुद की सेंसिटिविटी होने पर लंच ब्रेक में फ़ोन पर नज़दीकी क्लिनिक के रिव्यू पढ़ती हैं और व्हाट्सएप से तुरंत स्लॉट पूछती हैं।',
        summary: 'शाम 6 बजे के बाद साफ़-सुथरा, बच्चों के अनुकूल क्लिनिक खोजती हैं और बुकिंग से पहले गूगल रिव्यू ध्यान से पढ़ती हैं।',
        searches: [
          'bacchon ke liye best dentist Gomti Nagar',
          'dental clinic open after 6 pm near me',
          'Muskaan Dental Care reviews Lucknow',
          'kids tooth cavity treatment safe clinic',
        ],
        goals: 'बच्चे बिना रोए-डरे इलाज करा लें, कम इंतज़ार में शाम का पक्का समय मिले, और फ़ीस पहले से साफ़ हो।',
        hesitations: 'लंबा इंतज़ार करना, क्लिनिक की साफ़-सफ़ाई पर शक, या छोटी समस्या के लिए बेवजह महँगा इलाज सुझाया जाना।',
        channels: ['गूगल मैप्स रिव्यू', 'व्हाट्सएप', 'पड़ोसी माँओं के ग्रुप'],
        preferredChannel: 'गूगल मैप्स रिव्यू + व्हाट्सएप',
        sayThis: [
          '“सोमवार से शनिवार रात 8:30 बजे तक शाम के स्लॉट उपलब्ध हैं — व्हाट्सएप पर समय पक्का करें।”',
          '“बच्चों के लिए शांत, बिना डर वाला कमरा और इलाज से पहले साफ़ फ़ीस जानकारी।”',
          '“माता-पिता की सहमति से हर कदम सरल भाषा में समझाया जाता है।”',
        ],
        neverSayThis: [
          '“जल्दी आएँ, सीमित समय का 50% ऑफ!” (भरोसा कम होता है)',
          '“आ जाइए, नंबर लगवाकर इंतज़ार कर लीजिए।”',
          'भारी मेडिकल शब्द बिना समझाए बोलना।',
        ],
        evidence:
          'गोमती नगर की 142 रिव्यू थीम में “बच्चों के साथ विनम्र व्यवहार”, “साफ़ क्लिनिक” और “शाम के समय” सबसे ज़्यादा दोहराए गए हैं; शाम 5–8 बजे “dentist open now” सर्च सबसे अधिक होते हैं।',
        generatedByAi: true,
      },
      {
        id: 'demo_persona_ramesh',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        name: 'रमेश जी',
        age: 58,
        ageRange: '58 वर्ष',
        roleTag: 'सेवानिवृत्त सरकारी अधिकारी',
        photoDescription:
          'साफ़ सफ़ेद शर्ट और चश्मे में 58 वर्षीय सेवानिवृत्त अधिकारी, सुबह की चाय के साथ बड़े फ़ॉन्ट वाले फ़ोन पर क्लिनिक का पता और नंबर देखते हुए।',
        neighbourhood: 'विजय खंड, गोमती नगर',
        dayInLife:
          'सुबह पार्क में टहलते हैं जहाँ पड़ोसियों से अच्छे डॉक्टरों की चर्चा होती है। दिन में आराम से समय लेकर चेकअप कराना पसंद करते हैं और किसी बड़े कॉर्पोरेट चेन के बजाय एक ही स्थायी, भरोसेमंद डॉक्टर से बात करना चाहते हैं।',
        summary: 'दाँतों के कैप, ब्रिज या डेंचर के लिए पूरा भरोसा, आदरपूर्ण बातचीत और पहले से स्पष्ट खर्च चाहते हैं।',
        searches: [
          'trusted senior dentist Gomti Nagar',
          'tooth cap kitne ka aata hai Lucknow',
          'denture specialist near Vijay Khand',
          'good family dentist honest fees near me',
        ],
        goals: 'बिना तकलीफ़ फिर से आराम से भोजन कर सकें, एक ही अनुभवी डॉक्टर उनकी पूरी हिस्ट्री समझे, और खर्च पहले से तय हो।',
        hesitations: 'छिपे हुए शुल्क (hidden charges), जल्दबाज़ी में बात करने वाले डॉक्टर, और बार-बार बदलते जूनियर डॉक्टर।',
        channels: ['सीधा फ़ोन कॉल', 'गूगल मैप्स पता व रेटिंग', 'पड़ोसियों की सिफ़ारिश', 'व्हाट्सएप'],
        preferredChannel: 'सीधा फ़ोन कॉल + गूगल मैप्स',
        sayThis: [
          '“इलाज शुरू करने से पहले हम पूरा खर्च और विकल्प लिखकर समझाते हैं।”',
          '“डॉ. प्रिया स्वयं हर विज़िट पर आपकी देखभाल करती हैं — कोई बार-बार बदलता स्टाफ़ नहीं।”',
          '“वरिष्ठ नागरिकों के लिए सुबह 10 से 12 बजे शांत और बिना भीड़ वाला समय।”',
        ],
        neverSayThis: [
          '“फ़ीस तो इलाज के बाद ही पता चलेगी।”',
          '“यह पैकेज आज ही बुक करेंगे तो डिस्काउंट मिलेगा।”',
          'केवल ऑनलाइन फ़ॉर्म भरने को कहना (सीधा फ़ोन नंबर ज़रूर दें)।',
        ],
        evidence:
          'रथ चेक में “फ़ीस की पहले से स्पष्टता” एक अधूरा बिंदु पाया गया और वरिष्ठ मरीज़ों के रिव्यू में “धैर्य से समझाना” व “ईमानदार सलाह” सबसे बड़ा भरोसा बनाने वाला कारण है।',
        generatedByAi: true,
      },
      {
        id: 'demo_persona_ankit',
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        name: 'अंकित',
        age: 24,
        ageRange: '24 वर्ष',
        roleTag: 'युवा आईटी / ऑफिस प्रोफ़ेशनल',
        photoDescription:
          'कैज़ुअल टी-शर्ट में 24 वर्षीय युवा प्रोफ़ेशनल, रात में दाँत दर्द होने पर लैपटॉप छोड़कर फ़ोन पर “painless root canal near me” खोजते हुए।',
        neighbourhood: 'विभूति खंड, लखनऊ',
        dayInLife:
          'दिनभर ऑफिस और कम्यूट में व्यस्त रहते हैं और छोटी-मोटी झनझनाहट को टालते रहते हैं, जब तक अचानक तेज़ दर्द न शुरू हो जाए। तुरंत फ़ोन पर सर्च करते हैं, 4.5+ स्टार रेटिंग देखते हैं और कॉल करने के बजाय व्हाट्सएप पर “Aaj slot hai kya?” लिखते हैं।',
        summary: 'दाँत दर्द बढ़ने पर तुरंत दर्द-रहित रूट कैनाल, कितनी विज़िट लगेंगी और व्हाट्सएप पर झटपट बुकिंग ढूँढते हैं।',
        searches: [
          'painless root canal near me',
          'RCT cost in Lucknow Gomti Nagar',
          'single sitting root canal Vibhuti Khand',
          'dant dard turant ilaj dentist open today',
        ],
        goals: 'इंजेक्शन और ड्रिल के बिना दर्द-रहित इलाज, कम से कम छुट्टी में (1–2 विज़िट में) काम पूरा हो, और व्हाट्सएप पर 5 मिनट में स्लॉट पक्का हो।',
        hesitations: 'रूट कैनाल में बहुत दर्द होने का डर, 4–5 बार ऑफिस से छुट्टी लेना, और अचानक ₹10,000+ का बिल आ जाना।',
        channels: ['गूगल सर्च व मैप्स', 'व्हाट्सएप चैट', 'इंस्टाग्राम'],
        preferredChannel: 'गूगल सर्च + व्हाट्सएप चैट',
        sayThis: [
          '“आधुनिक लोकल एनेस्थीसिया से आरामदायक, दर्द-रहित रूट कैनाल — अधिकांश केस 1–2 विज़िट में पूरे।”',
          '“शुरुआती फ़ीस ₹3,500 से — पहले एक्स-रे और साफ़ एस्टिमेट, फिर इलाज।”',
          '“शाम 8:30 बजे तक या रविवार सुबह स्लॉट — सीधे व्हाट्सएप पर ‘RCT’ लिखकर समय पूछें।”',
        ],
        neverSayThis: [
          '“रूट कैनाल में थोड़ा दर्द तो सहना पड़ता है।”',
          'बिना समय बताए “कल सुबह आकर लाइन में लग जाइए” कहना।',
          'लंबे पैराग्राफ़ वाले पोस्ट जिनमें फ़ीस या विज़िट की संख्या ही न हो।',
        ],
        evidence:
          'रथ चेक के टॉप 3 सुधारों में “दर्द-रहित रूट कैनाल का अलग पेज” और “कितनी विज़िट लगती हैं यह साफ़ लिखना” सबसे बड़े लोकल सर्च अवसर के रूप में सामने आए हैं।',
        generatedByAi: true,
      },
    ];
  }

  return [
    {
      id: 'demo_persona_priya',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      name: 'Priya',
      age: 32,
      ageRange: '32 yrs',
      roleTag: 'Working mother',
      photoDescription:
        '32-year-old working mother in a pastel cotton kurti checking Google Maps reviews and clinic photos on her phone during her lunch break.',
      neighbourhood: 'Gomti Nagar Extension, Lucknow',
      dayInLife:
        'Balances school drop-offs and a full office day, getting free only after 6 PM. Whenever her child complains of a toothache or she needs a check-up, she scans recent Google reviews on her phone at her desk and messages the clinic on WhatsApp to confirm an evening slot.',
      summary: 'Checks recent Google reviews on her phone to find a spotless, kid-friendly clinic open after 6 PM.',
      searches: [
        'bacchon ke liye best dentist Gomti Nagar',
        'dental clinic open after 6 pm near me',
        'Muskaan Dental Care reviews Lucknow',
        'gentle kids dentist clean clinic near me',
      ],
      goals: 'Fear-free, gentle check-ups for her children, confirmed evening slots with minimal waiting, and transparent fee ranges upfront.',
      hesitations: 'Long crowded waiting rooms, doubts about clinic hygiene, or being pressured into expensive unnecessary procedures.',
      channels: ['Google Maps reviews', 'WhatsApp', 'Local parents WhatsApp groups'],
      preferredChannel: 'Google Maps reviews + WhatsApp',
      sayThis: [
        '“Evening slots open till 8:30 PM (Mon–Sat) — message us on WhatsApp to lock your time.”',
        '“Calm, child-friendly treatment room where every step and fee is explained before we begin.”',
        '“Zero-rush appointments so you don’t lose an entire evening in a waiting room.”',
      ],
      neverSayThis: [
        '“Hurry! Flat 50% OFF dental package today only!” (feels untrustworthy for healthcare)',
        '“Just walk in and wait for your turn.”',
        'Heavy clinical jargon without explaining what it means in plain language.',
      ],
      evidence:
        'Backed by Gomti Nagar review themes praising gentle care with kids, cleanliness, and evening availability, plus peak 5–8 PM mobile searches for “dentist open now”.',
      generatedByAi: true,
    },
    {
      id: 'demo_persona_ramesh',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      name: 'Ramesh ji',
      age: 58,
      ageRange: '58 yrs',
      roleTag: 'Retired government officer',
      photoDescription:
        '58-year-old retired government officer in a crisp cotton shirt and spectacles reading clinic directions and fees on his large-font phone after his morning walk.',
      neighbourhood: 'Vijay Khand, Gomti Nagar',
      dayInLife:
        'Starts his day with a park walk where neighbours swap doctor recommendations. Prefers calm mid-morning appointments and wants one dependable senior doctor who remembers his dental history—not a bustling corporate chain with rotating dentists.',
      summary: 'Wants personal trust, respectful unhurried explanations, and clear prices before starting crowns or dentures.',
      searches: [
        'trusted senior dentist Gomti Nagar',
        'tooth cap kitne ka aata hai Lucknow',
        'denture specialist near Vijay Khand',
        'honest family dentist clear fees Lucknow',
      ],
      goals: 'Chewing comfortably again with well-fitted crowns or dentures, clear written fee estimates upfront, and one consistent doctor.',
      hesitations: 'Hidden billing surprises, rushed consultations, fear of pain, and corporate clinics where a different junior doctor sees him every visit.',
      channels: ['Direct phone call', 'Google Maps address & rating', 'Neighbour referrals', 'WhatsApp'],
      preferredChannel: 'Direct phone call + Google Maps',
      sayThis: [
        '“We share a clear written estimate of options and fees before any treatment starts.”',
        '“Dr. Priya personally handles your visits from start to finish — no rotating doctors.”',
        '“Quiet morning slots (10 AM–12 PM) ideal for senior citizens; call us directly to book.”',
      ],
      neverSayThis: [
        '“We will tell you the final bill after the procedure.”',
        '“Book this bundle today or the offer expires.”',
        'Forcing online-only booking forms without a clear phone number.',
      ],
      evidence:
        'Grounded in the Ratha Check’s failed “starting treatment fees listed” check and recurring senior-patient review themes highlighting calm explanations and transparent pricing.',
      generatedByAi: true,
    },
    {
      id: 'demo_persona_ankit',
      ownerId: 'demo_owner',
      businessId: 'demo_muskaan_dental',
      name: 'Ankit',
      age: 24,
      ageRange: '24 yrs',
      roleTag: 'Young office professional',
      photoDescription:
        '24-year-old office professional in a casual t-shirt searching “painless root canal near me” on his phone late at night when a toothache flares up.',
      neighbourhood: 'Vibhuti Khand, Lucknow',
      dayInLife:
        'Works long weekday shifts and ignores mild tooth sensitivity until sudden pain hits at night. Immediately searches on his phone, filters for 4.5★+ nearby clinics, checks if treatment hurts or takes many leaves, and prefers texting on WhatsApp over making a phone call.',
      summary: 'Searches “painless root canal near me” on his phone and wants fast WhatsApp booking with clear visit count and cost.',
      searches: [
        'painless root canal near me',
        'RCT cost in Lucknow Gomti Nagar',
        'single sitting root canal Vibhuti Khand',
        'dant dard turant ilaj dentist open Sunday',
      ],
      goals: 'Truly painless root canal with modern anaesthesia, done in 1–2 visits without burning office leave, and instant WhatsApp slot confirmation.',
      hesitations: 'Fear of painful injections/drilling, having to visit 4–5 times during work hours, and surprise ₹10,000+ bills.',
      channels: ['Google Search & Maps', 'WhatsApp chat', 'Instagram'],
      preferredChannel: 'Google Search + WhatsApp chat',
      sayThis: [
        '“Gentle local anaesthesia for comfortable, painless root canals — most finish in 1–2 sittings.”',
        '“Root canal starts at ₹3,500 — clear X-ray and estimate first, zero surprises.”',
        '“Evening slots till 8:30 PM & Sunday mornings — just WhatsApp ‘RCT’ to check today’s slot.”',
      ],
      neverSayThis: [
        '“A little pain is normal during a root canal.”',
        '“Come tomorrow morning and wait in line.”',
        'Long formal posts that hide how many visits or roughly how much it costs.',
      ],
      evidence:
        'Directly supported by the Ratha Check’s #2 top fix (missing dedicated Painless Root Canal page) and failed AI-Answers check on explaining procedure visit count.',
      generatedByAi: true,
    },
  ];
}

export interface LearnGuide {
  id: string;
  wheel: 'found' | 'chosen' | 'contacted' | 'golden_rule';
  readMinutes: number;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  stepsEn: string[];
  stepsHi: string[];
}

export const LEARN_GUIDES: LearnGuide[] = [
  {
    id: 'guide_ratha_basics',
    wheel: 'golden_rule',
    readMinutes: 2,
    titleEn: 'How the 8-spoke Digital Ratha works',
    titleHi: '8 तीलियों वाला डिजिटल रथ कैसे काम करता है',
    summaryEn:
      'Think of your local business as a chariot. Even if one wheel is strong, a short spoke slows the ride. Balancing Found, Chosen, and Contacted brings steady customers without wasting money on random ads.',
    summaryHi:
      'अपने बिज़नेस को एक रथ की तरह समझें। अगर एक पहिया मज़बूत है पर दूसरी तीली छोटी है, तो रफ़्तार कम रह जाती है। खोजे जाना, चुने जाना और संपर्क होना — तीनों का संतुलन बिना फ़ालतू विज्ञापन खर्च के नियमित ग्राहक लाता है।',
    stepsEn: [
      'Check your shortest spoke first — lifting a 35 to 60 helps more than polishing an 85.',
      'Let AI agents draft one small improvement each week.',
      'Read every draft in plain language and tap Approve only when it sounds like you.',
    ],
    stepsHi: [
      'सबसे पहले सबसे छोटी तीली सुधारें — 35 को 60 पर ले जाना सबसे ज़्यादा असर करता है।',
      'एआई सहायकों को हर हफ़्ते 1–2 छोटे ड्राफ़्ट तैयार करने दें।',
      'हर ड्राफ़्ट को पढ़ें और जब वह आपकी भाषा जैसा लगे, तभी "मंज़ूर करें" दबाएँ।',
    ],
  },
  {
    id: 'guide_found',
    wheel: 'found',
    readMinutes: 2,
    titleEn: 'Found Wheel: Showing up on Google Maps, Search & AI answers',
    titleHi: 'खोजे जाना (Found): गूगल मैप्स, सर्च और एआई उत्तरों में दिखना',
    summaryEn:
      'Before someone can visit your shop or clinic, they search on Google Maps or ask an AI assistant like ChatGPT or Google AI. Keeping your hours, locality name, and plain answers updated puts you first.',
    summaryHi:
      'आपकी दुकान या क्लिनिक आने से पहले लोग गूगल मैप्स या एआई से पूछते हैं। समय, मोहल्ले का नाम और आम सवालों के साफ़ जवाब अपडेट रखने से आपका नाम सबसे ऊपर आता है।',
    stepsEn: [
      'Add real daylight photos of your storefront and inside space every month.',
      'Mention your exact locality (like Gomti Nagar or Rajajipuram) naturally in your profile.',
      'Write 5 real questions customers ask on the phone, with 2-line answers.',
    ],
    stepsHi: [
      'हर महीने अपनी दुकान या क्लिनिक के बाहर और अंदर की असली फ़ोटो डालें।',
      'अपनी प्रोफ़ाइल में इलाके का सही नाम (जैसे गोमती नगर) ज़रूर लिखें।',
      'ग्राहक फ़ोन पर जो 5 आम सवाल पूछते हैं, उनके 2-लाइन के सीधे जवाब वेबसाइट पर रखें।',
    ],
  },
  {
    id: 'guide_chosen',
    wheel: 'chosen',
    readMinutes: 2,
    titleEn: 'Chosen Wheel: Winning trust before they ever call',
    titleHi: 'चुने जाना (Chosen): कॉल करने से पहले भरोसा जीतना',
    summaryEn:
      'Customers compare 2 or 3 nearby options in 30 seconds. Warm replies to reviews, a clean phone-friendly webpage, and helpful local tips make them choose you over cheaper competitors.',
    summaryHi:
      'ग्राहक 30 सेकंड में पास के 2–3 विकल्पों की तुलना करते हैं। रिव्यू पर आत्मीय जवाब, मोबाइल पर तेज़ खुलने वाला पेज और काम के टिप्स उन्हें आपको चुनने के लिए प्रेरित करते हैं।',
    stepsEn: [
      'Thank happy customers in person and share your direct Google review link on WhatsApp.',
      'Reply politely to every review — especially the rare 3-star ones.',
      'Show your exact timings, parking/landmark info, and starting fees clearly.',
    ],
    stepsHi: [
      'खुश ग्राहकों को व्हाट्सएप पर सीधे गूगल रिव्यू का लिंक भेजें।',
      'हर रिव्यू का शालीन जवाब दें — खासकर जब कोई सुझाव या शिकायत हो।',
      'खुलने का समय, पास का लैंडमार्क और शुरुआती शुल्क साफ़-साफ़ लिखें।',
    ],
  },
  {
    id: 'guide_contacted',
    wheel: 'contacted',
    readMinutes: 2,
    titleEn: 'Contacted Wheel: Turning WhatsApp & Social into bookings',
    titleHi: 'संपर्क होना (Contacted): व्हाट्सएप और सोशल से सीधी बुकिंग',
    summaryEn:
      'In Bharat, WhatsApp is the front desk. Fast, warm replies and useful reminders keep your existing customers returning and referring family members.',
    summaryHi:
      'भारत में व्हाट्सएप ही आपका रिसेप्शन है। तेज़ और अपनापन भरे जवाब तथा समय पर रिमाइंडर पुराने ग्राहकों को वापस लाते हैं और वे परिवार-दोस्तों को भी भेजते हैं।',
    stepsEn: [
      'Set a polite WhatsApp greeting with your address pin and working hours.',
      'Never spam daily forwards — send helpful check-in messages only when genuinely useful.',
      'Share real behind-the-scenes work on social media once a week rather than generic quotes.',
    ],
    stepsHi: [
      'व्हाट्सएप पर पता और समय के साथ एक विनम्र स्वागत संदेश सेट करें।',
      'रोज़ाना फ़ालतू फ़ॉरवर्ड न भेजें — केवल ज़रूरी और काम के रिमाइंडर भेजें।',
      'सोशल मीडिया पर सामान्य कोट्स की जगह हफ़्ते में एक बार अपने असली काम की झलक दिखाएँ।',
    ],
  },
];

export type DemoStorefrontPresetId = 'dental' | 'cafe';

export interface DemoStorefrontPreset {
  id: DemoStorefrontPresetId;
  name: string;
  category: string;
  locality: string;
  city: string;
  spokes: SpokesMap;
  rathaScore: number;
  tiles: Record<StorefrontLighting, StorefrontTileResult>;
}

export const STOREFRONT_HOTSPOTS: StorefrontHotspot[] = [
  {
    id: 'signage',
    spokeKey: 'gbp',
    wheelKey: 'found',
    xPercent: 50,
    yPercent: 40,
    titleEn: 'Signage & Facade',
    titleHi: 'साइनबोर्ड व मुख्य चेहरा',
    subtitleEn: 'Google Business Profile & Photos',
    subtitleHi: 'गूगल बिज़नेस प्रोफ़ाइल और फ़ोटो',
    tipEn: 'A clear signboard photo on Google Maps helps nearby families recognize your corner in 3 seconds.',
    tipHi: 'गूगल मैप्स पर साफ़ साइनबोर्ड और बाहर की फ़ोटो होने से ग्राहक 3 सेकंड में आपकी दुकान पहचान लेते हैं।',
  },
  {
    id: 'entrance',
    spokeKey: 'seo',
    wheelKey: 'found',
    xPercent: 28,
    yPercent: 67,
    titleEn: 'Entrance & Street Visibility',
    titleHi: 'प्रवेश द्वार व सड़क पहचान',
    subtitleEn: 'Local Search & Maps Discovery',
    subtitleHi: 'लोकल सर्च और मैप्स खोज',
    tipEn: 'Mentioning your corner landmark, road name, and scooter parking lifts “near me” search visits.',
    tipHi: 'गली का लैंडमार्क, रोड का नाम और पार्किंग की जानकारी जोड़ने से “near me” सर्च विज़िट बढ़ते हैं।',
  },
  {
    id: 'ambience',
    spokeKey: 'reviews',
    wheelKey: 'chosen',
    xPercent: 72,
    yPercent: 54,
    titleEn: 'Customer Experience & Ambience',
    titleHi: 'अंदर का माहौल व ग्राहक अनुभव',
    subtitleEn: 'Reviews & Local Trust',
    subtitleHi: 'रिव्यू और स्थानीय भरोसा',
    tipEn: 'Warm interior photos paired with polite owner replies to recent Google reviews turn lookers into visitors.',
    tipHi: 'अंदर के साफ़-सुथरे माहौल की तस्वीर और हाल के रिव्यू पर आत्मीय जवाब ग्राहकों का भरोसा पक्का करते हैं।',
  },
  {
    id: 'whatsapp',
    spokeKey: 'whatsapp',
    wheelKey: 'contacted',
    xPercent: 54,
    yPercent: 73,
    titleEn: 'Quick Connect Beacon',
    titleHi: 'झटपट संपर्क डेस्क',
    subtitleEn: 'WhatsApp Front Desk',
    subtitleHi: 'व्हाट्सएप फ्रंट डेस्क',
    tipEn: 'Keep a 1-tap WhatsApp greeting with clinic/shop timings and Maps pin ready for evening walk-ins.',
    tipHi: 'दुकान के समय और मैप पिन के साथ 1-टैप व्हाट्सएप स्वागत संदेश तैयार रखें ताकि तुरंत बुकिंग मिल सके।',
  },
];

const cafeSpokesCalc = computeWheelAndRathaScores({
  gbp: 82,
  seo: 58,
  aeo: 44,
  reviews: 88,
  website: 64,
  content: 74,
  whatsapp: 79,
  social: 85,
});

export function getDemoStorefrontPresets(lang: Language): Record<DemoStorefrontPresetId, DemoStorefrontPreset> {
  const isHi = lang === 'hi';
  const disclosure = isHi
    ? 'AI-निर्मित 3D प्रीव्यू (AI-generated 3D preview) — भारत के सिंथेटिक कंटेंट नियमों के अनुरूप लेबल किया गया। गूगल के मॉडल SynthID डिजिटल वॉटरमार्क और Content Credentials (C2PA) एम्बेड करते हैं।'
    : "AI-generated 3D preview — labelled in line with India's synthetic-content labelling rules. Google's models embed SynthID digital watermarks and Content Credentials (C2PA).";

  return {
    dental: {
      id: 'dental',
      name: isHi ? 'मुस्कान डेंटल केयर' : 'Muskaan Dental Care',
      category: isHi ? 'डेंटल क्लिनिक' : 'Dental Clinic',
      locality: isHi ? 'गोमती नगर' : 'Gomti Nagar',
      city: isHi ? 'लखनऊ' : 'Lucknow',
      spokes: novCalc.spokes,
      rathaScore: novCalc.rathaScore,
      tiles: {
        daylight: {
          imageUrl: dentalDayTileImg,
          lighting: 'daylight',
          groundingFound: true,
          groundingNotice: isHi
            ? 'डेमो सैंपल: गोमती नगर (लखनऊ) कॉर्नर क्लिनिक के लिए तैयार ज़ीरो-लेटेंसी 3D स्टोरफ्रंट मैप टाइल।'
            : 'Demo sample: Zero-latency photorealistic 3D corner map tile for Muskaan Dental Care, Gomti Nagar, Lucknow.',
          sources: [],
          imageDisclosure: disclosure,
          imageAttribution: isHi
            ? 'स्रोत: मुस्कान डेंटल केयर (गोमती नगर, लखनऊ) के लिए मौलिक AI-निर्मित 3D मैप टाइल।'
            : 'Attribution: Original AI-generated isometric 3D map tile for Muskaan Dental Care, Gomti Nagar, Lucknow.',
          architecturalCues: {
            signageText: isHi ? 'MUSKAAN DENTAL CARE · गोमती नगर, लखनऊ' : 'MUSKAAN DENTAL CARE · Gomti Nagar, Lucknow',
            facadeStyle: isHi ? 'सैंडस्टोन व सफ़ेद प्लास्टर, चौड़े पारदर्शी काँच और ब्रास साइनबोर्ड' : 'Warm sandstone & plaster facade with brushed brass lettering and wide glass',
            entranceLayout: isHi ? 'गेंदे व पाम के गमलों से सजा काँच का मुख्य स्वागत द्वार' : 'Welcoming glass entry flanked by potted palms and marigold planters',
            streetElements: isHi ? 'गोमती नगर रोड कॉर्नर, पार्क स्कूटर, छायादार पेड़ और फुटपाथ' : 'Gomti Nagar Rd corner curb, parked cream scooter, shade tree & paved footpath',
            neighborhoodAtmosphere: isHi ? 'शांत, स्वच्छ और परिवार-अनुकूल कॉर्नर क्लिनिक माहौल' : 'Bright, clean, family-friendly Gomti Nagar neighbourhood corner',
            lightingSummary: isHi ? 'सुबह की सुनहरी धूप और प्राकृतिक छाया (Daylight Bustle)' : 'Soft golden morning daylight with crisp architectural shadows',
          },
        },
        evening: {
          imageUrl: dentalEveningTileImg,
          lighting: 'evening',
          groundingFound: true,
          groundingNotice: isHi
            ? 'डेमो सैंपल: शाम 8:30 बजे तक खुले क्लिनिक के लिए गर्म रोशनी वाली 3D मैप टाइल।'
            : 'Demo sample: Evening Glamour 3D map tile highlighting warm backlit signage for evening slots till 8:30 PM.',
          sources: [],
          imageDisclosure: disclosure,
          imageAttribution: isHi
            ? 'स्रोत: मुस्कान डेंटल केयर (शाम का दृश्य) के लिए मौलिक AI-निर्मित 3D मैप टाइल।'
            : 'Attribution: Original AI-generated evening 3D map tile for Muskaan Dental Care, Gomti Nagar, Lucknow.',
          architecturalCues: {
            signageText: isHi ? 'बैकलिट इंडिगो-गोल्ड MUSKAAN DENTAL CARE बोर्ड' : 'Backlit deep indigo & gold MUSKAAN DENTAL CARE signboard',
            facadeStyle: isHi ? 'शाम के समय दमकता सैंडस्टोन और अंदर से चमकता रिसेप्शन' : 'Illuminated sandstone storefront with glowing amber clinic interior',
            entranceLayout: isHi ? 'रोशनी से सजी सीढ़ियाँ, काँच का दरवाज़ा और हरे गमले' : 'Warm-lit glass double entrance with potted palms spilling light onto pavement',
            streetElements: isHi ? 'सुनहरी स्ट्रीट लैंप, कॉर्नर पार्किंग स्कूटर और शाम का शांत फुटपाथ' : 'Warm Indian streetlamps, parked scooter & evening-lit stone sidewalk',
            neighborhoodAtmosphere: isHi ? 'ऑफ़िस के बाद आने वाले परिवारों के लिए सुरक्षित व आमंत्रण भरा दृश्य' : 'Inviting, safe evening visibility for after-work family appointments',
            lightingSummary: isHi ? 'शाम की गर्म सुनहरी रोशनी और चमकता साइनबोर्ड (Evening Glamour)' : 'Evening Glamour with warm glowing lamps and amber interior spill',
          },
        },
      },
    },
    cafe: {
      id: 'cafe',
      name: isHi ? 'चाय एंड क्राफ़्ट कैफ़े' : 'Chai & Craft Café',
      category: isHi ? 'लोकल कैफ़े' : 'Specialty Café',
      locality: isHi ? 'गोमती नगर' : 'Gomti Nagar',
      city: isHi ? 'लखनऊ' : 'Lucknow',
      spokes: cafeSpokesCalc.spokes,
      rathaScore: cafeSpokesCalc.rathaScore,
      tiles: {
        daylight: {
          imageUrl: cafeDayTileImg,
          lighting: 'daylight',
          groundingFound: true,
          groundingNotice: isHi
            ? 'डेमो सैंपल: गोमती नगर कैफ़े के लिए तैयार ज़ीरो-लेटेंसी 3D स्टोरफ्रंट मैप टाइल।'
            : 'Demo sample: Zero-latency photorealistic 3D corner map tile for a Gomti Nagar specialty café.',
          sources: [],
          imageDisclosure: disclosure,
          imageAttribution: isHi
            ? 'स्रोत: चाय एंड क्राफ़्ट कैफ़े (गोमती नगर, लखनऊ) के लिए मौलिक AI-निर्मित 3D मैप टाइल।'
            : 'Attribution: Original AI-generated isometric 3D map tile for Chai & Craft Café, Gomti Nagar, Lucknow.',
          architecturalCues: {
            signageText: isHi ? 'CHAI & CRAFT CAFÉ · गोमती नगर, लखनऊ' : 'CHAI & CRAFT CAFÉ · Gomti Nagar, Lucknow',
            facadeStyle: isHi ? 'टीक लकड़ी, टेराकोटा ईंट, केसरिया-क्रीम शामियाना और ब्रास बोर्ड' : 'Warm teak wood, terracotta brick, saffron-cream awning & brass signage',
            entranceLayout: isHi ? 'बाहरी बिस्ट्रो सीटिंग, रंगीन कुशन और कुल्हड़ चाय काउंटर की झलक' : 'Outdoor wooden bistro patio seating opening into a warm kulhad chai & espresso bar',
            streetElements: isHi ? 'घना बरगद का पेड़, पार्क स्कूटर-बाइक और गोमती नगर कॉर्नर सड़क' : 'Lush banyan shade tree, parked vintage scooter & motorcycle on Gomti Nagar corner',
            neighborhoodAtmosphere: isHi ? 'दोपहर की चाय और दोस्तों के साथ बैठने का जीवंत लोकल अड्डा' : 'Lively sunlit Lucknow neighbourhood corner built for chai & conversations',
            lightingSummary: isHi ? 'खिली सुनहरी धूप और ताज़ा दिन की रौनक (Daylight Bustle)' : 'Sunlit Daylight Bustle with warm wood tones and crisp dappled shade',
          },
        },
        evening: {
          imageUrl: cafeEveningTileImg,
          lighting: 'evening',
          groundingFound: true,
          groundingNotice: isHi
            ? 'डेमो सैंपल: शाम की फ़ेयरी लाइट्स और आउटडोर सीटिंग वाला गोमती नगर कैफ़े 3D प्रीव्यू।'
            : 'Demo sample: Evening Glamour 3D map tile showing fairy lights, outdoor patio seating & glowing signage.',
          sources: [],
          imageDisclosure: disclosure,
          imageAttribution: isHi
            ? 'स्रोत: चाय एंड क्राफ़्ट कैफ़े (शाम का दृश्य) के लिए मौलिक AI-निर्मित 3D मैप टाइल।'
            : 'Attribution: Original AI-generated evening 3D map tile for Chai & Craft Café, Gomti Nagar, Lucknow.',
          architecturalCues: {
            signageText: isHi ? 'चमकता बैकलिट CHAI & CRAFT CAFÉ साइनबोर्ड' : 'Glowing backlit CHAI & CRAFT CAFÉ brass signage',
            facadeStyle: isHi ? 'लकड़ी का दो-मंज़िला फ्रंट, टेराकोटा छत और गर्म एम्बर रोशनी' : 'Warm timber façade, pitched terracotta roof & glowing amber café windows',
            entranceLayout: isHi ? 'फ़ेयरी लाइट्स के नीचे आउटडोर पैटियो टेबल और चलता-फिरता फुटपाथ' : 'String-lit outdoor patio tables and lively evening corner walkway',
            streetElements: isHi ? 'लखनऊई ऑटो-रिक्शा, स्कूटर, गोमती नगर स्ट्रीट बोर्ड और स्ट्रीट लैंप' : 'Classic auto-rickshaw, scooter, Gomti Nagar street sign & glowing lamp post',
            neighborhoodAtmosphere: isHi ? 'शाम की रौनक भरा लखनवी कैफ़े कॉर्नर' : 'Warm evening neighbourhood hangout bursting with Lucknow charm',
            lightingSummary: isHi ? 'शाम की फ़ेयरी लाइट्स और सुनहरी चमक (Evening Glamour)' : 'Evening Glamour with golden string lights and warm interior glow',
          },
        },
      },
    },
  };
}
