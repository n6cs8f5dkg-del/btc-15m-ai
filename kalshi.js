
const KALSHI_READ_API =
  "https://external-api-read.kalshi.com/trade-api/v2";

export async function getBitcoinMarkets() {
  const url = new URL(`${KALSHI_READ_API}/markets`);

  url.searchParams.set("series_ticker", "KXBTC15M");
  url.searchParams.set("status", "open");
  url.searchParams.set("limit", "100");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Kalshi API error: ${response.status}`);
  }

  const result = await response.json();

  return (result.markets || []).map(market => ({
    ticker: market.ticker,
    title: market.title,
    status: market.status,
    closeTime: market.close_time,
    yesBid: market.yes_bid_dollars ?? null,
    yesAsk: market.yes_ask_dollars ?? null,
    noBid: market.no_bid_dollars ?? null,
    noAsk: market.no_ask_dollars ?? null,
    volume: market.volume ?? null
  }));
}
