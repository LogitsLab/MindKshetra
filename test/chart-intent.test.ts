import { describe, expect, it } from "vitest";
import { isChartQuestion, wantsChartReading } from "@/lib/madhav/chart-intent";

const user = (content: string) => ({ role: "user", content });
const assistant = (content: string) => ({ role: "assistant", content });

describe("isChartQuestion", () => {
  it.each([
    "What does my chart say about my career?",
    "Is Saturn's transit why work is so slow?",
    "When does my Rahu mahadasha end?",
    "What is in my 7th house?",
    "Will I get married this year?",
    "When will I get a job?",
    "How is my career looking?",
    "Career?",
    "and marriage",
    "मेरी कुंडली में शादी का योग कब है?",
    "शनि की साढ़ेसाती कब खत्म होगी?",
    "सातवें भाव में कौन सा ग्रह है?",
    "मेरी नौकरी कब लगेगी, कैसा रहेगा करियर?",
    "Mangal dosha in my kundli?",
  ])("reads %j as a chart question", (text) => {
    expect(isChartQuestion(text)).toBe(true);
  });

  it.each([
    "I feel so alone since my father died",
    "I had a fight with my wife and I can't stop crying",
    "I'm stressed about my career and can't sleep",
    "How do I stop overthinking?",
    "What does the Gita say about anger?",
    "What does 2.47 mean?",
    "How do I start meditating for ten minutes?",
    "My boss humiliated me in front of everyone today",
    "What should I cook for my mother's birthday?",
    "मेरा मन बहुत बेचैन है",
    "मुझे अपनी भावनाएं समझ नहीं आतीं",
    "शनिवार को मेरा झगड़ा हुआ",
    "इसमें मेरा क्या दोष है?",
    "आपका बहुत शुक्रिया",
    "मेरा आग्रह है कि आप मुझे समझाएं",
    "मंगलवार से मन उदास है",
  ])("leaves %j to Madhav", (text) => {
    expect(isChartQuestion(text)).toBe(false);
  });

  // The chart screens' own starters (web ChartHub/AstroChat, app madhav.tsx).
  it.each([
    "What is this period asking of me?",
    "Where should I put my effort this month?",
    "Why does this year feel heavy?",
    "यह दशा मुझसे क्या माँगती है?",
    "इस महीने मैं अपना प्रयास कहाँ लगाऊँ?",
    "यह साल भारी क्यों लगता है?",
    "As of 2026-12-15, what is my Saturn mahadasha asking of me?",
    "What can this chart tell me without a birth time?",
    "How does career read in this chart, with citations?",
    "What does Gajakesari Yoga mean in this chart specifically?",
    "Gajakesari Yoga का यहाँ क्या अर्थ है?",
    "करियर इस कुंडली में कैसे दिखता है?",
    "2026-12-15 को शनि महादशा मेरे लिए क्या खोल रही है?",
    "Explain my KP sub-lord on the 7th",
    "सातवें भाव के के.पी. सब-लॉर्ड समझाएँ",
    "What does this Lagna mean?",
    "इस लग्न का क्या अर्थ है?",
    "What does this varga add to the Lagna chart?",
    "What is this dasha asking of me?",
    "What is my current dasha asking of me right now?",
    "How should I read relationships from this chart?",
  ])("routes the chart starter %j to the chart", (text) => {
    expect(isChartQuestion(text)).toBe(true);
  });

  it("does not read a long story that mentions a year as a chart question", () => {
    expect(
      isChartQuestion("This year has been so hard since the divorce and I feel broken most nights")
    ).toBe(false);
  });

  it("names the chart over a feeling: the person asked for it", () => {
    expect(isChartQuestion("I'm anxious — what does my chart say about this year?")).toBe(true);
  });
});

describe("wantsChartReading", () => {
  it("sends a general question to Madhav even with a chart attached", () => {
    expect(wantsChartReading([user("How do I forgive my brother?")])).toBe(false);
  });

  it("keeps a short follow-up to a chart question on the chart", () => {
    const thread = [
      user("When will my Saturn period end?"),
      assistant("Your Saturn mahadasha runs until 2029…"),
    ];
    expect(wantsChartReading([...thread, user("and after that?")])).toBe(true);
    expect(wantsChartReading([...thread, user("Why so long?")])).toBe(true);
    expect(wantsChartReading([...thread, user("Explain what that means for my job please")])).toBe(true);
  });

  it("lets a feeling or a Gita question leave a chart thread", () => {
    const thread = [user("What does my chart say about marriage?"), assistant("Venus in the 7th…")];
    expect(wantsChartReading([...thread, user("I feel so lost")])).toBe(false);
    expect(wantsChartReading([...thread, user("What does the Gita say about this?")])).toBe(false);
    expect(wantsChartReading([...thread, user("Thank you so much")])).toBe(false);
    expect(
      wantsChartReading([
        ...thread,
        user("Honestly my husband and I have not spoken properly in weeks and I don't know where to begin"),
      ])
    ).toBe(false);
  });

  it("does not stay on the chart after a general turn", () => {
    const thread = [user("I had a rough day at work"), assistant("…")];
    expect(wantsChartReading([...thread, user("why?")])).toBe(false);
  });

  it("is safe on an empty or odd history", () => {
    expect(wantsChartReading([])).toBe(false);
    expect(wantsChartReading([assistant("hello")])).toBe(false);
  });
});
