import { expect, it } from "vitest";
import { decodeEntities, splitByBytes } from "../src/translation/mymemory.js";

it("restores apostrophes and quotes", () => {
  expect(decodeEntities("Har&#39;a waa&#39;ee &quot;bishaan&quot; &amp; &unknown;")).toBe(
    `Har'a waa'ee "bishaan" & &unknown;`
  );
});

it("splits long text at words without losing any", () => {
  const text = "ንጹህ ውሃ ልጆቻችንን ጤናማ ያደርጋቸዋል ".repeat(20).trim();
  const parts = splitByBytes(text);
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.every((part) => Buffer.byteLength(part) <= 480)).toBe(true);
  expect(parts.join(" ")).toBe(text);
});
