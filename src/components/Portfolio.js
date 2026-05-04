// Portfolio component
import { getHoldings, addHolding, removeHolding, getPortfolioStats } from '../store/portfolio.js';
import { getQuote } from '../api/alphaVantage.js';
import { showModal, closeModal, showToast, navigate } from '../main.js';

export async function renderPortfolio(container) {
  const holdings = getHoldings();
  container.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between">
      <div>
        <h1 class="page-title">Portfolio</h1>
        <p class="page-subtitle">Manage your holdings</p>
      </div>
      <button class="btn btn-primary" id="btn-add-holding">+ Add Holding</button>
    </div>

    <div class="stats-grid" id="portfolio-stats">
      <div class="stat-card"><div class="stat-label">Total Value</div><div class="stat-value" id="p-stat-value">—</div></div>
      <div class="stat-card"><div class="stat-label">Total P&L</div><div class="stat-value" id="p-stat-pnl">—</div></div>
      <div class="stat-card"><div class="stat-label">Today's Change</div><div class="stat-value" id="p-stat-day">—</div></div>
      <div class="stat-card"><div class="stat-label">Positions</div><div class="stat-value">${holdings.length}</div></div>
    </div>

    <div class="card" style="padding:0">
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Shares</th>
              <th>Avg Cost</th>
              <th>Current Price</th>
              <th>Market Value</th>
              <th>Gain / Loss</th>
              <th>Change</th>
              <th>Signal</th>
              <th></th>
            </tr>
          </thead>
          <tbody id="holdings-tbody">
            ${holdings.length === 0
              ? `<tr><td colspan="9"><div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">No holdings yet</div><p>Click "Add Holding" to get started</p></div></td></tr>`
              : holdings.map(h => renderHoldingRow(h, null)).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-add-holding').addEventListener('click', showAddModal);

  // Bind remove buttons
  document.querySelectorAll('.btn-remove-holding').forEach(btn => {
    btn.addEventListener('click', () => {
      const ticker = btn.dataset.ticker;
      showConfirmRemove(ticker);
    });
  });

  // Bind analyze buttons
  document.querySelectorAll('.btn-analyze').forEach(btn => {
    btn.addEventListener('click', () => {
      navigate('stockdetail', btn.dataset.ticker);
    });
  });

  // Fetch live prices
  if (holdings.length === 0) return;
  const key = localStorage.getItem('av_api_key');
  if (!key) {
    showToast('Enter your Alpha Vantage API key in Settings to see live prices', 'info');
    return;
  }
  await refreshPrices(holdings);
}

async function refreshPrices(holdings) {
  const tbody = document.getElementById('holdings-tbody');
  if (!tbody) return;
  const quotesMap = {};
  for (const h of holdings) {
    try {
      const q = await getQuote(h.ticker);
      quotesMap[h.ticker] = q;
      const enriched = {
        ...h,
        currentPrice: q.price,
        change: q.change,
        changePct: q.changePct,
        marketValue: q.price * h.shares,
        gainLoss: (q.price - h.avgCost) * h.shares,
        gainLossPct: ((q.price - h.avgCost) / h.avgCost) * 100,
      };
      const row = document.querySelector(`tr[data-ticker="${h.ticker}"]`);
      if (row) row.outerHTML = renderHoldingRow(enriched, q);
    } catch (e) {
      console.warn(e);
    }
  }
  // Rebind event listeners after DOM update
  document.querySelectorAll('.btn-remove-holding').forEach(btn => {
    btn.addEventListener('click', () => showConfirmRemove(btn.dataset.ticker));
  });
  document.querySelectorAll('.btn-analyze').forEach(btn => {
    btn.addEventListener('click', () => navigate('stockdetail', btn.dataset.ticker));
  });

  // Update stats
  const enrichedAll = holdings.map(h => ({
    ...h,
    currentPrice: quotesMap[h.ticker]?.price || h.avgCost,
    marketValue: (quotesMap[h.ticker]?.price || h.avgCost) * h.shares,
    gainLoss: ((quotesMap[h.ticker]?.price || h.avgCost) - h.avgCost) * h.shares,
    gainLossPct: (((quotesMap[h.ticker]?.price || h.avgCost) - h.avgCost) / h.avgCost) * 100,
    change: quotesMap[h.ticker]?.change || 0,
  }));
  const stats = getPortfolioStats(enrichedAll);
  document.getElementById('p-stat-value').textContent = fmt(stats.totalValue);
  const gl = stats.totalGainLoss;
  document.getElementById('p-stat-pnl').textContent = fmt(gl);
  document.getElementById('p-stat-pnl').style.color = gl >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('p-stat-day').textContent = fmt(stats.dayChange);
  document.getElementById('p-stat-day').style.color = stats.dayChange >= 0 ? 'var(--green)' : 'var(--red)';
}

function renderHoldingRow(h, q) {
  const isUp = (h.gainLoss || 0) >= 0;
  const dayUp = (h.changePct || 0) >= 0;
  return `
    <tr data-ticker="${h.ticker}">
      <td><div class="td-symbol">${h.ticker}</div><div class="td-name">${h.name || ''}</div></td>
      <td>${parseFloat(h.shares).toFixed(2)}</td>
      <td>$${parseFloat(h.avgCost).toFixed(2)}</td>
      <td>${h.currentPrice ? '$' + h.currentPrice.toFixed(2) : '<span style="color:var(--text-muted)">—</span>'}</td>
      <td>${h.marketValue ? fmt(h.marketValue) : '—'}</td>
      <td style="color:${isUp ? 'var(--green)' : 'var(--red)'}">
        ${h.gainLoss != null ? (isUp ? '+' : '') + fmt(h.gainLoss) : '—'}
        ${h.gainLossPct != null ? `<br><span style="font-size:12px">${isUp ? '+' : ''}${h.gainLossPct.toFixed(2)}%</span>` : ''}
      </td>
      <td style="color:${dayUp ? 'var(--green)' : 'var(--red)'}">
        ${h.changePct != null ? (dayUp ? '+' : '') + h.changePct.toFixed(2) + '%' : '—'}
      </td>
      <td><span class="badge badge-neutral">—</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-ghost btn-sm btn-analyze" data-ticker="${h.ticker}">Analyze</button>
          <button class="btn btn-danger btn-sm btn-remove-holding" data-ticker="${h.ticker}">✕</button>
        </div>
      </td>
    </tr>`;
}

function showAddModal() {
  showModal(`
    <div class="modal-title">Add Holding</div>
    <div class="settings-section">
      <label class="settings-label">Ticker Symbol</label>
      <input class="input-field" id="m-ticker" placeholder="AAPL" style="width:100%;text-transform:uppercase">
    </div>
    <div class="settings-section">
      <label class="settings-label">Number of Shares</label>
      <input class="input-field" id="m-shares" type="number" placeholder="10" min="0.001" step="0.001" style="width:100%">
    </div>
    <div class="settings-section">
      <label class="settings-label">Average Cost Per Share ($)</label>
      <input class="input-field" id="m-cost" type="number" placeholder="150.00" min="0.01" step="0.01" style="width:100%">
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="m-cancel">Cancel</button>
      <button class="btn btn-primary" id="m-confirm">Add to Portfolio</button>
    </div>
  `);
  document.getElementById('m-ticker').addEventListener('input', e => {
    e.target.value = e.target.value.toUpperCase();
  });
  document.getElementById('m-cancel').addEventListener('click', closeModal);
  document.getElementById('m-confirm').addEventListener('click', () => {
    const ticker = document.getElementById('m-ticker').value.trim().toUpperCase();
    const shares = parseFloat(document.getElementById('m-shares').value);
    const cost = parseFloat(document.getElementById('m-cost').value);
    if (!ticker || isNaN(shares) || isNaN(cost) || shares <= 0 || cost <= 0) {
      showToast('Please fill all fields with valid values', 'error');
      return;
    }
    addHolding(ticker, shares, cost);
    closeModal();
    showToast(`${ticker} added to portfolio!`, 'success');
    renderPortfolio(document.getElementById('main-content'));
  });
}

function showConfirmRemove(ticker) {
  showModal(`
    <div class="modal-title">Remove ${ticker}?</div>
    <p style="color:var(--text-secondary);margin-bottom:20px">This will permanently remove ${ticker} from your portfolio.</p>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="m-cancel">Cancel</button>
      <button class="btn btn-danger" id="m-confirm">Remove</button>
    </div>
  `);
  document.getElementById('m-cancel').addEventListener('click', closeModal);
  document.getElementById('m-confirm').addEventListener('click', () => {
    removeHolding(ticker);
    closeModal();
    showToast(`${ticker} removed from portfolio`, 'info');
    renderPortfolio(document.getElementById('main-content'));
  });
}

function fmt(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);
}
