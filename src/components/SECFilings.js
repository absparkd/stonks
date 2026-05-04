// SEC Filings component
import { getRecentFilings } from '../api/secEdgar.js';
import { getHoldings } from '../store/portfolio.js';
import { showToast } from '../main.js';

export async function renderSECFilings(container) {
  const holdings = getHoldings();
  const defaultTicker = holdings[0]?.ticker || 'AAPL';

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">SEC Filings</h1>
      <p class="page-subtitle">Official EDGAR filings — 10-K, 10-Q, 8-K and more (no API key required)</p>
    </div>

    <div class="search-bar">
      <input class="input-field" id="sec-ticker" placeholder="Enter ticker (e.g. AAPL)" value="${defaultTicker}">
      <button class="btn btn-primary" id="btn-fetch-sec">Search Filings</button>
    </div>

    ${holdings.length > 0 ? `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px">
      ${holdings.map(h => `<button class="ticker-chip sec-quick" data-ticker="${h.ticker}">${h.ticker}</button>`).join('')}
    </div>` : ''}

    <div id="sec-content">
      <div class="loading"><div class="spinner"></div><span>Loading filings...</span></div>
    </div>
  `;

  document.getElementById('btn-fetch-sec').addEventListener('click', () => {
    const t = document.getElementById('sec-ticker').value.trim().toUpperCase();
    if (t) loadFilings(t);
  });
  document.getElementById('sec-ticker').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const t = e.target.value.trim().toUpperCase();
      if (t) loadFilings(t);
    }
  });
  document.querySelectorAll('.sec-quick').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('sec-ticker').value = btn.dataset.ticker;
      loadFilings(btn.dataset.ticker);
    });
  });

  await loadFilings(defaultTicker);
}

async function loadFilings(ticker) {
  const content = document.getElementById('sec-content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div><span>Fetching EDGAR filings for ${ticker}...</span></div>`;

  try {
    const { cik, name, filings } = await getRecentFilings(ticker);

    if (!filings.length) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">No filings found</div></div>`;
      return;
    }

    // Summary cards
    const counts = {};
    filings.forEach(f => { counts[f.form] = (counts[f.form] || 0) + 1; });
    const latest10K = filings.find(f => f.form === '10-K');
    const latest10Q = filings.find(f => f.form === '10-Q');
    const latest8K = filings.find(f => f.form === '8-K');

    content.innerHTML = `
      <div style="margin-bottom:20px">
        <div style="font-size:18px;font-weight:700;margin-bottom:4px">${name}</div>
        <div style="font-size:13px;color:var(--text-muted)">CIK: ${cik} · ${filings.length} filings shown</div>
      </div>

      <div class="three-col" style="margin-bottom:24px">
        ${latest10K ? `
        <div class="stat-card">
          <div class="stat-label">Latest Annual Report</div>
          <div style="display:inline-block;margin:6px 0"><span class="filing-type filing-10k">10-K</span></div>
          <div style="font-size:15px;font-weight:700">${latest10K.date}</div>
          <div style="font-size:12px;color:${latest10K.isNew ? 'var(--green)' : 'var(--text-muted)'};margin-top:4px">
            ${latest10K.isNew ? '🟢 Filed within 30 days' : `${latest10K.daysAgo} days ago`}
          </div>
          <a href="${latest10K.docUrl}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="margin-top:10px;display:inline-flex">View →</a>
        </div>` : '<div class="stat-card"><div class="stat-label">10-K</div><div style="color:var(--text-muted);font-size:13px">No recent filing</div></div>'}

        ${latest10Q ? `
        <div class="stat-card">
          <div class="stat-label">Latest Quarterly Report</div>
          <div style="display:inline-block;margin:6px 0"><span class="filing-type filing-10q">10-Q</span></div>
          <div style="font-size:15px;font-weight:700">${latest10Q.date}</div>
          <div style="font-size:12px;color:${latest10Q.isNew ? 'var(--green)' : 'var(--text-muted)'};margin-top:4px">
            ${latest10Q.isNew ? '🟢 Filed within 30 days' : `${latest10Q.daysAgo} days ago`}
          </div>
          <a href="${latest10Q.docUrl}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="margin-top:10px;display:inline-flex">View →</a>
        </div>` : '<div class="stat-card"><div class="stat-label">10-Q</div><div style="color:var(--text-muted);font-size:13px">No recent filing</div></div>'}

        ${latest8K ? `
        <div class="stat-card">
          <div class="stat-label">Latest Current Report</div>
          <div style="display:inline-block;margin:6px 0"><span class="filing-type filing-8k">8-K</span></div>
          <div style="font-size:15px;font-weight:700">${latest8K.date}</div>
          <div style="font-size:12px;color:${latest8K.isNew ? 'var(--green)' : 'var(--text-muted)'};margin-top:4px">
            ${latest8K.isNew ? '🟢 Filed within 30 days' : `${latest8K.daysAgo} days ago`}
          </div>
          <a href="${latest8K.docUrl}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="margin-top:10px;display:inline-flex">View →</a>
        </div>` : '<div class="stat-card"><div class="stat-label">8-K</div><div style="color:var(--text-muted);font-size:13px">No recent filing</div></div>'}
      </div>

      <div class="card" style="padding:0">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
          <div class="card-title" style="margin:0">All Recent Filings</div>
          <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=&dateb=&owner=include&count=40"
            target="_blank" rel="noopener" class="btn btn-ghost btn-sm">View on EDGAR ↗</a>
        </div>
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Date Filed</th>
                <th>Form Type</th>
                <th>Accession #</th>
                <th>Age</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${filings.map(f => `
                <tr>
                  <td style="font-weight:600">${f.date}</td>
                  <td>
                    <span class="filing-type ${getFilingClass(f.form)} ${f.isNew ? 'filing-new' : ''}">${f.form}</span>
                  </td>
                  <td style="font-family:monospace;font-size:12px;color:var(--text-muted)">${f.accNum}</td>
                  <td style="font-size:13px;color:${f.isNew ? 'var(--green)' : 'var(--text-muted)'}">
                    ${f.isNew ? '🟢 ' : ''}${f.daysAgo}d ago
                  </td>
                  <td>
                    <a href="${f.docUrl}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">View →</a>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (e) {
    console.error(e);
    content.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">❌</div>
        <div class="empty-state-title">Could not load filings</div>
        <p style="color:var(--text-muted)">${e.message}</p>
      </div>`;
    showToast(`EDGAR error: ${e.message}`, 'error');
  }
}

function getFilingClass(form) {
  if (form === '10-K') return 'filing-10k';
  if (form === '10-Q') return 'filing-10q';
  if (form === '8-K') return 'filing-8k';
  return 'filing-other';
}
