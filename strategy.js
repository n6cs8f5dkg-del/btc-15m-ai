
/*
 * BTC 15-Minute Strategy Engine
 *
 * Evaluates historical BTC candles and Kalshi prices.
 * Returns UP, DOWN, or NO TRADE.
 *
 * This is a rules-based research prototype,
 * NOT a validated or autonomous AI trading system.
 */

const CONFIG = {
  fastEMA: 5,
  slowEMA: 12,
  rsiPeriod: 7,
  minimumCandles: 20,
  minimumConfidence: 70,
  minimumEdge: 0.05
};

function ema(values, period) {
  if (values.length < period) return null;

  const multiplier = 2 / (period + 1);

  let result = values
    .slice(0, period)
    .reduce((sum, value) => sum + value, 0) / period;

  for (let i = period; i < values.length; i++) {
    result =
      values[i] * multiplier +
      result * (1 - multiplier);
  }

  return result;
}

function calculateRSI(values, period) {
  if (values.length <= period) return null;

  let gains = 0;
  let losses = 0;

  for (let i = values.length - period; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    if (change > 0) gains += change;
    if (change < 0) losses += Math.abs(change);
  }

  if (losses === 0) return 100;

  const averageGain = gains / period;
  const averageLoss = losses / period;

  const relativeStrength = averageGain / averageLoss;

  return 100 - (100 / (1 + relativeStrength));
}

function calculateMomentum(values, periods = 5) {
  if (values.length <= periods) return null;

  const previous = values[values.length - 1 - periods];
  const latest = values[values.length - 1];

  return ((latest - previous) / previous) * 100;
}

export function analyzeMarket({
  candles,
  yesAsk,
  noAsk
}) {
  if (!Array.isArray(candles) ||
      candles.length < CONFIG.minimumCandles) {
    return {
      action: "NO TRADE",
      confidence: 0,
      reason: "Not enough historical candle data."
    };
  }

  const closes = candles
    .map(candle => Number(candle.close))
    .filter(value => Number.isFinite(value) && value > 0);

  if (closes.length < CONFIG.minimumCandles) {
    return {
      action: "NO TRADE",
      confidence: 0,
      reason: "Invalid or incomplete candle data."
    };
  }

  const fast = ema(closes, CONFIG.fastEMA);
  const slow = ema(closes, CONFIG.slowEMA);
  const rsi = calculateRSI(closes, CONFIG.rsiPeriod);
  const momentum = calculateMomentum(closes);

  if ([fast, slow, rsi, momentum].some(
    value => value === null || !Number.isFinite(value)
  )) {
    return {
      action: "NO TRADE",
      confidence: 0,
      reason: "Indicator calculation failed."
    };
  }

  let upScore = 0;
  let downScore = 0;

  if (fast > slow) upScore += 30;
  if (fast < slow) downScore += 30;

  if (momentum > 0) upScore += 25;
  if (momentum < 0) downScore += 25;

  if (rsi > 50 && rsi < 70) upScore += 20;
  if (rsi < 50 && rsi > 30) downScore += 20;

  if (closes[closes.length - 1] > fast) upScore += 15;
  if (closes[closes.length - 1] < fast) downScore += 15;

  const totalScore = Math.max(upScore, downScore);
  const direction = upScore > downScore ? "UP" :
    downScore > upScore ? "DOWN" : "NO TRADE";

  const confidence = Math.round(totalScore);

  if (direction === "NO TRADE" ||
      confidence < CONFIG.minimumConfidence) {
    return {
      action: "NO TRADE",
      confidence,
      indicators: { fastEMA: fast, slowEMA: slow, rsi, momentum },
      reason: "Directional evidence is insufficient."
    };
  }

  const ask = Number(direction === "UP" ? yesAsk : noAsk);

  if (!Number.isFinite(ask) || ask <= 0 || ask >= 1) {
    return {
      action: "NO TRADE",
      confidence,
      reason: "A valid Kalshi entry price is unavailable."
    };
  }

  /*
   * This is only a heuristic score, not a calibrated
   * probability of winning. It must be validated through
   * historical backtesting before use.
   */
  const estimatedProbability = confidence / 100;
  const estimatedEdge = estimatedProbability - ask;

  if (estimatedEdge < CONFIG.minimumEdge) {
    return {
      action: "NO TRADE",
      confidence,
      estimatedEdge,
      reason: "Estimated advantage over market price is too small."
    };
  }

  return {
    action: direction,
    confidence,
    estimatedEdge,
    entryPrice: ask,
    indicators: {
      fastEMA: fast,
      slowEMA: slow,
      rsi,
      momentum
    },
    reason: "Directional rules and minimum edge threshold passed."
  };
}
