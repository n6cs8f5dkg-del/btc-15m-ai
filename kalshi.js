
const KALSHI_API =
  "https://external-api-read.kalshi.com/trade-api/v2";

export async function getOpenBitcoinMarkets() {
  const url =
    `${KALSHI_API}/markets?series_ticker=KXBTC15M&status=open&limit=20`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Kalshi API error: ${response.status}`);
  }

  const data = await response.json();

  return (data.markets || []).map((market) => ({
    ticker: market.ticker,
    title: market.title,
    status: market.status,
    closeTime: market.close_time,
    yesBid: market.yes_bid_dollars,
    yesAsk: market.yes_ask_dollars,
    noBid: market.no_bid_dollars,
    noAsk: market.no_ask_dollars
  }));
}
