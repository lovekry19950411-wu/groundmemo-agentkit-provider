// Free example: node examples/flow.mjs [keyword]
// No wallet, no keys. Set GROUNDMEMO_REF=<your Base wallet> before going paid
// so the 30% referral accrues to you automatically.
import { createGroundMemo } from "../src/index.js";

const gm = createGroundMemo();
const check = await gm.predictionFlow(process.argv[2] || "bitcoin", { amountUsd: 100, bankrollUsd: 1000 });
const { steps, ...summary } = check;
console.log(JSON.stringify(summary, null, 2));
console.log("Free flow done (US$0). Paid full flow is US$0.019 via x402 and turns on");
console.log("by default once you pass an x402-capable fetch as paidFetch.");
