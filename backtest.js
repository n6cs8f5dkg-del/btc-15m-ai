
import { analyzeMarket } from "./strategy.js";

const SETTINGS = {
  startingBalance: 50,
  maxTradeCost: 20,
  estimatedFeeRate: 0.02,
  minimumCandles: 20
};

export function runBacktest(candles, options = {}) {
  const settings = { ...SETTINGS, ...options };

  let balance = settings.startingBalance;
  let peakBalance = balance;
  let maxDrawdown = 0;

  const trades = [];
  let wins = 0;
  let losses = 0;

  if (!Array.isArray(candles) ||
      candles.length < settings.minimumCandles + 2) {
    return {
      error: "Not enough historical candles to backtest."
    };
  }

  for (
    let i = settings.minimumCandles;
    i < candles.length - 1;
    i++
  ) {
    const history = candles.slice(0, i + 1);

    const signal = analyzeMarket({
      candles: history,
      yesAsk: 0.50,
      noAsk: 0.50
    });

    if (signal.action === "NO TRADE") continue;

    const entryPrice = signal.entryPrice;
    const nextPrice = Number(candles[i + 1].close);
    const currentPrice = Number(candles[i].close);

    if (
      !Number.isFinite(entryPrice) ||
      !Number.isFinite(nextPrice) ||
      !Number.isFinite(currentPrice) ||
      entryPrice <= 0 ||
      entryPrice >= 1
    ) continue;

    const cost = Math.min(
      settings.maxTradeCost,
      balance
    );

    if (cost <= 0) break;

    const contracts = cost / entryPrice;

    // Simplified directional proxy:
    // The next candle's movement determines the simulated outcome.
    const won = signal.action === "UP"
      ? nextPrice > currentPrice
      : nextPrice < currentPrice;

    const grossPayout = won ? contracts : 0;
    const estimatedFee = cost * settings.estimatedFeeRate;
    const netPnL = grossPayout - cost - estimatedFee;

    balance += netPnL;

    if (won) wins++;
    else losses++;

    peakBalance = Math.max(peakBalance, balance);

    const drawdown = peakBalance > 0
      ? (peakBalance - balance) / peakBalance * 100
      : 0;

    maxDrawdown = Math.max(maxDrawdown, drawdown);

    trades.push({
      index: i,
      side: signal.action,
      entryPrice,
      cost,
      won,
      estimatedFee,
      netPnL,
      endingBalance: balance
    });

    if (balance <= 0) break;
  }

  const totalTrades = trades.length;
  const totalPnL = balance - settings.startingBalance;

  return {
    startingBalance: settings.startingBalance,
    endingBalance: Number(balance.toFixed(2)),
    totalPnL: Number(totalPnL.toFixed(2)),
    totalTrades,
    wins,
    losses,
    winRate: totalTrades
      ? Number((wins / totalTrades * 100).toFixed(2))
      : 0,
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    trades
  };
}
