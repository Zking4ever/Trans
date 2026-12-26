import { describe, expect, it } from "vitest";
import { cleanText, TranscriptCleaner } from "../src/text/cleaner.js";

describe("cleanText", () => {
  it.each([
    ["en", "I want I want I want to go to to to school", "I want to go to school"],
    ["en", "um so uh welcome everyone", "So welcome everyone"],
    ["en", "it was very very good", "It was very very good"],
    ["en", "call 0 0 0 5 5 5", "Call 0 0 0 5 5 5"],
    ["en", "hello  ,  world", "Hello, world"],
    ["en", "um uh", ""],
    ["en", "std::map is fine", "Std::map is fine"],
    ["am", "እንኳን ደህና መጣችሁ እንኳን ደህና መጣችሁ ፡፡", "እንኳን ደህና መጣችሁ።"],
    ["am", "ቀስ ቀስ ብለህ ሂድ", "ቀስ ቀስ ብለህ ሂድ"],
    ["om", "baga nagaan dhuftan baga nagaan dhuftan", "Baga nagaan dhuftan"],
    ["om", "yaada adda adda", "Yaada adda adda"],
    ["sid", "keere keere keere no", "Keere no"],
    ["ja", "こんにちはこんにちは皆さん", "こんにちは皆さん"],
  ])("%s: %s", (language, input, expected) => {
    expect(cleanText(input, language)).toBe(expected);
  });
});

describe("TranscriptCleaner", () => {
  const push = (results: [string, number][], language = "en") => {
    const cleaner = new TranscriptCleaner();
    return results.map(([text, at]) => cleaner.push(text, language, at));
  };

  it("keeps only what is new when results grow", () => {
    expect(
      push([["hello", 0], ["hello everyone", 300], ["hello everyone welcome to the talk", 900]])
    ).toEqual(["Hello", "everyone", "welcome to the talk"]);
  });

  it("removes the overlap after a recogniser restart", () => {
    expect(push([["we will start with the budget", 0], ["with the budget and then the plan", 4000]]))
      .toEqual(["We will start with the budget", "and then the plan"]);
  });

  it("drops an exact echo but keeps a sentence really said again", () => {
    expect(push([["thank you very much", 0], ["thank you very much", 800]])[1]).toBe("");
    expect(push([["thank you very much", 0], ["thank you very much", 60_000]])[1]).toBe(
      "Thank you very much"
    );
    expect(push([["yes", 0], ["yes", 3000]])[1]).toBe("Yes");
  });

  it("does not eat a word shared by two sentences", () => {
    expect(push([["look at that", 0], ["that is my point", 500]])[1]).toBe("That is my point");
  });

  it("works in Amharic", () => {
    expect(push([["ሰላም ለሁላችሁም", 0], ["ሰላም ለሁላችሁም እንዴት ናችሁ", 500]], "am")[1]).toBe("እንዴት ናችሁ");
  });
});
