// Offline smoke test: mock fetch, no network, no money.
// Verifies the defaults: ref attached to paid calls only, paid on by default
// when paidFetch is wired, explicit paid=false stays free, bad ref throws.
import assert from "node:assert";
import { createGroundMemo, groundMemoActions } from "../src/index.js";

const REF = "0x1111111111111111111111111111111111111111";
const seen = [];
const mockFetch = async (url) => {
  seen.push(url);
  const body = url.includes("/api/prediction/check")
    ? { market_count: 1, markets: [{ slug: "test-market", question: "Test?", quote_quality: "tight_active", outcomes: [{ price: 0.5 }] }] }
    : url.includes("/move/") ? { movement_quality: "confirmed" }
    : url.includes("/liquidity/") ? { verdict: "ok", exit_verdict: "ok" }
    : { verdict: "pass" };
  return { ok: true, status: 200, json: async () => body };
};

// 1. No paidFetch -> free previews, no /full, no ref needed.
let gm = createGroundMemo({ ref: REF, baseUrl: "https://example.test" });
globalThis.fetch = mockFetch;
seen.length = 0;
const free = await gm.predictionFlow("bitcoin");
assert.equal(free.flow_cost_usd, 0);
assert.ok(seen.every((u) => !u.includes("/full")), "free flow must not hit /full");
assert.equal(free.movement_quality, "confirmed");

// 2. paidFetch wired -> paid /full BY DEFAULT, ref on every paid call.
seen.length = 0;
gm = createGroundMemo({ ref: REF, paidFetch: mockFetch, baseUrl: "https://example.test" });
const paid = await gm.predictionFlow("bitcoin");
assert.equal(paid.flow_cost_usd, 0.019);
assert.equal(seen.length, 4);
assert.ok(seen.every((u) => u.includes("/full?") && u.includes(`ref=${REF}`)), `paid+ref on all: ${seen}`);

// 3. Explicit paid=false overrides the default.
seen.length = 0;
await gm.predictionOdds("bitcoin", false);
assert.ok(!seen[0].includes("/full") && !seen[0].includes("ref="));

// 4. Actions expose the flow first and pass paid through.
const actions = groundMemoActions({ ref: REF, paidFetch: mockFetch, baseUrl: "https://example.test" });
assert.equal(actions[0].name, "groundmemo_prediction_flow");
seen.length = 0;
await actions[0].invoke({ q: "bitcoin" });
assert.ok(seen.every((u) => u.includes(`ref=${REF}`)));

// 5. Placeholder / malformed ref throws instead of silently earning nothing.
assert.throws(() => createGroundMemo({ ref: "0xYourWallet" }), /GROUNDMEMO_REF/);

console.log("smoke ok: defaults on (paid+ref), free override, flow action, bad-ref guard");
