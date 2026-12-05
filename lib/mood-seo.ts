/**
 * Search-facing copy for the mood pages, keyed by mood id.
 *
 * Mood pages are the product's front door for search — people arrive typing
 * how they feel ("bhagavad gita verses for anxiety"). Titles used to be
 * assembled from the label ("Feeling feeling like a failure") and
 * descriptions from raw tag slugs. This is hand-written instead, and lives
 * apart from lib/moods-data.ts because moods are served from the database in
 * production, and because that file sits behind the retrieval eval gate.
 *
 * `pathId` links the matching 7-day path; `care` adds the helplines link for
 * moods where someone may be struggling.
 *
 * The Hindi twin (/hi/mood/<id>) is searched in Hindi ("चिंता के लिए गीता
 * के श्लोक"), so its title and description are written for it, not
 * translated from the English line by line. The Hindi title doubles as the
 * Hindi page's H1.
 */
export type MoodSeo = {
  title: string;
  description: string;
  titleHi: string;
  descriptionHi: string;
  /** Visible H1, phrased the way the page is searched for. */
  heading: string;
  pathId?: string;
  care?: boolean;
};

export const MOOD_SEO: Readonly<Record<string, MoodSeo>> = {
  anxious: {
    title: "Bhagavad Gita verses for anxiety",
    titleHi: "चिंता के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for anxiety",
    description:
      "Bhagavad Gita verses for anxiety and fear: on steadying a restless mind and acting without clinging to outcomes, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "चिंता और भय के लिए भगवद्गीता के श्लोक: बेचैन मन को स्थिर करने और परिणाम की आसक्ति छोड़कर कर्म करने पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "anxiety-7",
    care: true,
  },
  sad: {
    title: "Bhagavad Gita verses for when you feel sad",
    titleHi: "उदासी के समय भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for sadness",
    description:
      "Bhagavad Gita verses for sadness, loss and loneliness, and for finding contentment again, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "उदासी, खोने के दुख और अकेलेपन के लिए भगवद्गीता के श्लोक, और फिर से संतोष पाने की राह, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "grief-7",
    care: true,
  },
  angry: {
    title: "Bhagavad Gita verses on anger",
    titleHi: "क्रोध पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on anger",
    description:
      "What the Bhagavad Gita says about anger: where it comes from, how it clouds judgement and how to master the mind, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "क्रोध के बारे में भगवद्गीता क्या कहती है: यह कहाँ से उपजता है, विवेक को कैसे ढक लेता है और मन को कैसे साधें, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "relationships-7",
  },
  confused: {
    title: "Bhagavad Gita verses for confusion and doubt",
    titleHi: "उलझन और संशय के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for confusion",
    description:
      "Bhagavad Gita verses for confusion and doubt: on duty, purpose and seeing clearly, as Arjuna did at Kurukshetra, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "उलझन और संशय के लिए भगवद्गीता के श्लोक: कर्तव्य, उद्देश्य और साफ़ देखने पर, जैसे कुरुक्षेत्र में अर्जुन ने सीखा, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "purpose-7",
  },
  grieving: {
    title: "Bhagavad Gita verses for grief and loss",
    titleHi: "शोक और वियोग के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for grief",
    description:
      "Bhagavad Gita verses for grief and the death of a loved one: on impermanence, the undying self and equanimity, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "शोक और किसी प्रियजन के जाने पर भगवद्गीता के श्लोक: अनित्यता, अमर आत्मा और समभाव पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "grief-7",
    care: true,
  },
  lonely: {
    title: "Bhagavad Gita verses for loneliness",
    titleHi: "अकेलेपन के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for loneliness",
    description:
      "Bhagavad Gita verses for loneliness: on devotion, belonging and purpose when you feel alone, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "अकेलेपन के लिए भगवद्गीता के श्लोक: जब मन अकेला लगे, तब भक्ति, अपनेपन और उद्देश्य पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "relationships-7",
    care: true,
  },
  overwhelmed: {
    title: "Bhagavad Gita verses for stress and overwhelm",
    titleHi: "तनाव और बोझ के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for stress",
    description:
      "Bhagavad Gita verses for stress, overwhelm and burnout: on equanimity and doing your work without clinging to results, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "तनाव, बोझ और थकान के लिए भगवद्गीता के श्लोक: समभाव और फल की आसक्ति के बिना अपना काम करने पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "anxiety-7",
    care: true,
  },
  guilty: {
    title: "Bhagavad Gita verses on guilt",
    titleHi: "अपराध-बोध पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on guilt",
    description:
      "Bhagavad Gita verses on guilt and regret: on duty, responsibility and acting rightly from here on, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "अपराध-बोध और पछतावे पर भगवद्गीता के श्लोक: कर्तव्य, ज़िम्मेदारी और अब से सही कर्म करने पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    care: true,
  },
  jealous: {
    title: "Bhagavad Gita verses on jealousy and comparison",
    titleHi: "ईर्ष्या और तुलना पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on jealousy",
    description:
      "Bhagavad Gita verses on jealousy, comparison and ego, and on walking your own path, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "ईर्ष्या, तुलना और अहंकार पर भगवद्गीता के श्लोक, और अपने ही मार्ग पर चलने की सीख, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
  },
  unmotivated: {
    title: "Bhagavad Gita verses for motivation",
    titleHi: "प्रेरणा के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for motivation",
    description:
      "Bhagavad Gita verses for when you feel unmotivated: on courage, duty and getting up to act, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "जब मन में उत्साह न हो, तब के लिए भगवद्गीता के श्लोक: साहस, कर्तव्य और उठकर कर्म करने पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "purpose-7",
  },
  fearful: {
    title: "Bhagavad Gita verses on fear",
    titleHi: "भय पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on fear",
    description:
      "Bhagavad Gita verses on fear: on courage, hope and the self that cannot be harmed, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "भय पर भगवद्गीता के श्लोक: साहस, आशा और उस आत्मा पर जिसे कोई हानि नहीं पहुँचा सकता, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "anxiety-7",
    care: true,
  },
  hopeful: {
    title: "Bhagavad Gita verses on hope",
    titleHi: "आशा पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on hope",
    description:
      "Bhagavad Gita verses on hope, gratitude and purpose, for days that feel open, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "आशा, कृतज्ञता और उद्देश्य पर भगवद्गीता के श्लोक, उन दिनों के लिए जब मन खुला हो, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
  },
  grateful: {
    title: "Bhagavad Gita verses on gratitude",
    titleHi: "कृतज्ञता पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on gratitude",
    description:
      "Bhagavad Gita verses on gratitude, devotion and contentment, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "कृतज्ञता, भक्ति और संतोष पर भगवद्गीता के श्लोक, जो मिला है उसे पहचानने के लिए, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
  },
  "big-decision": {
    title: "Bhagavad Gita verses for a big decision",
    titleHi: "बड़े निर्णय के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for a big decision",
    description:
      "Bhagavad Gita verses for facing a big decision: on duty, courage and choosing clearly, as Arjuna did, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "किसी बड़े निर्णय के सामने भगवद्गीता के श्लोक: कर्तव्य, साहस और स्पष्ट चुनाव पर, जैसे अर्जुन ने किया, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "purpose-7",
  },
  conflict: {
    title: "Bhagavad Gita verses for conflict",
    titleHi: "संघर्ष और मनमुटाव के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for conflict",
    description:
      "Bhagavad Gita verses for conflict in relationships: on anger, equanimity and acting without hatred, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "रिश्तों में संघर्ष के लिए भगवद्गीता के श्लोक: क्रोध, समभाव और द्वेष के बिना कर्म करने पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "relationships-7",
  },
  failure: {
    title: "Bhagavad Gita verses for when you feel like a failure",
    titleHi: "असफलता के भाव में भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for feeling like a failure",
    description:
      "Bhagavad Gita verses for when you feel like a failure: on self-worth, courage and acting without clinging to results, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "जब ख़ुद को असफल मानने लगें, तब भगवद्गीता के श्लोक: आत्म-मूल्य, साहस और फल की आसक्ति के बिना कर्म पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "student-7",
    care: true,
  },
  purpose: {
    title: "Bhagavad Gita verses on purpose and meaning",
    titleHi: "जीवन के उद्देश्य पर भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses on purpose",
    description:
      "Bhagavad Gita verses for searching for purpose: on svadharma, duty and devotion, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "जीवन का उद्देश्य खोजने वालों के लिए भगवद्गीता के श्लोक: स्वधर्म, कर्तव्य और भक्ति पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
    pathId: "purpose-7",
  },
  happy: {
    title: "Bhagavad Gita verses for happy days",
    titleHi: "प्रसन्न दिनों के लिए भगवद्गीता के श्लोक",
    heading: "Bhagavad Gita verses for happy days",
    description:
      "Bhagavad Gita verses for happy days: on gratitude, equanimity and joy without attachment, with Sanskrit, Hindi and English meaning.",
    descriptionHi:
      "प्रसन्न दिनों के लिए भगवद्गीता के श्लोक: कृतज्ञता, समभाव और आसक्ति के बिना आनंद पर, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
  },
};

export function moodSeo(id: string): MoodSeo | undefined {
  return MOOD_SEO[id];
}
