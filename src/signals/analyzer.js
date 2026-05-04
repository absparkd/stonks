// Buy/Sell Signal Analyzer
// Combines RSI + MACD + SMA + sentiment into composite signal

export function analyzeSignals({ rsi, macd, sma20, sma50, price, sentiment, overview }) {
  const reasons = [];
  let bullScore = 0;
  let bearScore = 0;

  // ─── RSI Analysis ──────────────────────────────
  if (rsi !== null && !isNaN(rsi)) {
    if (rsi < 30) {
      bullScore += 3;
      reasons.push({ type: 'bull', text: `RSI ${rsi.toFixed(1)} — Oversold, potential reversal upward` });
    } else if (rsi < 45) {
      bullScore += 1.5;
      reasons.push({ type: 'bull', text: `RSI ${rsi.toFixed(1)} — Below midpoint, bullish bias` });
    } else if (rsi > 70) {
      bearScore += 3;
      reasons.push({ type: 'bear', text: `RSI ${rsi.toFixed(1)} — Overbought, potential pullback` });
    } else if (rsi > 60) {
      bearScore += 1.5;
      reasons.push({ type: 'bear', text: `RSI ${rsi.toFixed(1)} — Elevated, watch for reversal` });
    } else {
      reasons.push({ type: 'neutral', text: `RSI ${rsi.toFixed(1)} — Neutral zone` });
    }
  }

  // ─── MACD Analysis ─────────────────────────────
  if (macd) {
    if (macd.macd > macd.signal && macd.hist > 0) {
      bullScore += 2;
      reasons.push({ type: 'bull', text: `MACD above signal line — Bullish momentum confirmed` });
    } else if (macd.macd < macd.signal && macd.hist < 0) {
      bearScore += 2;
      reasons.push({ type: 'bear', text: `MACD below signal line — Bearish momentum confirmed` });
    }
    if (macd.crossover > 0.05) {
      bullScore += 1.5;
      reasons.push({ type: 'bull', text: `MACD bullish crossover detected` });
    } else if (macd.crossover < -0.05) {
      bearScore += 1.5;
      reasons.push({ type: 'bear', text: `MACD bearish crossover detected` });
    }
  }

  // ─── SMA Analysis ──────────────────────────────
  if (price && sma20 && !isNaN(sma20)) {
    if (price > sma20) {
      bullScore += 1;
      reasons.push({ type: 'bull', text: `Price $${price.toFixed(2)} above 20-day SMA ($${sma20.toFixed(2)})` });
    } else {
      bearScore += 1;
      reasons.push({ type: 'bear', text: `Price $${price.toFixed(2)} below 20-day SMA ($${sma20.toFixed(2)})` });
    }
  }
  if (price && sma50 && !isNaN(sma50)) {
    if (price > sma50) {
      bullScore += 1;
      reasons.push({ type: 'bull', text: `Price above 50-day SMA ($${sma50.toFixed(2)}) — Long-term uptrend` });
    } else {
      bearScore += 1;
      reasons.push({ type: 'bear', text: `Price below 50-day SMA ($${sma50.toFixed(2)}) — Long-term downtrend` });
    }
  }

  // ─── Sentiment Analysis ─────────────────────────
  if (sentiment !== null && sentiment !== undefined) {
    if (sentiment > 0.3) {
      bullScore += 2;
      reasons.push({ type: 'bull', text: `News sentiment strongly bullish (${(sentiment * 100).toFixed(0)}% positive)` });
    } else if (sentiment > 0.1) {
      bullScore += 1;
      reasons.push({ type: 'bull', text: `News sentiment slightly bullish` });
    } else if (sentiment < -0.3) {
      bearScore += 2;
      reasons.push({ type: 'bear', text: `News sentiment strongly bearish (${(Math.abs(sentiment) * 100).toFixed(0)}% negative)` });
    } else if (sentiment < -0.1) {
      bearScore += 1;
      reasons.push({ type: 'bear', text: `News sentiment slightly bearish` });
    }
  }

  // ─── Analyst Target ─────────────────────────────
  if (overview && price && overview.analystTarget && !isNaN(overview.analystTarget)) {
    const upside = ((overview.analystTarget - price) / price) * 100;
    if (upside > 15) {
      bullScore += 1.5;
      reasons.push({ type: 'bull', text: `Analyst target $${overview.analystTarget.toFixed(2)} implies ${upside.toFixed(1)}% upside` });
    } else if (upside < -10) {
      bearScore += 1;
      reasons.push({ type: 'bear', text: `Analyst target implies ${Math.abs(upside).toFixed(1)}% downside` });
    }
  }

  // ─── Composite Signal ───────────────────────────
  const totalScore = bullScore + bearScore;
  const bullPct = totalScore > 0 ? bullScore / totalScore : 0.5;
  const confidence = Math.min(100, Math.round(Math.abs(bullScore - bearScore) / Math.max(totalScore, 1) * 100));

  let signal = 'HOLD';
  if (bullScore >= 7 && bullScore > bearScore * 2) signal = 'STRONG BUY';
  else if (bullScore > bearScore + 2) signal = 'BUY';
  else if (bearScore >= 7 && bearScore > bullScore * 2) signal = 'STRONG SELL';
  else if (bearScore > bullScore + 2) signal = 'SELL';

  const signalClass = signal.includes('BUY') ? 'buy' : signal.includes('SELL') ? 'sell' : 'hold';

  return {
    signal,
    signalClass,
    bullScore: parseFloat(bullScore.toFixed(1)),
    bearScore: parseFloat(bearScore.toFixed(1)),
    bullPct: parseFloat((bullPct * 100).toFixed(1)),
    confidence,
    reasons: reasons.slice(0, 6),
  };
}
