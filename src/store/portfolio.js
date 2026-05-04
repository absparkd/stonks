// Portfolio store — localStorage backed

const KEY = 'stonks_portfolio';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch { return []; }
}

function save(holdings) {
  localStorage.setItem(KEY, JSON.stringify(holdings));
}

export function getHoldings() {
  return load();
}

export function addHolding(ticker, shares, avgCost, name = '') {
  const holdings = load();
  const existing = holdings.find(h => h.ticker === ticker.toUpperCase());
  if (existing) {
    // Average down/up
    const totalShares = existing.shares + shares;
    const totalCost = existing.shares * existing.avgCost + shares * avgCost;
    existing.avgCost = totalCost / totalShares;
    existing.shares = totalShares;
  } else {
    holdings.push({
      ticker: ticker.toUpperCase(),
      name,
      shares: parseFloat(shares),
      avgCost: parseFloat(avgCost),
      addedAt: new Date().toISOString(),
    });
  }
  save(holdings);
  return holdings;
}

export function updateHolding(ticker, shares, avgCost) {
  const holdings = load();
  const h = holdings.find(h => h.ticker === ticker.toUpperCase());
  if (h) {
    h.shares = parseFloat(shares);
    h.avgCost = parseFloat(avgCost);
  }
  save(holdings);
  return holdings;
}

export function removeHolding(ticker) {
  const holdings = load().filter(h => h.ticker !== ticker.toUpperCase());
  save(holdings);
  return holdings;
}

export function updatePrices(quotesMap) {
  // quotesMap: { AAPL: { price, change, changePct }, ... }
  const holdings = load();
  holdings.forEach(h => {
    const q = quotesMap[h.ticker];
    if (q) {
      h.currentPrice = q.price;
      h.change = q.change;
      h.changePct = q.changePct;
      h.marketValue = q.price * h.shares;
      h.gainLoss = (q.price - h.avgCost) * h.shares;
      h.gainLossPct = ((q.price - h.avgCost) / h.avgCost) * 100;
    }
  });
  save(holdings);
  return holdings;
}

export function getPortfolioStats(holdings) {
  const totalValue = holdings.reduce((s, h) => s + (h.marketValue || 0), 0);
  const totalCost = holdings.reduce((s, h) => s + h.avgCost * h.shares, 0);
  const totalGainLoss = totalValue - totalCost;
  const totalGainLossPct = totalCost > 0 ? (totalGainLoss / totalCost) * 100 : 0;
  const dayChange = holdings.reduce((s, h) => s + (h.change || 0) * h.shares, 0);
  return { totalValue, totalCost, totalGainLoss, totalGainLossPct, dayChange, count: holdings.length };
}
