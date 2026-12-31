const KALSHI_READ_API =
  "https://external-api-read.kalshi.com/trade-api/v2";

export async function getBitcoinMarkets() {
  const url = new URL(`${KALSHI_READ_API}/markets`);

  url.searchParams.set("series_ticker", "KXBTC15M");
  url.searchParams.set("status", "open");
  url.searchParams.set("limit", "100");

  let response;

  try {
    response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json"
      },
      cache: "no-store"
    });
  } catch (error) {
    throw new Error(
      `Kalshi network/CORS error: ${error.message}`
    );
  }

  if (!response.ok) {
    throw new Error(`Kalshi HTTP error: ${response.status}`);
  }

  const result = await response.json();

  if (!Array.isArray(result.markets)) {
    throw new Error("Kalshi returned no markets array.");
  }

  return result.markets.map(market => ({
    ticker: market.ticker,
    title: market.title,
    status: market.status,
    closeTime: market.close_time,
    yesBid: market.yes_bid_dollars ?? null,
    yesAsk: market.yes_ask_dollars ?? null,
    noBid: market.no_bid_dollars ?? null,
    noAsk: market.no_ask_dollars ?? null,
    volume: market.volume_fp ?? null
  }));
}
