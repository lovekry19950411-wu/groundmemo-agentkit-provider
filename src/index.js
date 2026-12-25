// GroundMemo action provider — thin, dependency-free wrapper.
// Free previews need no wallet. Paid full checks need an x402-capable
// fetch (e.g. from @x402/fetch) passed as `paidFetch`; the buyer agent
// signs with its own wallet. GroundMemo never holds funds or keys.
export const BASE_URL = "https://groundmemo-muse.lovekry19950411.workers.dev";
const enc = encodeURIComponent;
export function createGroundMemo({ ref = "", paidFetch = null, baseUrl = BASE_URL } = {}) {
  const refQ = ref ? `&ref=${enc(ref)}` : "";
  async function get(path, paid = false) {
    const f = paid && paidFetch ? paidFetch : fetch;
    const r = await f(`${baseUrl}${path}`);
    const body = await r.json().catch(() => ({}));
    if (r.status === 402) return { payment_required: true, quote: body, hint: "Retry with an x402-capable fetch to pay; failed calls are not charged." };
    if (!r.ok) throw new Error(`GroundMemo ${r.status}: ${JSON.stringify(body).slice(0, 200)}`);
    return body;
  }
  return {
    predictionOdds: (q, paid = false) => get(`/api/prediction/check${paid ? "/full" : ""}?q=${enc(q)}${paid ? refQ : ""}`, paid),
    predictionMove: (slug, paid = false) => get(`/api/prediction/move/check${paid ? "/full" : ""}?slug=${enc(slug)}${paid ? refQ : ""}`, paid),
    predictionLiquidity: (slug, amountUsd = 100, paid = false) => get(`/api/prediction/liquidity/check${paid ? "/full" : ""}?slug=${enc(slug)}&amount_usd=${amountUsd}${paid ? refQ : ""}`, paid),
    predictionSize: ({ probability, price, bankrollUsd, maxLossPct = 2 }, paid = false) =>
      get(`/api/prediction/size/check${paid ? "/full" : ""}?probability=${probability}&price=${price}&bankroll_usd=${bankrollUsd}&max_loss_pct=${maxLossPct}${paid ? refQ : ""}`, paid),
    gas: (paid = false) => get(`/api/gas/check${paid ? "/full" : ""}${paid ? `?x=1${refQ}` : ""}`, paid),
    sellerCheck: (url, paid = false) => get(`/api/seller/check${paid ? "/full" : ""}?url=${enc(url)}${paid ? refQ : ""}`, paid),
  };
}
// AgentKit-style action definitions (name/description/schema/invoke).
export function groundMemoActions(opts = {}) {
  const gm = createGroundMemo(opts);
  const act = (name, description, invoke) => ({ name, description, invoke });
  return [
    act("groundmemo_prediction_odds", "Use when an agent needs prediction-market odds before researching or trading around an event. Free preview; paid full US$0.002/call.", ({ q }) => gm.predictionOdds(q)),
    act("groundmemo_prediction_move", "Use when odds may have moved and the agent must know if it is a spike. Free preview; paid full US$0.002/call.", ({ slug }) => gm.predictionMove(slug)),
    act("groundmemo_prediction_liquidity", "Use before sizing into a prediction market to check spread and slippage. Free preview; paid full US$0.005/call.", ({ slug, amountUsd }) => gm.predictionLiquidity(slug, amountUsd)),
    act("groundmemo_prediction_size", "Use to cap position size by max loss before any prediction trade. Free preview; paid full US$0.01/call. Not advice.", (a) => gm.predictionSize(a)),
    act("groundmemo_gas", "Use when an agent needs current Base gas before sending a transaction. Free preview; paid full US$0.002/call.", () => gm.gas()),
    act("groundmemo_seller_check", "Use before paying any x402 seller to check its 402 terms. Free preview; paid full US$0.01/call.", ({ url }) => gm.sellerCheck(url)),
  ];
}
export default groundMemoActions;
