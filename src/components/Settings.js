// Settings component
import { showToast } from '../main.js';

export function renderSettings(container) {
  const avKey = localStorage.getItem('av_api_key') || '';
  const fhKey = localStorage.getItem('finnhub_api_key') || '';

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Settings</h1>
      <p class="page-subtitle">Configure your API keys and preferences</p>
    </div>

    <div style="max-width:600px">

      <div class="card" style="margin-bottom:20px">
        <div class="card-title">Alpha Vantage API Key</div>
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;line-height:1.7">
          Required for live stock prices, technical indicators (RSI, MACD, SMA), and company fundamentals.
          Free tier: <strong>25 requests/day</strong>.
        </p>
        <div class="settings-section">
          <label class="settings-label">API Key</label>
          <div style="display:flex;gap:10px">
            <input class="input-field" id="av-key-input" type="password"
              placeholder="Enter your Alpha Vantage API key..."
              value="${avKey}" style="flex:1">
            <button class="btn btn-ghost btn-sm" id="btn-toggle-av">Show</button>
          </div>
          <div class="settings-hint">
            Get a free key at <a href="https://www.alphavantage.co/support/#api-key" target="_blank" rel="noopener"
              style="color:var(--accent)">alphavantage.co</a>
          </div>
        </div>
        <div style="display:flex;gap:10px;margin-top:8px">
          <button class="btn btn-primary" id="btn-save-av">Save Key</button>
          <button class="btn btn-ghost" id="btn-test-av">Test Connection</button>
          ${avKey ? `<button class="btn btn-danger" id="btn-clear-av">Clear</button>` : ''}
        </div>
        ${avKey ? `<div style="margin-top:12px;font-size:13px;color:var(--green)">✓ API key configured</div>` : ''}
      </div>

      <div class="card" style="margin-bottom:20px">
        <div class="card-title">Finnhub API Key <span style="font-size:11px;color:var(--text-muted);font-weight:400">(Optional)</span></div>
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;line-height:1.7">
          Used as a fallback news source when Finviz requests are blocked. Free tier available.
        </p>
        <div class="settings-section">
          <label class="settings-label">API Key</label>
          <div style="display:flex;gap:10px">
            <input class="input-field" id="fh-key-input" type="password"
              placeholder="Enter your Finnhub API key..."
              value="${fhKey}" style="flex:1">
            <button class="btn btn-ghost btn-sm" id="btn-toggle-fh">Show</button>
          </div>
          <div class="settings-hint">
            Get a free key at <a href="https://finnhub.io" target="_blank" rel="noopener"
              style="color:var(--accent)">finnhub.io</a>
          </div>
        </div>
        <div style="display:flex;gap:10px;margin-top:8px">
          <button class="btn btn-primary" id="btn-save-fh">Save Key</button>
          ${fhKey ? `<button class="btn btn-danger" id="btn-clear-fh">Clear</button>` : ''}
        </div>
        ${fhKey ? `<div style="margin-top:12px;font-size:13px;color:var(--green)">✓ Finnhub key configured</div>` : ''}
      </div>

      <div class="card" style="margin-bottom:20px">
        <div class="card-title">Data Sources</div>
        <div style="display:flex;flex-direction:column;gap:12px;font-size:13px">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:var(--bg-card);border-radius:var(--radius-sm)">
            <div>
              <div style="font-weight:600">Alpha Vantage</div>
              <div style="color:var(--text-muted)">Stock prices, technicals, fundamentals</div>
            </div>
            <span class="badge ${avKey ? 'badge-buy' : 'badge-sell'}">${avKey ? 'Connected' : 'No Key'}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:var(--bg-card);border-radius:var(--radius-sm)">
            <div>
              <div style="font-weight:600">Finviz (via proxy)</div>
              <div style="color:var(--text-muted)">News headlines for sentiment analysis</div>
            </div>
            <span class="badge badge-hold">No key needed</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:var(--bg-card);border-radius:var(--radius-sm)">
            <div>
              <div style="font-weight:600">Finnhub</div>
              <div style="color:var(--text-muted)">News fallback source</div>
            </div>
            <span class="badge ${fhKey ? 'badge-buy' : 'badge-neutral'}">${fhKey ? 'Connected' : 'Optional'}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:var(--bg-card);border-radius:var(--radius-sm)">
            <div>
              <div style="font-weight:600">SEC EDGAR</div>
              <div style="color:var(--text-muted)">Official SEC filings database</div>
            </div>
            <span class="badge badge-buy">Always Available</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Danger Zone</div>
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px">
          Clear all portfolio data and settings from your browser.
        </p>
        <button class="btn btn-danger" id="btn-clear-all">Clear All Data</button>
      </div>
    </div>
  `;

  // Toggle visibility
  setupToggle('btn-toggle-av', 'av-key-input');
  setupToggle('btn-toggle-fh', 'fh-key-input');

  // Save AV key
  document.getElementById('btn-save-av').addEventListener('click', () => {
    const k = document.getElementById('av-key-input').value.trim();
    if (!k) { showToast('Please enter a key', 'error'); return; }
    localStorage.setItem('av_api_key', k);
    showToast('Alpha Vantage key saved!', 'success');
    renderSettings(container);
  });

  // Test AV key
  document.getElementById('btn-test-av').addEventListener('click', async () => {
    const k = document.getElementById('av-key-input').value.trim();
    if (!k) { showToast('Enter a key first', 'error'); return; }
    localStorage.setItem('av_api_key', k);
    showToast('Testing connection...', 'info');
    try {
      const { getQuote } = await import('../api/alphaVantage.js');
      await getQuote('IBM');
      showToast('✓ Alpha Vantage connected successfully!', 'success');
    } catch (e) {
      showToast(`Connection failed: ${e.message}`, 'error');
    }
  });

  // Clear AV key
  document.getElementById('btn-clear-av')?.addEventListener('click', () => {
    localStorage.removeItem('av_api_key');
    showToast('Alpha Vantage key cleared', 'info');
    renderSettings(container);
  });

  // Save FH key
  document.getElementById('btn-save-fh').addEventListener('click', () => {
    const k = document.getElementById('fh-key-input').value.trim();
    if (!k) { showToast('Please enter a key', 'error'); return; }
    localStorage.setItem('finnhub_api_key', k);
    showToast('Finnhub key saved!', 'success');
    renderSettings(container);
  });

  // Clear FH key
  document.getElementById('btn-clear-fh')?.addEventListener('click', () => {
    localStorage.removeItem('finnhub_api_key');
    showToast('Finnhub key cleared', 'info');
    renderSettings(container);
  });

  // Clear all
  document.getElementById('btn-clear-all').addEventListener('click', () => {
    if (confirm('This will delete your entire portfolio and all settings. Are you sure?')) {
      localStorage.clear();
      showToast('All data cleared', 'info');
      renderSettings(container);
    }
  });
}

function setupToggle(btnId, inputId) {
  document.getElementById(btnId)?.addEventListener('click', () => {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (input.type === 'password') {
      input.type = 'text';
      btn.textContent = 'Hide';
    } else {
      input.type = 'password';
      btn.textContent = 'Show';
    }
  });
}
