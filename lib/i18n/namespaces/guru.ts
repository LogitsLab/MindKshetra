/**
 * The Om Swami story slides, and the header button that opens them.
 *
 * The /guru page it leads to already exists (GuruClient, support.ts), and so
 * do the strings it shares with this surface: guruTitle, guruGloss and
 * guruDisclaimer live in `support` and are reused here rather than restated,
 * so the two cannot drift apart in either language.
 *
 * English and Hindi authored together. Devanagari is never uppercased or
 * letter-spaced; it breaks conjunct ligatures.
 */
export const en = {
  guruButtonLabel: "About Om Swami",
  guruUnseen: "New",

  guruSlide2Title: "A Himalayan monk",
  guruSlide2Body:
    "Swami ji is adept in meditation. At the peak of his practice he was meditating twenty-two hours a day. He has spent more than fifteen thousand hours in meditation, and has experienced our sublime consciousness in ways that defy any scientific understanding.",

  guruSlide3Title: "Then he came back",
  guruSlide3Body:
    "He wanted to help sincere seekers in search of enlightenment. Gradually he saw that people wanted help with the ‘how to’ of life — joy, relationships, anger, work, self-discipline, stress. Through his talks, seminars, books and videos the purpose has stayed the same: to help people.",

  guruSlide4Title: "Smile\nBreathe\nLet go",
  guruSlide4Body:
    "MindKshetra exists because of Swami ji. We bow at his lotus feet, and offer this work there.",
  guruSlide4Cta: "His story",

  guruNext: "Next",
  guruPrevious: "Previous",
  guruClose: "Close",
  guruSlideCount: "Slide {n} of {total}",
} as const;

export const hi: Record<keyof typeof en, string> = {
  guruButtonLabel: "ओम स्वामी के बारे में",
  guruUnseen: "नया",

  guruSlide2Title: "हिमालय के संन्यासी",
  guruSlide2Body:
    "स्वामी जी ध्यान में पारंगत हैं। अपनी साधना के शिखर पर वे दिन में बाईस घंटे ध्यान करते थे। उन्होंने पंद्रह हज़ार घंटे से अधिक ध्यान में बिताए हैं, और हमारी परम चेतना का ऐसा अनुभव किया है जो किसी भी वैज्ञानिक व्याख्या से परे है।",

  guruSlide3Title: "फिर वे लौटे",
  guruSlide3Body:
    "वे उन सच्चे साधकों की सहायता करना चाहते थे जो आत्मज्ञान की खोज में हैं। धीरे-धीरे उन्होंने देखा कि लोग जीवन के ‘कैसे’ में सहायता चाहते हैं — आनंद, रिश्ते, क्रोध, काम, आत्म-अनुशासन, तनाव। उनके प्रवचनों, सेमिनारों, पुस्तकों और वीडियो का उद्देश्य वही रहा है: लोगों की सहायता करना।",

  guruSlide4Title: "मुस्कुराइए\nसाँस लीजिए\nछोड़ दीजिए",
  guruSlide4Body:
    "माइंडक्षेत्र स्वामी जी के कारण है। हम उनके चरणों में नमन करते हैं, और यह कार्य वहीं अर्पित करते हैं।",
  guruSlide4Cta: "उनकी कथा",

  guruNext: "आगे",
  guruPrevious: "पीछे",
  guruClose: "बंद करें",
  guruSlideCount: "स्लाइड {n} / {total}",
};
