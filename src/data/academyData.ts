import { AcademyActionTarget, Language, WheelKey } from '../types/ratha';

export interface AcademyLesson {
  id: string;
  number: string;
  durationMin: number;
  wheelKey: WheelKey;
  title: Record<Language, string>;
  summary: Record<Language, string>;
  keyPoints: Record<Language, string[]>;
  realExample: Record<Language, string>;
  quiz: {
    question: Record<Language, string>;
    options: Record<Language, string[]>;
    correctIndex: number;
    explanation: Record<Language, string>;
  };
  doItNowLabel: Record<Language, string>;
  action: AcademyActionTarget;
}

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'lesson_gbp',
    number: '01',
    durationMin: 2,
    wheelKey: 'found',
    title: {
      en: 'What is Google Business Profile',
      hi: 'गूगल बिज़नेस प्रोफ़ाइल क्या है',
    },
    summary: {
      en: 'Your free digital shopfront on Google Search and Google Maps. When someone nearby searches for your service, this card appears before any website.',
      hi: 'गूगल सर्च और गूगल मैप्स पर आपकी मुफ़्त डिजिटल दुकान। जब कोई आस-पास आपकी सेवा खोजता है, तो सबसे पहले यही कार्ड दिखता है।',
    },
    keyPoints: {
      en: [
        'Keep your exact business name, phone number, timings, and primary category accurate so customers never hit a closed shutter.',
        'Add 2–3 real photos each month (shopfront, staff, services) — profiles with recent photos get more calls and direction taps.',
        'Post one short weekly update, offer, or event so Google knows your business is open and active right now.',
      ],
      hi: [
        'अपना सही बिज़नेस नाम, फ़ोन नंबर, खुलने का समय और मुख्य कैटेगरी हमेशा अपडेट रखें ताकि ग्राहक भटकें नहीं।',
        'हर महीने 2–3 असली फ़ोटो (दुकान, टीम, सेवाएँ) डालें — ताज़ा फ़ोटो वाली प्रोफ़ाइल पर ज़्यादा कॉल और डायरेक्शन आते हैं।',
        'हफ़्ते में एक छोटा अपडेट, ऑफर या इवेंट पोस्ट करें ताकि गूगल को पता चले कि आपका बिज़नेस सक्रिय है।',
      ],
    },
    realExample: {
      en: 'A clinic in Gomti Nagar that posts evening slot timings every Monday appears ahead of clinics whose profile has not changed in a year.',
      hi: 'गोमती नगर का जो क्लिनिक हर सोमवार शाम के स्लॉट पोस्ट करता है, वह उन क्लिनिक से ऊपर दिखता है जिनकी प्रोफ़ाइल एक साल से खाली है।',
    },
    quiz: {
      question: {
        en: 'What is the easiest weekly habit that signals Google your local business is active?',
        hi: 'कौन सी आसान साप्ताहिक आदत गूगल को बताती है कि आपका बिज़नेस सक्रिय है?',
      },
      options: {
        en: [
          'Publishing one short weekly update or offer on Google Business Profile',
          'Stuffing 20 city names into your business title',
          'Deleting and recreating your Maps listing every month',
        ],
        hi: [
          'गूगल बिज़नेस प्रोफ़ाइल पर हफ़्ते में एक छोटा अपडेट या ऑफर पोस्ट करना',
          'बिज़नेस के नाम में 20 शहरों के नाम भर देना',
          'हर महीने अपनी मैप्स लिस्टिंग हटाकर दोबारा बनाना',
        ],
      },
      correctIndex: 0,
      explanation: {
        en: 'Correct! Regular genuine posts and updated hours keep your profile fresh without breaking Google naming rules.',
        hi: 'बिल्कुल सही! नियमित असली पोस्ट और सही समय आपकी प्रोफ़ाइल को ताज़ा और भरोसेमंद रखते हैं।',
      },
    },
    doItNowLabel: {
      en: 'Do it now: Draft a weekly GBP post',
      hi: 'अभी करें: साप्ताहिक GBP पोस्ट लिखवाएँ',
    },
    action: {
      spokeKey: 'gbp',
      agentId: 'gbp',
      gbpMode: 'post',
    },
  },
  {
    id: 'lesson_reviews',
    number: '02',
    durationMin: 2,
    wheelKey: 'chosen',
    title: {
      en: 'Why reviews decide who wins',
      hi: 'रिव्यू क्यों तय करते हैं कि ग्राहक किसे चुनेंगे',
    },
    summary: {
      en: 'Before calling a clinic, salon, or shop, Indian families read the last 5 reviews and see how the owner replied — especially to unhappy customers.',
      hi: 'किसी क्लिनिक, सैलून या दुकान को कॉल करने से पहले लोग आख़िरी 5 रिव्यू पढ़ते हैं और देखते हैं कि मालिक ने कैसा जवाब दिया है।',
    },
    keyPoints: {
      en: [
        'Fresh reviews from the last 30 days build far more trust than old 5-star ratings from two years ago.',
        'Reply politely to every review — warm thanks for happy notes, and a calm, helpful offer to fix any complaint.',
        'Follow Google review policy strictly: never pay or offer discounts for reviews, and never ask only happy customers.',
      ],
      hi: [
        'पिछले 30 दिनों के ताज़ा रिव्यू दो साल पुरानी 5-स्टार रेटिंग से कहीं ज़्यादा भरोसा दिलाते हैं।',
        'हर रिव्यू का विनम्र जवाब दें — अच्छे रिव्यू पर धन्यवाद, और शिकायत पर शांति से समाधान का भरोसा।',
        'गूगल रिव्यू नीति का पालन करें: रिव्यू के बदले कभी छूट/इनाम न दें और केवल खुश ग्राहकों को अलग न छाँटें।',
      ],
    },
    realExample: {
      en: 'A calm, respectful reply to a 3-star review about waiting time often convinces the next 10 readers that the owner truly cares.',
      hi: 'इंतज़ार के समय पर आए 3-स्टार रिव्यू का विनम्र और ज़िम्मेदार जवाब पढ़कर अगले 10 नए ग्राहकों का भरोसा बढ़ जाता है।',
    },
    quiz: {
      question: {
        en: 'Which practice is allowed and builds lasting trust under Google review policy?',
        hi: 'गूगल रिव्यू नीति के अनुसार कौन सा तरीका सही है और पक्का भरोसा बनाता है?',
      },
      options: {
        en: [
          'Offer ₹100 off only if the customer leaves a 5-star review',
          'Invite all customers politely to share honest feedback, and reply to every review',
          'Ignore negative reviews so nobody notices them',
        ],
        hi: [
          'केवल 5-स्टार रिव्यू देने पर ₹100 की छूट देना',
          'सभी ग्राहकों से ईमानदार अनुभव साझा करने का अनुरोध करना और हर रिव्यू का विनम्र जवाब देना',
          'खराब रिव्यू को अनदेखा कर देना',
        ],
      },
      correctIndex: 1,
      explanation: {
        en: 'Spot on! Inviting honest feedback from everyone and replying politely follows Google policy and wins customer trust.',
        hi: 'सही जवाब! सभी से ईमानदार रिव्यू माँगना और हर रिव्यू का विनम्र उत्तर देना नीति के अनुकूल है और भरोसा बढ़ाता है।',
      },
    },
    doItNowLabel: {
      en: 'Do it now: Draft a polite review reply',
      hi: 'अभी करें: रिव्यू का विनम्र जवाब लिखवाएँ',
    },
    action: {
      spokeKey: 'reviews',
      agentId: 'gbp',
      gbpMode: 'review_reply',
    },
  },
  {
    id: 'lesson_ai_answers',
    number: '03',
    durationMin: 2,
    wheelKey: 'found',
    title: {
      en: 'How AI answers pick a business',
      hi: 'AI उत्तर किसी बिज़नेस को कैसे चुनते हैं',
    },
    summary: {
      en: 'More customers now ask Google AI Overviews and AI assistants questions like “painless root canal in Gomti Nagar with evening slots”. AI recommends businesses whose answers are clear and structured.',
      hi: 'अब ग्राहक गूगल AI और वॉइस असिस्टेंट से सीधे सवाल पूछते हैं — जैसे “गोमती नगर में शाम को खुला डेंटल क्लिनिक”। AI उन्हीं बिज़नेस का नाम लेता है जिनकी जानकारी साफ़ और स्पष्ट हो।',
    },
    keyPoints: {
      en: [
        'Write short, direct answers to the real questions customers ask in plain English or Hinglish (prices, timings, locality, specialities).',
        'Add FAQ Schema (JSON-LD) to your website so search engines and AI systems can read your questions and answers reliably.',
        'Keep your locality, services, and hours identical across Google Business Profile, your website, and WhatsApp.',
      ],
      hi: [
        'ग्राहकों के असली सवालों (फ़ीस, समय, इलाक़ा, खास सेवा) के छोटे और सीधे जवाब आसान हिंदी या हिंग्लिश में लिखें।',
        'वेबसाइट पर FAQ स्कीमा (JSON-LD) जोड़ें ताकि सर्च इंजन और AI आपके सवाल-जवाब ठीक से समझ सकें।',
        'गूगल प्रोफ़ाइल, वेबसाइट और व्हाट्सएप पर पता, समय और सेवाएँ एक जैसी रखें।',
      ],
    },
    realExample: {
      en: 'When a shop publishes 5 clear local FAQs with FAQ schema, AI search engines can quote its exact hours and services directly.',
      hi: 'जब कोई बिज़नेस 5 साफ़ स्थानीय FAQ और स्कीमा जोड़ता है, तो AI सर्च सीधे उसके सही समय और सेवाओं की जानकारी दिखा पाता है।',
    },
    quiz: {
      question: {
        en: 'What helps AI search assistants accurately recommend your business to nearby people?',
        hi: 'AI सर्च असिस्टेंट को आस-पास के लोगों को आपका बिज़नेस सुझाने में सबसे ज़्यादा क्या मदद करता है?',
      },
      options: {
        en: [
          'Clear local FAQs in natural customer language + FAQ JSON-LD schema',
          'Hiding all timings and services behind “DM for details”',
          'Posting long marketing buzzwords with no locality mentioned',
        ],
        hi: [
          'ग्राहकों की भाषा में साफ़ स्थानीय FAQ और FAQ JSON-LD स्कीमा',
          'सारी जानकारी छिपाकर केवल “DM for details” लिखना',
          'इलाक़े का नाम लिखे बिना लंबे भारी शब्द लिखना',
        ],
      },
      correctIndex: 0,
      explanation: {
        en: 'Exactly! Direct, honest FAQs paired with FAQ schema give AI answers verified facts to cite.',
        hi: 'बिलकुल सही! सीधे और सच्चे FAQ तथा JSON-LD स्कीमा AI को भरोसेमंद जानकारी देते हैं।',
      },
    },
    doItNowLabel: {
      en: 'Do it now: Generate 5 FAQs + JSON-LD',
      hi: 'अभी करें: 5 FAQ + JSON-LD बनवाएँ',
    },
    action: {
      spokeKey: 'aeo',
      agentId: 'seo_aeo_geo',
    },
  },
  {
    id: 'lesson_whatsapp',
    number: '04',
    durationMin: 2,
    wheelKey: 'contacted',
    title: {
      en: 'WhatsApp Business basics',
      hi: 'व्हाट्सएप बिज़नेस की ज़रूरी बातें',
    },
    summary: {
      en: 'In Bharat, WhatsApp is where interest turns into a booking. A 30-second reply with clear timings wins the customer before they message the next shop.',
      hi: 'भारत में व्हाट्सएप पर ही पूछताछ असली ग्राहक में बदलती है। 30 सेकंड के अंदर साफ़ समय और जानकारी भेजने से ग्राहक पक्का होता है।',
    },
    keyPoints: {
      en: [
        'Set a warm Greeting Message so every new message gets an instant welcome with your locality and hours.',
        'Save Quick Replies for the 5 questions you answer every day: fees/menu, location pin, timings, appointment booking, and parking.',
        'Keep messages short, respectful, and scannable on a small phone screen — no walls of text or spammy forwards.',
      ],
      hi: [
        'एक विनम्र स्वागत संदेश (Greeting Message) सेट करें ताकि हर नए ग्राहक को तुरंत समय और पता मिल जाए।',
        'रोज़ पूछे जाने वाले 5 सवालों (फ़ीस/रेट, लोकेशन पिन, समय, अपॉइंटमेंट, पार्किंग) के लिए क्विक रिप्लाई सेव करें।',
        'संदेश छोटे, विनम्र और फ़ोन स्क्रीन पर आसानी से पढ़े जाने वाले रखें — बेवजह लंबे फ़ॉरवर्ड न भेजें।',
      ],
    },
    realExample: {
      en: 'Saving 5 quick replies lets a busy owner or receptionist reply accurately in 2 taps even during peak evening rush.',
      hi: '5 क्विक रिप्लाई सेव होने पर व्यस्त समय में भी मालिक या स्टाफ़ सिर्फ़ 2 टैप में सटीक जवाब भेज सकता है।',
    },
    quiz: {
      question: {
        en: 'Why are saved Quick Replies so effective on WhatsApp Business?',
        hi: 'व्हाट्सएप बिज़नेस में सेव किए गए क्विक रिप्लाई (Quick Replies) इतने असरदार क्यों होते हैं?',
      },
      options: {
        en: [
          'They send automated bulk spam to unknown phone numbers',
          'They let you answer common questions in seconds with accurate timings and location',
          'They replace the need to ever speak politely to customers',
        ],
        hi: [
          'वे अनजान नंबरों पर अपने आप बल्क स्पैम भेजते हैं',
          'वे आम सवालों का सही समय और लोकेशन के साथ कुछ सेकंड में जवाब देने देते हैं',
          'वे ग्राहकों से विनम्रता से बात करने की ज़रूरत ख़त्म कर देते हैं',
        ],
      },
      correctIndex: 1,
      explanation: {
        en: 'Right! Fast, accurate answers to everyday questions stop customers from drifting to a competitor.',
        hi: 'सही! रोज़मर्रा के सवालों का तेज़ और सटीक जवाब ग्राहक को दूसरे विकल्प पर जाने से रोकता है।',
      },
    },
    doItNowLabel: {
      en: 'Do it now: Draft greeting + 5 quick replies',
      hi: 'अभी करें: स्वागत संदेश और 5 क्विक रिप्लाई बनवाएँ',
    },
    action: {
      spokeKey: 'whatsapp',
      agentId: 'whatsapp',
    },
  },
  {
    id: 'lesson_festivals',
    number: '05',
    durationMin: 2,
    wheelKey: 'contacted',
    title: {
      en: 'Festival marketing calendar',
      hi: 'त्योहार मार्केटिंग कैलेंडर',
    },
    summary: {
      en: 'Indian local demand peaks around festivals and seasons — Holi, Eid, Rakhi, Navratri, Diwali, wedding season, and school exams. Planning 10 days early beats last-minute rush.',
      hi: 'भारत में लोकल बाज़ार त्योहारों और सीज़न के साथ चलता है — होली, ईद, राखी, नवरात्रि, दिवाली, शादी और परीक्षा का समय। 10 दिन पहले तैयारी करना आख़िरी वक़्त की भागदौड़ से बेहतर है।',
    },
    keyPoints: {
      en: [
        'Pick 1 festival or local moment each month and draft your WhatsApp wish + Google post 7–10 days before the rush.',
        'Lead with warm community wishes and helpful holiday timings first, then share one clear seasonal offer or booking slot.',
        'Message only opted-in past customers once per occasion — respectful reminders bring repeat visits without annoying anyone.',
      ],
      hi: [
        'हर महीने 1 त्योहार या स्थानीय अवसर चुनें और भीड़ से 7–10 दिन पहले व्हाट्सएप शुभकामना व गूगल पोस्ट तैयार रखें।',
        'पहले सच्ची शुभकामना और छुट्टी के दिनों का समय बताएँ, फिर एक साफ़ सीज़नल ऑफर या बुकिंग स्लॉट साझा करें।',
        'केवल अपने पुराने परिचित ग्राहकों को ही एक बार विनम्र संदेश भेजें — ज़्यादा संदेश भेजकर परेशान न करें।',
      ],
    },
    realExample: {
      en: 'Sending a warm Diwali greeting with pre-festival appointment slots 10 days early fills weekday mornings before the rush begins.',
      hi: 'दिवाली से 10 दिन पहले शुभकामना और प्री-फ़ेस्टिवल स्लॉट भेजने से भीड़ शुरू होने से पहले ही सुबह के स्लॉट भर जाते हैं।',
    },
    quiz: {
      question: {
        en: 'When is the best time to prepare and send a helpful festival greeting & booking reminder?',
        hi: 'त्योहार की शुभकामना और बुकिंग रिमाइंडर तैयार करके भेजने का सबसे अच्छा समय कब है?',
      },
      options: {
        en: [
          '7–10 days ahead, with clear holiday timings and one helpful note',
          'At midnight on the festival day after customers have already finished planning',
          'Sending the same forwarded promo 5 times in one week',
        ],
        hi: [
          '7–10 दिन पहले, त्योहार के खुलने के समय और एक उपयोगी जानकारी के साथ',
          'त्योहार की आधी रात को जब ग्राहक सारी तैयारी कर चुके हों',
          'एक ही प्रमोशन संदेश हफ़्ते में 5 बार भेजना',
        ],
      },
      correctIndex: 0,
      explanation: {
        en: 'Correct! Giving families 7–10 days notice with clear holiday hours feels helpful rather than pushy.',
        hi: 'बिल्कुल सही! 7–10 दिन पहले सही समय और विनम्र संदेश देना ग्राहकों को मददगार लगता है, बोझिल नहीं।',
      },
    },
    doItNowLabel: {
      en: 'Do it now: Draft a festival broadcast',
      hi: 'अभी करें: त्योहार संदेश ड्राफ़्ट बनवाएँ',
    },
    action: {
      spokeKey: 'whatsapp',
      agentId: 'whatsapp',
      festivalHint: 'Diwali / Upcoming Festival',
    },
  },
];
