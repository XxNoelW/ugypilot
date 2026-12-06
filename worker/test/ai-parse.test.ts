import { describe, expect, it, vi } from "vitest";
import { interpretModelResult, reportAiFallback } from "../src/ai";

const sample = {
  title: "Lakásbiztosítás megújulása",
  type: "biztosítás",
  sender: "Példa Biztosító Zrt.",
  summary: "A biztosító a díj emeléséről és a felmondási határidőről ír.",
  amount: 64800,
  currency: "HUF",
  due_date: "2027-01-15",
  demand: "Írásban mondja fel, ha nem kéri a megújítást.",
  risk: "low",
  steps: ["Írjon felmondást a fordulónap előtt."],
  quotes: ["64 800 Ft"],
};

describe("Workers AI response shapes", () => {
  it("reads a JSON string", () => {
    const read = interpretModelResult(JSON.stringify(sample));
    expect(read.reason).toBeNull();
    expect(read.extract?.sender).toBe("Példa Biztosító Zrt.");
    expect(read.extract?.summary).toContain("felmondási");
  });

  it("reads response as an already-parsed object", () => {
    const read = interpretModelResult({ response: sample, usage: { prompt_tokens: 10, completion_tokens: 20 } });
    expect(read.reason).toBeNull();
    expect(read.extract?.title).toBe(sample.title);
    expect(read.extract?.amount).toBe(64800);
    expect(read.extract?.steps).toEqual(sample.steps);
  });

  it("reads a fenced JSON string and a double-wrapped result", () => {
    const fenced = interpretModelResult({ response: "```json\n" + JSON.stringify(sample) + "\n```" });
    expect(fenced.extract?.demand).toContain("mondja fel");
    const wrapped = interpretModelResult({ result: { response: JSON.stringify(sample) }, success: true });
    expect(wrapped.extract?.sender).toBe(sample.sender);
  });

  it("reads tool-call arguments as a string or an object", () => {
    const asString = interpretModelResult({
      tool_calls: [{ function: { name: "extract", arguments: JSON.stringify(sample) } }],
    });
    expect(asString.extract?.summary).toBe(sample.summary);
    const asObject = interpretModelResult({
      choices: [{ message: { tool_calls: [{ function: { name: "extract", arguments: sample } }] } }],
    });
    expect(asObject.extract?.sender).toBe(sample.sender);
  });

  it("reads an OpenAI-style content string and an amount given as text", () => {
    const choice = interpretModelResult({
      choices: [{ message: { role: "assistant", content: JSON.stringify({ ...sample, amount: "64800" }) } }],
    });
    expect(choice.extract?.amount).toBe(64800);
  });

  it("reports a reason and does not echo letter text when nothing is usable", () => {
    const read = interpretModelResult({ response: { usage_only: true } });
    expect(read.extract).toBeNull();
    expect(read.reason).toBe("unreadable");
    const errors: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((msg: unknown) => {
      errors.push(String(msg));
    });
    reportAiFallback("@cf/meta/llama-3.3-70b-instruct-fp8-fast", "unreadable");
    spy.mockRestore();
    expect(errors).toHaveLength(1);
    const logged = JSON.parse(errors[0]) as { event: string; model: string; reason: string };
    expect(logged).toEqual({
      level: "error",
      event: "ai_parse_fallback",
      model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      reason: "unreadable",
    });
    expect(errors[0]).not.toContain("Példa");
    expect(errors[0]).not.toContain("64800");
  });
});
