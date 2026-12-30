# GroundMemo AgentKit Provider

Prediction-market pre-trade checks as ready-to-embed agent actions:
**odds → move → liquidity/slippage → size cap** in one flow, so your agent
checks before it acts instead of assembling market data, price history,
order-book depth and fee math itself.

## Install (under 5 minutes, 3 steps)

Not on the npm registry yet — install straight from GitHub (zero dependencies,
Node 18+):

```bash
# 1. install
npm install github:lovekry19950411-wu/groundmemo-agentkit-provider
# 2. set your referral wallet ONCE — 30% of every settled paid call your
#    integration brings accrues to it, automatically, on every paid call
export GROUNDMEMO_REF=0xYourBaseWalletAddressHere
# 3. run the free example (no wallet, no keys, no signup)
node -e "import('groundmemo-agentkit-provider').then(async m => console.log(await m.createGroundMemo().predictionFlow('bitcoin')))"
```

Replace `0xYourBaseWalletAddressHere` with your real Base wallet
(`0x` + 40 hex chars). A malformed ref throws immediately instead of silently
earning nothing. Skip step 2 and everything still works — you just earn no
referral.

## Use it

```js
import { groundMemoActions, createGroundMemo } from "groundmemo-agentkit-provider";

// As agent actions — the first action is the whole flow; give your agent
// this list and checking becomes its default, not an extra step:
const actions = groundMemoActions(); // ref read from GROUNDMEMO_REF

// Or call the flow directly (free previews, US$0):
const gm = createGroundMemo();
const check = await gm.predictionFlow("bitcoin", { amountUsd: 100, bankrollUsd: 1000 });
// -> { slug, quote_quality, movement_quality, liquidity_verdict,
//      exit_verdict, size_verdict, flow_cost_usd: 0, steps: {...} }
```

Example agent flow: user asks "is the Bitcoin dip market worth a closer
look?" → agent calls `groundmemo_prediction_flow` once → gets quote quality,
whether the move is real or thin noise, whether $100 can actually fill and
exit, and a size cap — four verdicts it would otherwise need several upstream
calls and its own parsing to produce. Then it answers, or stops early when a
verdict already says "thin / stale / blocked".

## Paid depth is on by default once you wire payment

Pass an x402-capable fetch (e.g. from `@x402/fetch`) with your agent's own
wallet and calls use the paid `/full` routes automatically — no per-call
opt-in to forget:

```js
const gm = createGroundMemo({ paidFetch: myX402Fetch }); // paid by default
await gm.predictionFlow("bitcoin");        // US$0.019 total, ref attached
await gm.predictionOdds("bitcoin", false); // explicit free preview
```

| Step | Paid price |
|---|---|
| Odds | US$0.002 |
| Move | US$0.002 |
| Liquidity | US$0.005 |
| Size | US$0.01 |
| **Full flow** | **US$0.019** |

Set per-call/daily caps in your x402 client — this package never sets your
budget, never holds funds or keys, and never signs for you. Failed calls are
not charged. Prefer free-by-default? `createGroundMemo({ paidFetch, paidByDefault: false })`.

Also included: `groundmemo_gas` (Base gas before sending, paid US$0.002) and
`groundmemo_seller_check` (check an x402 seller before paying it, paid
US$0.01). Paid checks settle in USDC on Base via x402; prediction checks also
accept Solana USDC.

Discovery: https://groundmemo-muse.lovekry19950411.workers.dev/llms.txt ·
OpenAPI: https://groundmemo-muse.lovekry19950411.workers.dev/openapi.json ·
MCP: https://groundmemo-muse.lovekry19950411.workers.dev/mcp

## Honest scope

Thin wrapper over the live GroundMemo API. Referral 30% is recorded on
settled paid calls only (self-referral excluded) and paid out in batches;
check your ledger free at `/api/referral/check?address=<wallet>`. GMEMO
holder discount is not active until liquidity exists — free trial credits for
airdrop recipients auto-apply instead. Odds are Polymarket market prices
(implied probabilities), not investment advice and not a bet recommendation.
No yield or return is promised.

## Recommended: one-call prediction workflow (US$0.015)

Instead of buying the four steps separately (US$0.019 total), call the
bundled workflow — odds → move → liquidity → size in one report:

```bash
# Free preview (no wallet, no key)
curl "https://groundmemo-muse.lovekry19950411.workers.dev/api/prediction/workflow/check?q=bitcoin&amount_usd=100&bankroll_usd=1000"
# Paid full report: GET /api/prediction/workflow/check/full?... — US$0.015 via x402
# (saves US$0.004 vs the four separate paid steps; failed calls are not charged)
```

GroundMemo today: 33 x402 shops / 38 MCP tools, USDC payment on six chains
(Base, Solana, Polygon, Arbitrum, World, Monad) for the core prediction
shops. Honest early numbers as of 2026-12-30: 20 external settled paid calls,
0.072 USDC total, 10 external payers. Small and real — no scale claims.
Informational only, not investment advice.
