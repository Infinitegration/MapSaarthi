import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  SkipForward,
} from 'lucide-react';
import {
  BusinessProfile,
  BusinessSegment,
  Language,
  RegistrationStatus,
  RevenueBand,
  revenueBandToSegment,
} from '../types/ratha';
import { LanguageToggle } from './LanguageToggle';
import { MicAnswerButton } from './MicAnswerButton';

export interface OnboardingDraftData {
  name: string;
  category: string;
  locality: string;
  city: string;
  isRegistered: RegistrationStatus;
  registrationNumber: string;
  revenueBand: RevenueBand;
  segment: BusinessSegment;
  growthGoal12m: string;
  hasWebsite: boolean;
  websiteUrl: string;
  gbpLinkOrName: string;
  socialLinks: string;
  runsAds: boolean;
  adsDetails: string;
  bestCustomers: string;
  topCompetitors: string;
  whatMakesUsSpecial: string;
  contactChannels: string[];
  weeklyMarketingTime: string;
  brandToneWords: string[];
}

interface OnboardingFlowProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  initialBusiness: BusinessProfile | null;
  savingLang?: boolean;
  onSaveStep: (
    patch: Partial<OnboardingDraftData>,
    nextStep: number
  ) => Promise<void>;
  onComplete: (finalData: OnboardingDraftData) => Promise<void>;
  onSwitchToDemo?: () => void;
}

const TOTAL_QUESTIONS = 16;

const CATEGORY_OPTIONS = [
  { id: 'Clinic / Doctor', en: 'Clinic / Doctor', hi: 'क्लिनिक / डॉक्टर' },
  { id: 'Café / Restaurant', en: 'Café / Restaurant', hi: 'कैफ़े / रेस्टोरेंट' },
  { id: 'Hotel / Homestay', en: 'Hotel / Homestay', hi: 'होटल / होमस्टे' },
  { id: 'Salon / Spa', en: 'Salon / Spa', hi: 'सैलून / स्पा' },
  { id: 'Coaching / Institute', en: 'Coaching / Institute', hi: 'कोचिंग / संस्थान' },
  { id: 'Specialty Shop', en: 'Specialty Shop', hi: 'विशेष दुकान / शोरूम' },
];

const REVENUE_OPTIONS: Array<{
  band: RevenueBand;
  segment: BusinessSegment;
  en: string;
  hi: string;
}> = [
  { band: 'under_1Cr', segment: 'S1', en: 'Under ₹1 crore', hi: '₹1 करोड़ से कम' },
  { band: '1Cr_10Cr', segment: 'S2', en: '₹1–10 crore', hi: '₹1–10 करोड़' },
  { band: '10Cr_100Cr', segment: 'S3', en: '₹10–100 crore', hi: '₹10–100 करोड़' },
  { band: 'above_100Cr', segment: 'S4', en: 'Above ₹100 crore', hi: '₹100 करोड़ से अधिक' },
];

const CONTACT_CHANNEL_OPTIONS = [
  { id: 'calls', en: 'Phone calls', hi: 'फ़ोन कॉल' },
  { id: 'whatsapp', en: 'WhatsApp', hi: 'व्हाट्सएप' },
  { id: 'walk_in', en: 'Walk-in', hi: 'दुकान / क्लिनिक पर आकर' },
  { id: 'website', en: 'Website form', hi: 'वेबसाइट फ़ॉर्म' },
  { id: 'instagram', en: 'Instagram / Facebook DM', hi: 'इंस्टाग्राम / फ़ेसबुक मैसेज' },
];

const WEEKLY_TIME_OPTIONS = [
  { id: 'under_1h', en: 'Under 1 hour a week', hi: 'हफ़्ते में 1 घंटे से कम' },
  { id: '1_2h', en: '1–2 hours a week', hi: 'हफ़्ते में 1–2 घंटे' },
  { id: '3_5h', en: '3–5 hours a week', hi: 'हफ़्ते में 3–5 घंटे' },
  { id: '5h_plus', en: '5+ hours / have staff to help', hi: '5+ घंटे / मदद के लिए स्टाफ़ है' },
];

const BRAND_TONE_WORDS = [
  { id: 'Warm', en: 'Warm', hi: 'अपनापन भरा (Warm)' },
  { id: 'Trustworthy', en: 'Trustworthy', hi: 'भरोसेमंद (Trustworthy)' },
  { id: 'Friendly', en: 'Friendly', hi: 'मिलनसार (Friendly)' },
  { id: 'Modern', en: 'Modern', hi: 'आधुनिक (Modern)' },
  { id: 'Expert', en: 'Expert', hi: 'अनुभवी (Expert)' },
  { id: 'Honest', en: 'Honest', hi: 'ईमानदार (Honest)' },
  { id: 'Family-first', en: 'Family-first', hi: 'पारिवारिक (Family-first)' },
  { id: 'Affordable', en: 'Affordable', hi: 'किफ़ायती (Affordable)' },
  { id: 'Premium', en: 'Premium', hi: 'प्रीमियम (Premium)' },
  { id: 'Fast', en: 'Fast', hi: 'तेज़ सेवा (Fast)' },
  { id: 'Traditional', en: 'Traditional', hi: 'पारंपरिक (Traditional)' },
  { id: 'Energetic', en: 'Energetic', hi: 'ऊर्जावान (Energetic)' },
];

const REGISTRATION_OPTIONS: Array<{
  id: RegistrationStatus;
  en: string;
  hi: string;
}> = [
  { id: 'yes_gst', en: 'Yes, GST registered', hi: 'हाँ, GST पंजीकृत है' },
  { id: 'yes_udyam', en: 'Yes, Udyam (MSME) registered', hi: 'हाँ, उद्यम (MSME) पंजीकृत है' },
  { id: 'yes_both', en: 'Both GST & Udyam', hi: 'GST और उद्यम दोनों' },
  { id: 'no', en: 'Not registered yet', hi: 'अभी पंजीकृत नहीं है' },
];

function buildInitialDraft(biz: BusinessProfile | null): OnboardingDraftData {
  const band = (biz?.revenueBand || '') as RevenueBand;
  return {
    name: biz?.name || '',
    category: biz?.category || '',
    locality: biz?.locality || '',
    city: biz?.city || '',
    isRegistered: biz?.isRegistered || '',
    registrationNumber: biz?.registrationNumber || '',
    revenueBand: band,
    segment: biz?.segment || revenueBandToSegment(band),
    growthGoal12m: biz?.growthGoal12m || biz?.mainGoal || '',
    hasWebsite: biz?.hasWebsite !== undefined ? biz.hasWebsite : true,
    websiteUrl: biz?.websiteUrl || '',
    gbpLinkOrName: biz?.gbpLinkOrName || '',
    socialLinks: biz?.socialLinks || '',
    runsAds: biz?.runsAds ?? false,
    adsDetails: biz?.adsDetails || '',
    bestCustomers: biz?.bestCustomers || biz?.idealCustomer || '',
    topCompetitors: biz?.topCompetitors || '',
    whatMakesUsSpecial: biz?.whatMakesUsSpecial || '',
    contactChannels: biz?.contactChannels || [],
    weeklyMarketingTime: biz?.weeklyMarketingTime || '',
    brandToneWords: biz?.brandToneWords || [],
  };
}

export function OnboardingFlow({
  language,
  onLanguageChange,
  initialBusiness,
  savingLang,
  onSaveStep,
  onComplete,
  onSwitchToDemo,
}: OnboardingFlowProps) {
  const initialStep = Math.min(
    TOTAL_QUESTIONS - 1,
    Math.max(0, initialBusiness?.onboardingStep ?? 0)
  );
  const [stepIndex, setStepIndex] = useState<number>(initialStep);
  const [draft, setDraft] = useState<OnboardingDraftData>(() =>
    buildInitialDraft(initialBusiness)
  );
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);

  // Sync if an in-progress business loads slightly after auth mounts
  const initialBizId = initialBusiness?.id;
  useEffect(() => {
    if (initialBusiness) {
      setDraft(buildInitialDraft(initialBusiness));
      const resumeStep = Math.min(
        TOTAL_QUESTIONS - 1,
        Math.max(0, initialBusiness.onboardingStep ?? 0)
      );
      setStepIndex(resumeStep);
    }
    // Only re-hydrate when business ID changes so local typing isn't clobbered by live snapshots
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBizId]);

  const questionNum = stepIndex + 1;
  const progressPct = Math.round((questionNum / TOTAL_QUESTIONS) * 100);
  const isHi = language === 'hi';

  // Helper to split Q12 into 3 visual boxes while storing cleanly as string
  const competitorParts = draft.topCompetitors
    ? draft.topCompetitors.split('\n')
    : ['', '', ''];
  const comp1 = competitorParts[0] || '';
  const comp2 = competitorParts[1] || '';
  const comp3 = competitorParts[2] || '';

  function updateCompetitor(idx: 0 | 1 | 2, val: string) {
    const next = [comp1, comp2, comp3];
    next[idx] = val;
    setDraft((prev) => ({
      ...prev,
      topCompetitors: next.join('\n').trimEnd(),
    }));
  }

  function toggleChannel(id: string) {
    setDraft((prev) => {
      const exists = prev.contactChannels.includes(id);
      const next = exists
        ? prev.contactChannels.filter((c) => c !== id)
        : [...prev.contactChannels, id].slice(0, 8);
      return { ...prev, contactChannels: next };
    });
  }

  function toggleToneWord(id: string) {
    setDraft((prev) => {
      const exists = prev.brandToneWords.includes(id);
      if (exists) {
        return {
          ...prev,
          brandToneWords: prev.brandToneWords.filter((w) => w !== id),
        };
      }
      if (prev.brandToneWords.length >= 3) {
        return prev;
      }
      return { ...prev, brandToneWords: [...prev.brandToneWords, id] };
    });
  }

  // Smart voice transcript handler tailored to each of the 16 questions
  function applyTranscriptForStep(text: string) {
    const clean = text.trim();
    const lower = clean.toLowerCase();

    switch (stepIndex) {
      case 0: // Q1 Business name
        setDraft((p) => ({ ...p, name: clean.slice(0, 120) }));
        break;
      case 1: // Q2 Category
        {
          const matched = CATEGORY_OPTIONS.find(
            (c) =>
              lower.includes(c.en.toLowerCase().split('/')[0].trim()) ||
              lower.includes(c.hi.split('/')[0].trim())
          );
          setDraft((p) => ({
            ...p,
            category: matched ? matched.id : clean.slice(0, 60),
          }));
        }
        break;
      case 2: // Q3 City and locality
        {
          const parts = clean
            .split(/,| in | में /i)
            .map((s) => s.trim())
            .filter(Boolean);
          if (parts.length >= 2) {
            setDraft((p) => ({
              ...p,
              locality: parts[0].slice(0, 100),
              city: parts[parts.length - 1].slice(0, 80),
            }));
          } else {
            setDraft((p) => ({
              ...p,
              locality: p.locality ? p.locality : clean.slice(0, 100),
              city: p.locality ? clean.slice(0, 80) : p.city,
            }));
          }
        }
        break;
      case 3: // Q4 Registered business
        {
          let reg: RegistrationStatus = draft.isRegistered;
          if ((lower.includes('gst') && lower.includes('udyam')) || lower.includes('both') || lower.includes('दोनों')) {
            reg = 'yes_both';
          } else if (lower.includes('gst') || lower.includes('जीएसटी')) {
            reg = 'yes_gst';
          } else if (lower.includes('udyam') || lower.includes('msme') || lower.includes('उद्यम')) {
            reg = 'yes_udyam';
          } else if (lower.includes('no') || lower.includes('not') || lower.includes('नहीं')) {
            reg = 'no';
          }
          const codeMatch = clean.match(/[0-9A-Z-]{8,20}/i);
          setDraft((p) => ({
            ...p,
            isRegistered: reg || 'yes_gst',
            registrationNumber: codeMatch ? codeMatch[0].toUpperCase() : p.registrationNumber,
          }));
        }
        break;
      case 4: // Q5 Revenue band -> S1/S2/S3/S4
        {
          let band: RevenueBand = draft.revenueBand;
          if (lower.includes('above 100') || lower.includes('over 100') || lower.includes('100 करोड़ से अधिक') || lower.includes('सौ करोड़ से ज्यादा')) {
            band = 'above_100Cr';
          } else if (lower.includes('10') && lower.includes('100')) {
            band = '10Cr_100Cr';
          } else if (lower.includes('under 1') || lower.includes('below 1') || lower.includes('less than 1') || lower.includes('lakh') || lower.includes('लाख') || lower.includes('कम')) {
            band = 'under_1Cr';
          } else if (lower.includes('1') || lower.includes('2') || lower.includes('5') || lower.includes('10') || lower.includes('करोड़')) {
            band = '1Cr_10Cr';
          }
          if (band) {
            setDraft((p) => ({
              ...p,
              revenueBand: band,
              segment: revenueBandToSegment(band),
            }));
          }
        }
        break;
      case 5: // Q6 Growth goal 12 months
        setDraft((p) => ({
          ...p,
          growthGoal12m: p.growthGoal12m ? `${p.growthGoal12m} ${clean}`.slice(0, 400) : clean.slice(0, 400),
        }));
        break;
      case 6: // Q7 Website link or I don't have one
        if (lower.includes("don't have") || lower.includes('no website') || lower.includes('नहीं है') || lower.includes('कोई वेबसाइट नहीं')) {
          setDraft((p) => ({ ...p, hasWebsite: false, websiteUrl: '' }));
        } else {
          setDraft((p) => ({ ...p, hasWebsite: true, websiteUrl: clean.replace(/\s+/g, '').slice(0, 240) }));
        }
        break;
      case 7: // Q8 GBP link or name
        setDraft((p) => ({ ...p, gbpLinkOrName: clean.slice(0, 240) }));
        break;
      case 8: // Q9 Social links
        setDraft((p) => ({
          ...p,
          socialLinks: p.socialLinks ? `${p.socialLinks}\n${clean}`.slice(0, 400) : clean.slice(0, 400),
        }));
        break;
      case 9: // Q10 Ads
        {
          const saysNo =
            lower === 'no' ||
            lower.startsWith('no ') ||
            lower.includes("don't run") ||
            lower.includes('नहीं चलाते') ||
            lower === 'नहीं';
          setDraft((p) => ({
            ...p,
            runsAds: !saysNo,
            adsDetails: saysNo ? '' : clean.slice(0, 300),
          }));
        }
        break;
      case 10: // Q11 Best customers
        setDraft((p) => ({
          ...p,
          bestCustomers: p.bestCustomers ? `${p.bestCustomers} ${clean}`.slice(0, 400) : clean.slice(0, 400),
        }));
        break;
      case 11: // Q12 Top 3 competitors
        {
          const items = clean
            .split(/,| and | और |\n/i)
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 3);
          setDraft((p) => ({ ...p, topCompetitors: items.join('\n').slice(0, 300) }));
        }
        break;
      case 12: // Q13 What makes you different
        setDraft((p) => ({
          ...p,
          whatMakesUsSpecial: p.whatMakesUsSpecial
            ? `${p.whatMakesUsSpecial} ${clean}`.slice(0, 400)
            : clean.slice(0, 400),
        }));
        break;
      case 13: // Q14 Contact channels
        {
          const detected = new Set(draft.contactChannels);
          if (lower.includes('call') || lower.includes('phone') || lower.includes('कॉल') || lower.includes('फ़ोन')) detected.add('calls');
          if (lower.includes('whatsapp') || lower.includes('व्हाट्सएप')) detected.add('whatsapp');
          if (lower.includes('walk') || lower.includes('visit') || lower.includes('दुकान') || lower.includes('आकर')) detected.add('walk_in');
          if (lower.includes('web') || lower.includes('वेबसाइट')) detected.add('website');
          if (lower.includes('insta') || lower.includes('facebook') || lower.includes('इंस्टा')) detected.add('instagram');
          setDraft((p) => ({ ...p, contactChannels: Array.from(detected).slice(0, 8) }));
        }
        break;
      case 14: // Q15 Weekly marketing time
        {
          let choice = draft.weeklyMarketingTime;
          if (lower.includes('less than 1') || lower.includes('under 1') || lower.includes('half') || lower.includes('आधा') || lower.includes('कम')) {
            choice = 'under_1h';
          } else if (lower.includes('1') || lower.includes('2') || lower.includes('एक') || lower.includes('दो')) {
            choice = '1_2h';
          } else if (lower.includes('3') || lower.includes('4') || lower.includes('तीन') || lower.includes('चार')) {
            choice = '3_5h';
          } else if (lower.includes('5') || lower.includes('staff') || lower.includes('team') || lower.includes('पाँच')) {
            choice = '5h_plus';
          }
          setDraft((p) => ({ ...p, weeklyMarketingTime: choice || clean.slice(0, 80) }));
        }
        break;
      case 15: // Q16 Brand tone words (pick up to 3)
        {
          const matched = BRAND_TONE_WORDS.filter(
            (w) =>
              lower.includes(w.id.toLowerCase()) ||
              lower.includes(w.hi.split('(')[0].trim().toLowerCase())
          ).map((w) => w.id);
          if (matched.length > 0) {
            const combined = Array.from(new Set([...draft.brandToneWords, ...matched])).slice(0, 3);
            setDraft((p) => ({ ...p, brandToneWords: combined }));
          }
        }
        break;
    }
  }

  function currentQuestionPatch(): Partial<OnboardingDraftData> {
    switch (stepIndex) {
      case 0:
        return { name: draft.name };
      case 1:
        return { category: draft.category };
      case 2:
        return { locality: draft.locality, city: draft.city };
      case 3:
        return { isRegistered: draft.isRegistered, registrationNumber: draft.registrationNumber };
      case 4:
        return { revenueBand: draft.revenueBand, segment: draft.segment };
      case 5:
        return { growthGoal12m: draft.growthGoal12m };
      case 6:
        return { hasWebsite: draft.hasWebsite, websiteUrl: draft.hasWebsite ? draft.websiteUrl : '' };
      case 7:
        return { gbpLinkOrName: draft.gbpLinkOrName };
      case 8:
        return { socialLinks: draft.socialLinks };
      case 9:
        return { runsAds: draft.runsAds, adsDetails: draft.runsAds ? draft.adsDetails : '' };
      case 10:
        return { bestCustomers: draft.bestCustomers };
      case 11:
        return { topCompetitors: draft.topCompetitors };
      case 12:
        return { whatMakesUsSpecial: draft.whatMakesUsSpecial };
      case 13:
        return { contactChannels: draft.contactChannels };
      case 14:
        return { weeklyMarketingTime: draft.weeklyMarketingTime };
      case 15:
        return { brandToneWords: draft.brandToneWords };
      default:
        return {};
    }
  }

  async function goToStep(targetIndex: number, persistCurrent: boolean) {
    setError(null);
    setSaving(true);
    try {
      if (persistCurrent) {
        await onSaveStep(currentQuestionPatch(), targetIndex);
      } else {
        await onSaveStep({}, targetIndex);
      }
      setSaveNote('saved');
      setStepIndex(targetIndex);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isHi
          ? 'जवाब सहेजने में दिक्कत आई। कृपया दोबारा प्रयास करें।'
          : 'Could not save your progress. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleNext() {
    if (stepIndex >= TOTAL_QUESTIONS - 1) {
      setError(null);
      setSaving(true);
      try {
        await onComplete(draft);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isHi
            ? 'ऑनबोर्डिंग पूरी करने में समस्या आई।'
            : 'Could not finish onboarding right now.'
        );
      } finally {
        setSaving(false);
      }
      return;
    }
    await goToStep(stepIndex + 1, true);
  }

  async function handleSkip() {
    if (stepIndex >= TOTAL_QUESTIONS - 1) {
      await handleNext();
      return;
    }
    await goToStep(stepIndex + 1, false);
  }

  async function handleBack() {
    if (stepIndex <= 0) return;
    await goToStep(stepIndex - 1, true);
  }

  const questionTitles: Array<{ titleEn: string; titleHi: string; hintEn: string; hintHi: string }> = [
    {
      titleEn: 'What is your business name?',
      titleHi: 'आपके बिज़नेस का नाम क्या है?',
      hintEn: 'Use the name customers see on your signboard or Google Maps.',
      hintHi: 'वही नाम लिखें या बोलें जो आपके बोर्ड या गूगल मैप्स पर लिखा है।',
    },
    {
      titleEn: 'What type of business do you run?',
      titleHi: 'आप किस प्रकार का बिज़नेस चलाते हैं?',
      hintEn: 'Pick the closest fit or type/speak your own.',
      hintHi: 'नीचे से चुनें या अपना बिज़नेस टाइप करें या बोलें।',
    },
    {
      titleEn: 'Which city and locality are you in?',
      titleHi: 'आप किस शहर और इलाके में हैं?',
      hintEn: 'Local customers search by neighbourhood name first.',
      hintHi: 'आस-पास के ग्राहक सबसे पहले मोहल्ले या इलाके के नाम से खोजते हैं।',
    },
    {
      titleEn: 'Is your business registered? (GST / Udyam)',
      titleHi: 'क्या आपका बिज़नेस पंजीकृत है? (GST / उद्यम)',
      hintEn: 'Completely optional — skip if you prefer not to share now.',
      hintHi: 'यह पूरी तरह वैकल्पिक है — आप चाहें तो इसे छोड़ (Skip) सकते हैं।',
    },
    {
      titleEn: 'What is your approximate annual revenue?',
      titleHi: 'आपका सालाना टर्नओवर लगभग कितना है?',
      hintEn: 'Helps us tailor MapSaarthi advice to your business stage.',
      hintHi: 'इससे हम आपके बिज़नेस के स्तर के अनुसार सही सुझाव दे पाते हैं।',
    },
    {
      titleEn: 'What is your growth goal for the next 12 months?',
      titleHi: 'अगले 12 महीनों के लिए आपका मुख्य लक्ष्य क्या है?',
      hintEn: 'In plain words — e.g. more daily walk-ins, steady bookings, or a second branch.',
      hintHi: 'सरल शब्दों में बताएँ — जैसे रोज़ ज़्यादा ग्राहक, नियमित बुकिंग या नई शाखा।',
    },
    {
      titleEn: 'Do you have a website link?',
      titleHi: 'क्या आपकी कोई वेबसाइट है?',
      hintEn: 'Share your link, or tap "I don’t have one" — many thriving local businesses don’t yet.',
      hintHi: 'लिंक डालें या "मेरी वेबसाइट नहीं है" चुनें — कोई चिंता की बात नहीं।',
    },
    {
      titleEn: 'Your Google Business Profile link or exact name on Maps',
      titleHi: 'आपका गूगल बिज़नेस प्रोफ़ाइल लिंक या मैप्स पर सही नाम',
      hintEn: 'Paste the Maps link or just tell us how people search for you on Google Maps.',
      hintHi: 'गूगल मैप्स का लिंक डालें या वही नाम लिखें जिससे लोग मैप्स पर आपको खोजते हैं।',
    },
    {
      titleEn: 'Share your Instagram, Facebook, or YouTube links',
      titleHi: 'अपने इंस्टाग्राम, फ़ेसबुक या यूट्यूब के लिंक या नाम बताएँ',
      hintEn: 'Handles or links are both fine — leave blank or skip if you aren’t on them yet.',
      hintHi: 'हैंडल या लिंक दोनों चलेंगे — अगर अभी नहीं हैं तो छोड़ (Skip) सकते हैं।',
    },
    {
      titleEn: 'Do you run ads? Where, and roughly how much per month?',
      titleHi: 'क्या आप विज्ञापन (Ads) चलाते हैं? कहाँ और महीने में लगभग कितना खर्च?',
      hintEn: 'e.g., Boosted Instagram posts ₹3,000/month, Google Ads, Justdial, or none.',
      hintHi: 'जैसे: इंस्टाग्राम बूस्ट ₹3,000/माह, गूगल ऐड्स, जस्टडायल या अभी नहीं।',
    },
    {
      titleEn: 'Who are your best customers?',
      titleHi: 'आपके सबसे अच्छे ग्राहक कौन हैं?',
      hintEn: 'Think of the people who return often and recommend you to family and friends.',
      hintHi: 'उन लोगों के बारे में सोचें जो बार-बार आते हैं और दूसरों को भी आपका नाम बताते हैं।',
    },
    {
      titleEn: 'Who are your top 3 local competitors?',
      titleHi: 'आपके इलाके के 3 प्रमुख प्रतिस्पर्धी (Competitors) कौन हैं?',
      hintEn: 'Nearby shops, clinics, or brands customers often compare you with.',
      hintHi: 'आस-पास की वे दुकानें या क्लिनिक जिनसे ग्राहक आपकी तुलना करते हैं।',
    },
    {
      titleEn: 'What makes you different from them?',
      titleHi: 'आपको उनसे अलग और खास क्या बनाता है?',
      hintEn: 'Your real edge — warmth, quality, timings, honesty, or years of experience.',
      hintHi: 'आपकी असली ताकत — व्यवहार, गुणवत्ता, समय, ईमानदारी या अनुभव।',
    },
    {
      titleEn: 'How do customers contact you now?',
      titleHi: 'ग्राहक अभी आपसे कैसे संपर्क करते हैं?',
      hintEn: 'Pick all the ways customers usually reach you.',
      hintHi: 'वे सभी तरीके चुनें जिनसे ग्राहक अभी आपसे जुड़ते हैं।',
    },
    {
      titleEn: 'How much time can you give marketing each week?',
      titleHi: 'आप हर हफ़्ते मार्केटिंग को कितना समय दे सकते हैं?',
      hintEn: 'Be realistic — even 30 minutes a week is enough with MapSaarthi drafts.',
      hintHi: 'व्यावहारिक समय चुनें — MapSaarthi के साथ हफ़्ते में 30 मिनट भी काफ़ी हैं।',
    },
    {
      titleEn: 'Pick 3 words that match your brand’s tone',
      titleHi: 'अपने बिज़नेस के अंदाज़ से मेल खाते 3 शब्द चुनें',
      hintEn: 'AI helpers will write every reply and WhatsApp draft in this voice.',
      hintHi: 'एआई सहायक हर रिव्यू जवाब और व्हाट्सएप ड्राफ़्ट इसी अंदाज़ में लिखेंगे।',
    },
  ];

  const currentQ = questionTitles[stepIndex];
  const isS3OrS4 = draft.segment === 'S3' || draft.segment === 'S4';

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex flex-col">
      {/* Compact Sticky Header with Progress Bar & EN/HI Toggle */}
      <header className="sticky top-0 z-30 bg-[#F6F1E7]/95 backdrop-blur-md border-b border-[#E4DAC9]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 min-h-[3.5rem] py-1.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-lg font-bold text-[#1C2541] whitespace-nowrap shrink-0">
              MapSaarthi
            </span>
            <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
            <span className="text-xs font-semibold text-[#5E6882] tabular-nums whitespace-nowrap">
              {isHi
                ? `प्रश्न ${questionNum} / ${TOTAL_QUESTIONS}`
                : `Question ${questionNum} of ${TOTAL_QUESTIONS}`}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onSwitchToDemo && (
              <button
                type="button"
                onClick={onSwitchToDemo}
                className="hidden sm:inline-flex min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#434E6B] hover:bg-[#EFE8DA] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isHi ? 'डेमो देखें' : 'Try demo'}
              </button>
            )}
            <LanguageToggle
              language={language}
              onChange={onLanguageChange}
              saving={savingLang}
            />
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="w-full h-1.5 bg-[#EFE8DA]">
          <div
            className="h-full bg-[#C2590A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
            role="progressbar"
            aria-valuenow={questionNum}
            aria-valuemin={1}
            aria-valuemax={TOTAL_QUESTIONS}
          />
        </div>
      </header>

      {/* Main Single-Question Stage */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-between">
        <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Quiet progress + auto-save confirmation */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#5E6882]">
            <span className="font-semibold text-[#C2590A] tabular-nums">
              {progressPct}% {isHi ? 'पूरा' : 'complete'}
            </span>
            {saveNote === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[#0F766E] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {isHi ? 'प्रगति सहेजी गई' : 'Progress saved'}
              </span>
            )}
          </div>

          {/* Question Heading & Plain Hint */}
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541] leading-snug text-balance">
              {isHi ? currentQ.titleHi : currentQ.titleEn}
            </h1>
            <p className="text-sm sm:text-base text-[#434E6B] leading-relaxed">
              {isHi ? currentQ.hintHi : currentQ.hintEn}
            </p>
          </div>

          {/* Voice Mic Button (Available on EVERY single question) */}
          <div className="pt-1">
            <MicAnswerButton
              key={stepIndex}
              language={language}
              questionContext={currentQ.titleEn}
              onTranscript={applyTranscriptForStep}
            />
          </div>

          {/* Question-Specific Friendly Input Area */}
          <div className="pt-1 space-y-4">
            {/* Q1: Business name */}
            {stepIndex === 0 && (
              <input
                type="text"
                autoFocus
                maxLength={120}
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder={isHi ? 'जैसे: मुस्कान डेंटल केयर' : 'e.g., Muskaan Dental Care'}
                className="w-full min-h-[52px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] placeholder:text-[#6B748C] focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q2: Category */}
            {stepIndex === 1 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const selected = draft.category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, category: opt.id }))}
                        className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                          selected
                            ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                            : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                        }`}
                      >
                        <span>{isHi ? opt.hi : opt.en}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.category}
                  onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                  placeholder={isHi ? 'या अपना बिज़नेस प्रकार लिखें...' : 'Or type your exact category...'}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                />
              </div>
            )}

            {/* Q3: City and locality */}
            {stepIndex === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'इलाका / मोहल्ला' : 'Locality / Area'}
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={draft.locality}
                    onChange={(e) => setDraft((p) => ({ ...p, locality: e.target.value }))}
                    placeholder={isHi ? 'जैसे: गोमती नगर' : 'e.g., Gomti Nagar'}
                    className="w-full min-h-[50px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {isHi ? 'शहर / कस्बा' : 'City / Town'}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.city}
                    onChange={(e) => setDraft((p) => ({ ...p, city: e.target.value }))}
                    placeholder={isHi ? 'जैसे: लखनऊ' : 'e.g., Lucknow'}
                    className="w-full min-h-[50px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                  />
                </label>
              </div>
            )}

            {/* Q4: Registered business (GST / Udyam optional) */}
            {stepIndex === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {REGISTRATION_OPTIONS.map((opt) => {
                    const selected = draft.isRegistered === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, isRegistered: opt.id }))}
                        className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                          selected
                            ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                            : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                        }`}
                      >
                        <span>{isHi ? opt.hi : opt.en}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {draft.isRegistered && draft.isRegistered !== 'no' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#1C2541]">
                      {isHi ? 'GST या उद्यम नंबर (वैकल्पिक)' : 'GST or Udyam number (optional)'}
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={draft.registrationNumber}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, registrationNumber: e.target.value }))
                      }
                      placeholder={isHi ? 'वैकल्पिक — चाहें तो खाली छोड़ें' : 'Optional — leave blank if you like'}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                    />
                  </label>
                )}
              </div>
            )}

            {/* Q5: Revenue band -> S1/S2/S3/S4 + polite S3/S4 message */}
            {stepIndex === 4 && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {REVENUE_OPTIONS.map((opt) => {
                    const selected = draft.revenueBand === opt.band;
                    return (
                      <button
                        key={opt.band}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            revenueBand: opt.band,
                            segment: opt.segment,
                          }))
                        }
                        className={`min-h-[56px] px-4 py-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          selected
                            ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                            : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                        }`}
                      >
                        <div>
                          <span className="block text-sm font-semibold">
                            {isHi ? opt.hi : opt.en}
                          </span>
                          <span
                            className={`text-xs ${
                              selected ? 'text-[#F5AD3B]' : 'text-[#5E6882]'
                            }`}
                          >
                            {isHi ? `सेगमेंट ${opt.segment}` : `Segment ${opt.segment}`}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {isS3OrS4 && (
                  <div
                    role="status"
                    className="p-4 rounded-xl bg-[#EFE8DA] border border-[#CFC1AA] flex items-start gap-3"
                  >
                    <Info className="w-5 h-5 text-[#C2590A] shrink-0 mt-0.5" />
                    <div className="space-y-1 text-sm text-[#1C2541]">
                      <p className="font-semibold">
                        {isHi
                          ? 'हम अभी छोटे लोकल बिज़नेस से शुरुआत कर रहे हैं'
                          : 'We’re starting with smaller local businesses'}
                      </p>
                      <p className="text-[#434E6B] leading-relaxed">
                        {isHi
                          ? 'MapSaarthi अभी मुख्य रूप से ₹10 करोड़ से कम टर्नओवर वाले बिज़नेस (S1 और S2) के लिए तैयार किया जा रहा है। फिर भी आपका स्वागत है — आप आगे बढ़कर पूरा अनुभव देख सकते हैं!'
                          : 'MapSaarthi is currently built first for smaller Indian businesses under ₹10 crore (S1 and S2). You’re still very welcome to continue and explore everything!'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Q6: Growth goal for next 12 months */}
            {stepIndex === 5 && (
              <textarea
                rows={4}
                maxLength={400}
                value={draft.growthGoal12m}
                onChange={(e) => setDraft((p) => ({ ...p, growthGoal12m: e.target.value }))}
                placeholder={
                  isHi
                    ? 'जैसे: अगले एक साल में हर महीने 30% ज़्यादा लोकल ग्राहक और व्हाट्सएप बुकिंग।'
                    : 'e.g., Double monthly WhatsApp enquiries from nearby families and open a second chair.'
                }
                className="w-full p-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] leading-relaxed focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q7: Website link or I don't have one */}
            {stepIndex === 6 && (
              <div className="space-y-3.5">
                <input
                  type="text"
                  disabled={!draft.hasWebsite}
                  maxLength={240}
                  value={draft.hasWebsite ? draft.websiteUrl : ''}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, hasWebsite: true, websiteUrl: e.target.value }))
                  }
                  placeholder="https://yourbusiness.in"
                  className="w-full min-h-[52px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] disabled:opacity-50 focus:outline-none focus:border-[#C2590A]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      hasWebsite: !p.hasWebsite,
                      websiteUrl: p.hasWebsite ? '' : p.websiteUrl,
                    }))
                  }
                  className={`w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    !draft.hasWebsite
                      ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                      : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                  }`}
                >
                  {!draft.hasWebsite && <Check className="w-4 h-4 shrink-0" />}
                  <span>{isHi ? 'मेरी वेबसाइट नहीं है' : 'I don’t have one'}</span>
                </button>
              </div>
            )}

            {/* Q8: Google Business Profile link or exact name on Maps */}
            {stepIndex === 7 && (
              <input
                type="text"
                maxLength={240}
                value={draft.gbpLinkOrName}
                onChange={(e) => setDraft((p) => ({ ...p, gbpLinkOrName: e.target.value }))}
                placeholder={
                  isHi
                    ? 'जैसे: Muskaan Dental Care, Gomti Nagar या Maps लिंक'
                    : 'e.g., Muskaan Dental Care, Gomti Nagar or maps.app.goo.gl/...'
                }
                className="w-full min-h-[52px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q9: Instagram / Facebook / YouTube links */}
            {stepIndex === 8 && (
              <textarea
                rows={3}
                maxLength={400}
                value={draft.socialLinks}
                onChange={(e) => setDraft((p) => ({ ...p, socialLinks: e.target.value }))}
                placeholder={
                  isHi
                    ? 'जैसे: Instagram @muskaandental_lko, Facebook /muskaandental, YouTube ...'
                    : 'e.g., Instagram @muskaandental_lko, Facebook page, YouTube channel'
                }
                className="w-full p-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] leading-relaxed focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q10: Do you run ads? Where and roughly how much per month? */}
            {stepIndex === 9 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, runsAds: true }))}
                    className={`min-h-[48px] px-4 py-3 rounded-xl border text-sm font-semibold cursor-pointer ${
                      draft.runsAds
                        ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                        : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                    }`}
                  >
                    {isHi ? 'हाँ, विज्ञापन चलाते हैं' : 'Yes, we run ads'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, runsAds: false, adsDetails: '' }))}
                    className={`min-h-[48px] px-4 py-3 rounded-xl border text-sm font-semibold cursor-pointer ${
                      !draft.runsAds
                        ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                        : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                    }`}
                  >
                    {isHi ? 'नहीं, अभी नहीं' : 'No, not right now'}
                  </button>
                </div>

                {draft.runsAds && (
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={draft.adsDetails}
                    onChange={(e) => setDraft((p) => ({ ...p, adsDetails: e.target.value }))}
                    placeholder={
                      isHi
                        ? 'कहाँ (गूगल, इंस्टाग्राम, जस्टडायल) और महीने में लगभग कितने रुपये?'
                        : 'Where (Google, Instagram, Justdial) and roughly how much ₹ per month?'
                    }
                    className="w-full p-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-sm text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                  />
                )}
              </div>
            )}

            {/* Q11: Who are your best customers? */}
            {stepIndex === 10 && (
              <textarea
                rows={4}
                maxLength={400}
                value={draft.bestCustomers}
                onChange={(e) => setDraft((p) => ({ ...p, bestCustomers: e.target.value }))}
                placeholder={
                  isHi
                    ? 'जैसे: गोमती नगर के परिवार, कामकाजी माता-पिता और वरिष्ठ नागरिक।'
                    : 'e.g., Working families in Gomti Nagar, nearby college students, and senior residents.'
                }
                className="w-full p-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] leading-relaxed focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q12: Your top 3 competitors */}
            {stepIndex === 11 && (
              <div className="space-y-3">
                {([0, 1, 2] as const).map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={95}
                    value={idx === 0 ? comp1 : idx === 1 ? comp2 : comp3}
                    onChange={(e) => updateCompetitor(idx, e.target.value)}
                    placeholder={
                      isHi ? `प्रतिस्पर्धी ${idx + 1} का नाम` : `Competitor ${idx + 1}`
                    }
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-sm text-[#1C2541] focus:outline-none focus:border-[#C2590A]"
                  />
                ))}
              </div>
            )}

            {/* Q13: What makes you different? */}
            {stepIndex === 12 && (
              <textarea
                rows={4}
                maxLength={400}
                value={draft.whatMakesUsSpecial}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, whatMakesUsSpecial: e.target.value }))
                }
                placeholder={
                  isHi
                    ? 'जैसे: साफ़ फ़ीस, कम प्रतीक्षा समय, और शाम 8:30 बजे तक सेवा।'
                    : 'e.g., Transparent pricing, gentle care, and evening slots open till 8:30 PM.'
                }
                className="w-full p-4 rounded-xl bg-[#F6F1E7] border border-[#CFC1AA] text-base text-[#1C2541] leading-relaxed focus:outline-none focus:border-[#C2590A]"
              />
            )}

            {/* Q14: How do customers contact you now? */}
            {stepIndex === 13 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CONTACT_CHANNEL_OPTIONS.map((opt) => {
                  const active = draft.contactChannels.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleChannel(opt.id)}
                      className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                          : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                      }`}
                    >
                      <span>{isHi ? opt.hi : opt.en}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Q15: Weekly marketing time */}
            {stepIndex === 14 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WEEKLY_TIME_OPTIONS.map((opt) => {
                  const selected = draft.weeklyMarketingTime === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, weeklyMarketingTime: opt.id }))}
                      className={`min-h-[52px] px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                        selected
                          ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                          : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                      }`}
                    >
                      <span>{isHi ? opt.hi : opt.en}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Q16: Brand tone: pick 3 words from a list */}
            {stepIndex === 15 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#C2590A] tabular-nums">
                  {isHi
                    ? `${draft.brandToneWords.length} / 3 शब्द चुने गए`
                    : `${draft.brandToneWords.length} of 3 words selected`}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {BRAND_TONE_WORDS.map((word) => {
                    const selected = draft.brandToneWords.includes(word.id);
                    const disabled = !selected && draft.brandToneWords.length >= 3;
                    return (
                      <button
                        key={word.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleToneWord(word.id)}
                        className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold transition-colors flex items-center justify-between gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          selected
                            ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                            : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                        }`}
                      >
                        <span className="truncate">{isHi ? word.hi : word.en}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FBECE8] border border-[#B8432E]/25 text-sm text-[#B8432E]"
            >
              {error}
            </div>
          )}

          {/* Bottom Controls: Back, Skip, and Continue/Finish on EVERY screen */}
          <div className="pt-5 border-t border-[#EFE8DA] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={stepIndex === 0 || saving}
                onClick={handleBack}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isHi ? 'पीछे' : 'Back'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleSkip}
                className="min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#5E6882] hover:bg-[#EFE8DA] hover:text-[#1C2541] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>{isHi ? 'छोड़ें' : 'Skip'}</span>
                <SkipForward className="w-4 h-4 shrink-0" />
              </button>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleNext}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] active:scale-[0.99] transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 ml-auto"
            >
              <span>
                {saving
                  ? isHi
                    ? 'सहेजा जा रहा है...'
                    : 'Saving...'
                  : stepIndex === TOTAL_QUESTIONS - 1
                  ? isHi
                    ? 'पूरा करें और रथ देखें'
                    : 'Finish & see my Ratha'
                  : isHi
                  ? 'आगे बढ़ें'
                  : 'Next'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
