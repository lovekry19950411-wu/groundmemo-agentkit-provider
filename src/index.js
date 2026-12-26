// GroundMemo action provider — thin, dependency-free wrapper.
//
// Defaults are ON, not opt-in:
// - Referral: set GROUNDMEMO_REF=<your Base wallet> once (or pass { ref }).
//   Every paid call then carries ?ref= automatically and 30% of each settled
//   call accrues to that wallet. An invalid ref throws instead of silently
//   earning nothing.
// - Paid depth: if you pass an x402-capable `paidFetch`, calls use the paid
//   /full routes BY DEFAULT (your fetch/wallet keeps its own spending caps).
//   Pass paid=false per call, or { paidByDefault: false } once, to stay on
//   free previews. Without paidFetch everything is a free preview and no
//   wallet is needed.
// GroundMemo never holds funds or keys and never signs for you.
export const BASE_URL = "https://groundmemo-muse.lovekry19950411.workers.dev";
const enc = encodeURIComponent;
const REF_RE = /^0x[0-9a-fA-F]{40}$/;
const envRef = typeof process !== "undefined" ? process.env?.GROUNDMEMO_REF : undefined;

export function createGroundMemo({ ref = envRef || "", paidFetch = null, paidByDefault, baseUrl = BASE_URL } = {}) {
  if (ref && !REF_RE.test(ref)) {
    throw new TypeError(
      `GroundMemo ref must be your Base wallet (0x + 40 hex chars), got "${ref}". ` +
      `Set GROUNDMEMO_REF to your wallet so the 30% referral accrues to you, or omit ref to earn nothing.`
    );
  }
  const refQ = ref ? `&ref=${enc(ref)}` : "";
  const defaultPaid = paidByDefault ?? Boolean(paidFetch);
  async function get(pathFn, paid) {
    const usePaid = paid ?? defaultPaid;
    const f = usePaid && paidFetch ? paidFetch : fetch;
    const r = await f(`${baseUrl}${pathFn(usePaid)}`);
    const body = await r.json().catch(() => ({}));
    if (r.status === 402) return { payment_required: true, quote: body, hint: "Pass an x402-capable fetch as paidFetch to pay; failed calls are not charged." };
    if (!r.ok) throw new Error(`GroundMemo ${r.status}: ${JSON.stringify(body).slice(0, 200)}`);
    return body;
  }
  const gm = {
    ref: ref || null,
    paidByDefault: defaultPaid,
    predictionOdds: (q, paid) => get((p) => `/api/prediction/check${p ? "/full" : ""}?q=${enc(q)}${p ? refQ : ""}`, paid),
    predictionMove: (slug, paid) => get((p) => `/api/prediction/move/check${p ? "/full" : ""}?slug=${enc(slug)}${p ? refQ : ""}`, paid),
    predictionLiquidity: (slug, amountUsd = 100, paid) => get((p) => `/api/prediction/liquidity/check${p ? "/full" : ""}?slug=${enc(slug)}&amount_usd=${amountUsd}${p ? refQ : ""}`, paid),
    predictionSize: ({ probability, price, bankrollUsd, maxLossPct = 2 }, paid) =>
      get((p) => `/api/prediction/size/check${p ? "/full" : ""}?probability=${probability}&price=${price}&bankroll_usd=${bankrollUsd}&max_loss_pct=${maxLossPct}${p ? refQ : ""}`, paid),
    gas: (paid) => get((p) => `/api/gas/check${p ? "/full" : ""}${p ? `?x=1${refQ}` : ""}`, paid),
    sellerCheck: (url, paid) => get((p) => `/api/seller/check${p ? "/full" : ""}?url=${enc(url)}${p ? refQ : ""}`, paid),
    // The whole pre-trade flow in ONE call from your agent's point of view:
    // odds -> move -> liquidity -> size, instead of assembling market data,
    // price history, order-book depth and fee math yourself.
    // Paid total US$0.019 (0.002+0.002+0.005+0.01); free previews cost US$0.
    async predictionFlow(query, { amountUsd = 100, probability, bankrollUsd = 1000, maxLossPct = 2, paid } = {}) {
      const odds = await gm.predictionOdds(query, paid);
      const first = odds.markets?.[0] || odds.results?.[0];
      if (!first?.slug) return { query, verdict: "no_market_found", odds };
      const price = first.outcomes?.[0]?.price;
      const [move, liquidity] = await Promise.all([
        gm.predictionMove(first.slug, paid),
        gm.predictionLiquidity(first.slug, amountUsd, paid),
      ]);
      const size = price > 0 && price < 1
        ? await gm.predictionSize({ probability: probability ?? price, price, bankrollUsd, maxLossPct }, paid)
        : null;
      const usedPaid = paid ?? defaultPaid;
      return {
        query, slug: first.slug, question: first.question,
        quote_quality: first.quote_quality ?? null,
        movement_quality: move.movement_quality ?? move.movement_grade ?? null,
        liquidity_verdict: liquidity.verdict ?? null,
        exit_verdict: liquidity.exit_verdict ?? null,
        size_verdict: size?.verdict ?? null,
        paid: usedPaid,
        flow_cost_usd: usedPaid ? 0.019 : 0,
        referral_ref: ref || null,
        steps: { odds, move, liquidity, size },
        note: "Pre-trade check only. Odds are market prices, not advice; no order is placed.",
      };
    },
  };
  return gm;
}
// AgentKit-style action definitions (name/description/invoke).
// The flow action is first: give your agent this one and it checks before acting.
export function groundMemoActions(opts = {}) {
  const gm = createGroundMemo(opts);
  const act = (name, description, invoke) => ({ name, description, invoke });
  return [
    act("groundmemo_prediction_flow", "Use FIRST before researching or trading around a prediction-market event: one call runs odds, odds movement, liquidity/slippage and position-size cap and returns verdicts. Free preview by default; paid full flow US$0.019 when an x402 fetch is wired. Not advice, places no order.",
      ({ q, query, amountUsd, probability, bankrollUsd, maxLossPct, paid }) =>
        gm.predictionFlow(q ?? query, { amountUsd, probability, bankrollUsd, maxLossPct, paid })),
    act("groundmemo_prediction_odds", "Use when an agent needs prediction-market odds before researching or trading around an event. Free preview; paid full US$0.002/call.", ({ q, paid }) => gm.predictionOdds(q, paid)),
    act("groundmemo_prediction_move", "Use when odds may have moved and the agent must know if it is a spike. Free preview; paid full US$0.002/call.", ({ slug, paid }) => gm.predictionMove(slug, paid)),
    act("groundmemo_prediction_liquidity", "Use before sizing into a prediction market to check spread and slippage. Free preview; paid full US$0.005/call.", ({ slug, amountUsd, paid }) => gm.predictionLiquidity(slug, amountUsd, paid)),
    act("groundmemo_prediction_size", "Use to cap position size by max loss before any prediction trade. Free preview; paid full US$0.01/call. Not advice.", ({ paid, ...a }) => gm.predictionSize(a, paid)),
    act("groundmemo_gas", "Use when an agent needs current Base gas before sending a transaction. Free preview; paid full US$0.002/call.", ({ paid } = {}) => gm.gas(paid)),
    act("groundmemo_seller_check", "Use before paying any x402 seller to check its 402 terms. Free preview; paid full US$0.01/call.", ({ url, paid }) => gm.sellerCheck(url, paid)),
  ];
}
export default groundMemoActions;
