import test from "node:test";
import assert from "node:assert/strict";
import { parseSynthesisResponse, synthese } from "./radar-synthesis.mjs";

const valid = {
  titre: "Un nouvel outil entre en test", resume: "La société annonce un essai limité.",
  faits: ["La société ouvre un test."], implications: [{ fait: "Essai limité", pourquoi: "La généralisation n’est pas annoncée." }],
  signaux: [], conclusion: "Suivre les résultats de l’essai."
};
const reply = (value, stop_reason = "end_turn") => ({
  stop_reason, content: [{ type: "text", text: value }], usage: { output_tokens: 120 }
});
const item = { source: "Journal de test", title: "Essai annoncé", snippet: "Périmètre limité." };

test("a complete reply remains compatible with the Radar schema", () => {
  assert.deepEqual(parseSynthesisResponse(reply(JSON.stringify(valid))), { note: valid });
});
test("reject truncated and wrong-shaped objects without inventing fields", () => {
  for (const payload of [
    reply(JSON.stringify(valid), "max_tokens"),
    reply('{"titre":"fragment'),
    reply(JSON.stringify({ ...valid, faits: [] })),
    reply(JSON.stringify({ ...valid, faits: [4] })),
    reply(JSON.stringify({ ...valid, signaux: ["a", "b", "c"] })),
    reply(JSON.stringify({ ...valid, implications: [{ fait: "x", pourquoi: "z", source: "y" }] })),
    reply(JSON.stringify({ ...valid, titre: "x".repeat(151) })),
    reply(JSON.stringify({ ...valid, generatedAt: "2099-01-01" }))
  ]) assert.ok(parseSynthesisResponse(payload).error);
});
test("the API call keeps its existing budget, times out and logs no provider body", async () => {
  const traces = [];
  let calls = 0;
  let mode = "max_tokens";
  const options = {
    key: "fake-key", logger: { warn: x => traces.push(x), log: x => traces.push(x) },
    now: () => new Date("2026-12-21T11:00:00Z"),
    fetchImpl: async (url, opts) => {
      calls++;
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      const b = JSON.parse(opts.body);
      assert.equal(b.max_tokens, 1500);
      assert.equal(b.model, "claude-haiku-4-5");
      assert.ok(opts.signal instanceof AbortSignal);
      if (mode === "http") return { ok: false, status: 429 };
      if (mode === "timeout") throw new DOMException("fake-key private-body", "TimeoutError");
      return { ok: true, json: async () => reply(JSON.stringify(valid), mode) };
    }
  };
  assert.equal(await synthese("Test", [item], options), null);
  assert.match(traces[0], /max_tokens/);
  mode = "end_turn";
  assert.deepEqual(await synthese("Test", [item], options), { ...valid, generatedAt: "2026-12-21T11:00:00.000Z" });
  mode = "http";
  assert.equal(await synthese("Test", [item], options), null);
  mode = "timeout";
  assert.equal(await synthese("Test", [item], options), null);
  assert.match(traces.at(-1), /délai dépassé/);
  assert.equal(calls, 4);
  assert.equal(await synthese("Test", [], options), null);
  assert.equal(await synthese("Test", [item], { ...options, key: "" }), null);
  assert.equal(calls, 4);
  assert.doesNotMatch(traces.join("\n"), /fake-key|private-body|La société/);
});
