import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Madhav and chart chat reason before they answer (hidden), every call
 * retries on the SAME model, and a retired preview model falls back to the
 * production gpt-oss-120b instead of failing.
 */

type Call = { model: string; body: Record<string, unknown> };

function mockFetch(responses: Array<{ status: number; body: unknown }>) {
  const calls: Call[] = [];
  let i = 0;
  const fn = vi.fn(async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body);
    calls.push({ model: body.model, body });
    const r = responses[Math.min(i++, responses.length - 1)];
    return new Response(JSON.stringify(r.body), { status: r.status });
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

const OK = { status: 200, body: { choices: [{ message: { content: "ok" } }] } };

async function loadGroq() {
  vi.resetModules();
  for (const k of [
    "GROQ_MODEL",
    "GROQ_PREDICTIONS_MODEL",
    "GROQ_HOUSES_MODEL",
    "GROQ_FALLBACK_MODEL",
    "GROQ_CHAT_REASONING_EFFORT",
    "GROQ_PREDICTIONS_REASONING_EFFORT",
  ]) {
    delete process.env[k];
  }
  process.env.GROQ_API_KEY = "test";
  return import("@/lib/groq");
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Groq reasoning for Madhav and chart chat", () => {
  it("asks Qwen 3.8 to reason (hidden) with room for the answer", async () => {
    const groq = await loadGroq();
    const calls = mockFetch([OK]);
    await groq.createGroqCompletion([{ role: "user", content: "hi" }], { max_tokens: 900 });
    expect(calls[0].model).toBe("qwen/qwen3.8-27b");
    // Groq's Qwen 3.8 takes only none | default; default is thinking mode.
    expect(calls[0].body.reasoning_effort).toBe("default");
    expect(calls[0].body.reasoning_format).toBe("hidden");
    expect(calls[0].body.max_completion_tokens).toBe(900 + 5000);
    expect(calls[0].body.max_tokens).toBeUndefined();
  });

  it("can be raised to high and stays under Qwen's completion cap", async () => {
    vi.resetModules();
    const groq = await loadGroq();
    const calls = mockFetch([OK]);
    await groq.createGroqCompletion([{ role: "user", content: "hi" }], {
      max_tokens: 9000,
      reasoning_effort: "high",
    });
    expect(calls[0].body.reasoning_effort).toBe("default");
    expect(calls[0].body.max_completion_tokens).toBe(16_384);
  });

  it("retries a rate limit on the same model", async () => {
    const groq = await loadGroq();
    const calls = mockFetch([{ status: 429, body: { error: { message: "slow down" } } }, OK]);
    await groq.createGroqPredictionCompletion([{ role: "user", content: "x" }]);
    expect(calls.map((c) => c.model)).toEqual(["qwen/qwen3.8-27b", "qwen/qwen3.8-27b"]);
    expect(calls[1].body.reasoning_effort).toBe("default");
  });

  it("falls back to gpt-oss-120b when the preview model is retired", async () => {
    const groq = await loadGroq();
    const calls = mockFetch([
      { status: 400, body: { error: { code: "model_decommissioned", message: "The model has been decommissioned" } } },
      OK,
    ]);
    const out = await groq.createGroqPredictionCompletion([{ role: "user", content: "x" }]);
    expect(out).toBe("ok");
    expect(calls[1].model).toBe("openai/gpt-oss-120b");
    expect(calls[1].body.include_reasoning).toBe(false);
    expect(calls[1].body.reasoning_format).toBeUndefined();
    expect(calls[1].body.reasoning_effort).toBe("high");
  });

  it("never sends Qwen an effort level it rejects", async () => {
    const groq = await loadGroq();
    for (const effort of ["low", "medium", "high"] as const) {
      expect(groq.reasoningParams("qwen/qwen3.8-27b", effort).reasoning_effort).toBe("default");
    }
    expect(groq.reasoningParams("qwen/qwen3.8-27b", "none")).toEqual({ reasoning_effort: "none" });
    expect(groq.reasoningParams("openai/gpt-oss-120b", "high")).toEqual({
      reasoning_effort: "high",
      include_reasoning: false,
    });
  });

  it("does not fall back on an ordinary bad request", async () => {
    const groq = await loadGroq();
    const calls = mockFetch([{ status: 400, body: { error: { message: "messages too long" } } }]);
    await expect(groq.createGroqCompletion([{ role: "user", content: "x" }])).rejects.toThrow(/too long/);
    expect(calls.length).toBe(1);
  });
});
