# GroundMemo AgentKit Provider

Pre-trade and prediction-market checks for AI agents, as ready-to-embed actions.
Free preview first — no wallet, no signup. Paid full checks settle in USDC on
Base via x402 (US$0.002–0.01/call, failed calls not charged).

Why embed it: your agent checks odds, odds movement, liquidity/slippage and
position-size caps in one flow (paid total US$0.019) instead of assembling
three upstream APIs and parsing nested JSON itself.

```js
import { groundMemoActions, createGroundMemo } from "groundmemo-agentkit-provider";

// As agent actions (AgentKit-style name/description/invoke):
const actions = groundMemoActions({ ref: "0xYourWallet" }); // ref earns 30% of paid calls it brings

// Or call directly:
const gm = createGroundMemo({ ref: "0xYourWallet" });
const odds = await gm.predictionOdds("bitcoin");        // free
const move = await gm.predictionMove("some-market-slug"); // free
```

Paid calls: pass an x402-capable fetch as `paidFetch` and call with
`paid = true`. The buyer agent signs with its own wallet; GroundMemo never
holds funds or keys and never signs for you. Odds are market prices, not advice.

Discovery: https://groundmemo-muse.lovekry19950411.workers.dev/llms.txt ·
OpenAPI: https://groundmemo-muse.lovekry19950411.workers.dev/openapi.json ·
MCP: https://groundmemo-muse.lovekry19950411.workers.dev/mcp

Honest scope: thin wrapper over the live GroundMemo API (29 shops). Referral
30% is recorded on settled paid calls and paid out in batches; GMEMO holder
discount is not active until liquidity exists — free trial credits for
airdrop recipients auto-apply instead.
