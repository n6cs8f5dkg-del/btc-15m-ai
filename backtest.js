
import { analyzeMarket } from "./strategy.js";

const DEFAULTS = {
  startingBalance: 50,
  maxAllInCost: 20,
  estimatedFeeRate: 0.02,
  minimumCandles: 22
};

export function runBacktest(candles, options = {}) {
  const settings = { ...DEFAULTS, ...options };

  let balance = Number(settings.startingBalance);
  const startingBalance = balance;
  let peakBalance = balance;
  let maxDrawdown = 0;

  let wins = 0;
  let losses = 0;
  let skipped = 0;

  const trades = [];

  if (!Array.isArray(candles) ||
      candles.length < settings.minimumCandles + 1) {
    return { error: "Not enough historical candles." };
  }

  if (
    !Number.isFinite(balance) ||
    balance <= 0 ||
    !Number.isFinite(settings.maxAllInCost) ||
    settings.maxAllInCost <= 0 ||
    !Number.isFinite(settings.estimatedFeeRate) ||
    settings.estimatedFeeRate < 0
  ) {
    return { error: "Invalid backtest settings." };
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

    if (
      !signal ||
      !["UP", "DOWN"].includes(signal.action)
    ) {
      skipped++;
      continue;
    }

    const entryPrice = Number(signal.entryPrice);
    const currentPrice = Number(candles[i].close);
    const nextPrice = Number(candles[i + 1].close);

    if (
      !Number.isFinite(entryPrice) ||
      entryPrice <= 0 ||
      entryPrice >= 1 ||
      !Number.isFinite(currentPrice) ||
      !Number.isFinite(nextPrice) ||
      currentPrice <= 0 ||
      nextPrice <= 0
    ) {
      skipped++;
      continue;
    }

    // Total spend includes estimated fees.
    const allInBudget = Math.min(
      settings.maxAllInCost,
      balance
    );

    // Reserve part of the budget for estimated fees.
    const contractCost =
      allInBudget / (1 + settings.estimatedFeeRate);

    const estimatedFee =
      allInBudget - contractCost;

    const contracts = contractCost / entryPrice;

    const won = signal.action === "UP"
      ? nextPrice > currentPrice
      : nextPrice < currentPrice;

    // Simplified binary-contract settlement assumption.
    const payout = won ? contracts : 0;

    const netPnL = payout - allInBudget;

    balance += netPnL;

    if (won) wins++;
    else losses++;

    peakBalance = Math.max(peakBalance, balance);

    const drawdown = peakBalance > 0
      ? ((peakBalance - balance) / peakBalance) * 100
      : 0;

    maxDrawdown = Math.max(maxDrawdown, drawdown);

    trades.push({
      candleIndex: i,
      side: signal.action,
      entryPrice,
      contracts: Number(contracts.toFixed(4)),
      contractCost: Number(contractCost.toFixed(2)),
      estimatedFee: Number(estimatedFee.toFixed(2)),
      totalSpent: Number(allInBudget.toFixed(2)),
      outcome: won ? "WIN" : "LOSS",
      netPnL: Number(netPnL.toFixed(2)),
      endingBalance: Number(balance.toFixed(2))
    });

    if (balance <= 0) break;
  }

  const totalTrades = trades.length;
  const totalPnL = balance - startingBalance;

  return {
    mode: "SIMULATION_ONLY",
    startingBalance,
    endingBalance: Number(balance.toFixed(2)),
    totalPnL: Number(totalPnL.toFixed(2)),
    totalTrades,
    wins,
    losses,
    skipped,
    winRate: totalTrades
      ? Number((wins / totalTrades * 100).toFixed(2))
      : 0,
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    maxAllInCost: settings.maxAllInCost,
    estimatedFeeRate: settings.estimatedFeeRate,
    trades
  };
}
