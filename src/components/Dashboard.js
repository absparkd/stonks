// Dashboard component
import { getHoldings, getPortfolioStats } from '../store/portfolio.js';
import { getQuote } from '../api/alphaVantage.js';
import { showToast } from '../main.js';

export async function renderDashboard(container) {
  const holdings = getHoldings();
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Dashboard</h1>
      <p class="page-subtitle">Welcome back — here's your portfolio at a glance</p>
    </div>
    <div class="stats-grid" id="stats-grid">
      <div class="stat-card"><div class="stat-label">Total Value</div><div class="stat-value" id="stat-value">—</div><div class="stat-change" id="stat-change">—</div></div>
      <div class="stat-card"><div class="stat-label">Total Gain / Loss</div><div class="stat-value" id="stat-gainloss">—</div><div class="stat-change" id="stat-gainloss-pct">—</div></div>
      <div class="stat-card"><div class="stat-label">Day's Change</div><div class="stat-value" id="stat-day">—</div><div class="stat-change" id="stat-day-label">Today</div></div>
      <div class="stat-card"><div class="stat-label">Positions</div><div class="stat-value" id="stat-count">${holdings.length}</div><div class="stat-change" style="color:var(--text-muted)">Holdings</div></div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-title">Portfolio Allocation</div>
        <div id="allocation-list">
          ${holdings.length === 0
            ? `<div class="empty-state"><div class="empty-state-icon">📊</div><div class="empty-state-title">No holdings yet</div><p>Go to Portfolio to add stocks</p></div>`
            : `<div class="loading"><div class="spinner"></div><span>Loading prices...</span></div>`}
        </div>
      </div>
      <div class="card">
        <div class="card-title">Top Movers</div>
        <div id="movers-list">
          <div class="loading"><div class="spinner"></div><span>Fetching data...</span></div>
        </div>
      </div>
    </div>
  `;

  if (holdings.length === 0) return;

  // Fetch all quotes
  const key = localStorage.getItem('av_api_key');
  if (!key) {
    document.getElementById('allocation-list').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔑</div>
        <div class="empty-state-title">API Key Required</div>
        <p>Go to <strong>Settings</strong> to enter your Alpha Vantage API key.</p>
      </div>`;
    document.getElementById('movers-list').innerHTML = document.getElementById('allocation-list').innerHTML;
    return;
  }

  const quotePromises = holdings.slice(0, 5).map(h =>
    getQuote(h.ticker).catch(() => null)
  );
  const quotes = await Promise.all(quotePromises);
  const quotesMap = {};
  quotes.forEach((q, i) => { if (q) quotesMap[holdings[i].ticker] = q; });

  // Update stats
  const enriched = holdings.map(h => ({
    ...h,
    currentPrice: quotesMap[h.ticker]?.price || h.avgCost,
    change: quotesMap[h.ticker]?.change || 0,
    changePct: quotesMap[h.ticker]?.changePct || 0,
    marketValue: (quotesMap[h.ticker]?.price || h.avgCost) * h.shares,
    gainLoss: ((quotesMap[h.ticker]?.price || h.avgCost) - h.avgCost) * h.shares,
    gainLossPct: (((quotesMap[h.ticker]?.price || h.avgCost) - h.avgCost) / h.avgCost) * 100,
  }));

  const stats = getPortfolioStats(enriched);
  document.getElementById('stat-value').textContent = fmt(stats.totalValue);
  const gl = stats.totalGainLoss;
  const glEl = document.getElementById('stat-gainloss');
  glEl.textContent = fmt(gl);
  glEl.style.color = gl >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('stat-gainloss-pct').textContent = `${gl >= 0 ? '+' : ''}${stats.totalGainLossPct.toFixed(2)}%`;
  document.getElementById('stat-gainloss-pct').className = `stat-change ${gl >= 0 ? 'up' : 'down'}`;
  document.getElementById('stat-day').textContent = fmt(stats.dayChange);
  document.getElementById('stat-day').style.color = stats.dayChange >= 0 ? 'var(--green)' : 'var(--red)';

  // Allocation list
  const totalVal = enriched.reduce((s, h) => s + h.marketValue, 0);
  document.getElementById('allocation-list').innerHTML = enriched.map(h => {
    const pct = totalVal > 0 ? (h.marketValue / totalVal * 100).toFixed(1) : 0;
    const isUp = h.gainLoss >= 0;
    return `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)">
        <div style="flex:1">
          <div style="font-weight:700;color:var(--accent)">${h.ticker}</div>
          <div class="gauge-bar" style="margin-top:6px"><div class="gauge-fill ${isUp ? 'positive' : 'negative'}" style="width:${pct}%"></div></div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:600">${fmt(h.marketValue)}</div>
          <div style="font-size:12px;color:${isUp ? 'var(--green)' : 'var(--red)'}">${pct}%</div>
        </div>
      </div>`;
  }).join('');

  // Top movers
  const sorted = [...enriched].sort((a, b) => Math.abs(b.gainLossPct) - Math.abs(a.gainLossPct));
  document.getElementById('movers-list').innerHTML = sorted.map(h => {
    const isUp = h.gainLossPct >= 0;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
        <div>
          <div style="font-weight:700;color:var(--accent)">${h.ticker}</div>
          <div style="font-size:12px;color:var(--text-muted)">${h.shares} shares</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:700;color:${isUp ? 'var(--green)' : 'var(--red)'}">${isUp ? '+' : ''}${h.gainLossPct.toFixed(2)}%</div>
          <div style="font-size:12px;color:var(--text-muted)">$${h.currentPrice?.toFixed(2)}</div>
        </div>
      </div>`;
  }).join('');
}

function fmt(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);
}
