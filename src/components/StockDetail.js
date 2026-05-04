// Stock Detail — Chart + Signals + Fundamentals
import { createChart, CandlestickSeries, LineSeries } from 'lightweight-charts';
import { getQuote, getTimeSeries, getRSI, getMACD, getSMA, getCompanyOverview, formatMarketCap } from '../api/alphaVantage.js';
import { fetchFinvizNews, scoreSentiment } from '../api/sentiment.js';
import { analyzeSignals } from '../signals/analyzer.js';
import { showToast } from '../main.js';
import { getHoldings } from '../store/portfolio.js';

let chartInstance = null;

export async function renderStockDetail(container, initialTicker) {
  const holdings = getHoldings();
  const defaultTicker = initialTicker || holdings[0]?.ticker || 'AAPL';

  container.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div>
        <h1 class="page-title" id="detail-title">Stock Analysis</h1>
        <p class="page-subtitle" id="detail-subtitle">Technical signals, fundamentals & sentiment</p>
      </div>
      <div class="search-bar" style="margin:0;flex:0">
        <input class="input-field" id="ticker-input" placeholder="Enter ticker..." value="${defaultTicker}" style="width:160px">
        <button class="btn btn-primary" id="btn-analyze">Analyze</button>
      </div>
    </div>
    <div id="analysis-content">
      <div class="loading"><div class="spinner"></div><span>Loading analysis...</span></div>
    </div>
  `;

  document.getElementById('btn-analyze').addEventListener('click', () => {
    const t = document.getElementById('ticker-input').value.trim().toUpperCase();
    if (t) loadAnalysis(t);
  });
  document.getElementById('ticker-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const t = e.target.value.trim().toUpperCase();
      if (t) loadAnalysis(t);
    }
  });

  await loadAnalysis(defaultTicker);
}

async function loadAnalysis(ticker) {
  const content = document.getElementById('analysis-content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div><span>Analyzing ${ticker}...</span></div>`;

  const key = localStorage.getItem('av_api_key');
  if (!key) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔑</div><div class="empty-state-title">API Key Required</div><p>Go to <strong>Settings</strong> to enter your Alpha Vantage API key.</p></div>`;
    return;
  }

  try {
    // Fetch in parallel (AV free tier: stagger slightly)
    const [quote, overview] = await Promise.all([
      getQuote(ticker).catch(() => null),
      getCompanyOverview(ticker).catch(() => null),
    ]);

    if (!quote) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-title">Symbol not found</div><p>Try AAPL, MSFT, GOOGL, TSLA, etc.</p></div>`;
      return;
    }

    document.getElementById('detail-title').textContent = `${ticker} — ${overview?.name || ticker}`;
    document.getElementById('detail-subtitle').textContent = overview ? `${overview.sector} · ${overview.industry}` : 'Stock Analysis';

    // Show skeleton layout first
    buildLayout(content, ticker, quote, overview);

    // Then fetch technical data (stagger for rate limits)
    const [timeSeries, rsiData, macdData, sma20Data, sma50Data] = await Promise.allSettled([
      getTimeSeries(ticker, 'daily'),
      getRSI(ticker),
      getMACD(ticker),
      getSMA(ticker, 20),
      getSMA(ticker, 50),
    ]);

    const ts = timeSeries.status === 'fulfilled' ? timeSeries.value : null;
    const rsi = rsiData.status === 'fulfilled' ? rsiData.value : null;
    const macd = macdData.status === 'fulfilled' ? macdData.value : null;
    const sma20 = sma20Data.status === 'fulfilled' ? sma20Data.value : null;
    const sma50 = sma50Data.status === 'fulfilled' ? sma50Data.value : null;

    // Render chart
    if (ts) renderChart(ts, sma20?.series, sma50?.series);

    // Fetch sentiment
    const newsItems = await fetchFinvizNews(ticker).catch(() => []);
    const sentiment = scoreSentiment(newsItems);

    // Generate signal
    const signal = analyzeSignals({
      rsi: rsi?.latest,
      macd: macd ? { macd: macd.macd, signal: macd.signal, hist: macd.hist, crossover: macd.crossover } : null,
      sma20: sma20?.latest,
      sma50: sma50?.latest,
      price: quote.price,
      sentiment: sentiment.score,
      overview,
    });

    // Update signal card
    updateSignalCard(signal);

    // Update indicators
    updateIndicators(rsi?.latest, macd, sma20?.latest, sma50?.latest, quote.price);

  } catch (e) {
    console.error(e);
    if (e.message === 'RATE_LIMIT') {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⏱️</div><div class="empty-state-title">Rate Limit Reached</div><p>Alpha Vantage free tier allows 25 requests/day. Wait a bit and try again, or upgrade your plan.</p></div>`;
    } else {
      showToast(`Error: ${e.message}`, 'error');
    }
  }
}

function buildLayout(container, ticker, quote, overview) {
  const isUp = quote.change >= 0;
  const changePct = parseFloat(quote.changePct) || 0;
  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:20px;margin-bottom:20px;flex-wrap:wrap">
      <div>
        <div style="font-size:42px;font-weight:900;letter-spacing:-2px">${quote.price ? '$' + quote.price.toFixed(2) : '—'}</div>
        <div style="color:${isUp ? 'var(--green)' : 'var(--red)'};font-size:16px;font-weight:600">
          ${isUp ? '▲' : '▼'} ${Math.abs(quote.change).toFixed(2)} (${Math.abs(changePct).toFixed(2)}%) Today
        </div>
      </div>
      ${overview ? `
      <div style="display:flex;gap:24px;flex-wrap:wrap">
        <div><div class="stat-label">Market Cap</div><div style="font-weight:600">${formatMarketCap(overview.marketCap)}</div></div>
        <div><div class="stat-label">P/E Ratio</div><div style="font-weight:600">${isNaN(overview.pe) ? 'N/A' : overview.pe.toFixed(2)}</div></div>
        <div><div class="stat-label">EPS</div><div style="font-weight:600">${isNaN(overview.eps) ? 'N/A' : '$' + overview.eps.toFixed(2)}</div></div>
        <div><div class="stat-label">52W Range</div><div style="font-weight:600">$${overview.week52Low?.toFixed(0)} – $${overview.week52High?.toFixed(0)}</div></div>
        <div><div class="stat-label">Beta</div><div style="font-weight:600">${isNaN(overview.beta) ? 'N/A' : overview.beta.toFixed(2)}</div></div>
        <div><div class="stat-label">Target</div><div style="font-weight:600;color:var(--accent)">${overview.analystTarget ? '$' + overview.analystTarget.toFixed(2) : 'N/A'}</div></div>
      </div>` : ''}
    </div>

    <div class="detail-grid">
      <div>
        <div class="chart-toolbar" id="chart-toolbar">
          <button class="chart-btn active" data-interval="daily">1D</button>
          <button class="chart-btn" data-interval="weekly">1W</button>
          <button class="chart-btn" data-interval="monthly">1M</button>
        </div>
        <div class="chart-container" id="chart-container"></div>

        <div style="margin-top:16px" class="card">
          <div class="card-title">Technical Indicators</div>
          <div id="indicators-panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px">
            <div class="loading"><div class="spinner"></div></div>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="signal-card" id="signal-card">
          <div class="card-title">AI Signal</div>
          <div class="loading"><div class="spinner"></div></div>
        </div>

        ${overview?.description ? `
        <div class="card">
          <div class="card-title">About</div>
          <p style="font-size:13px;color:var(--text-secondary);line-height:1.7">${overview.description.slice(0, 320)}...</p>
        </div>` : ''}
      </div>
    </div>
  `;

  // Wire chart interval buttons
  document.querySelectorAll('#chart-toolbar .chart-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('#chart-toolbar .chart-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const t = document.getElementById('ticker-input').value.trim().toUpperCase();
      const cc = document.getElementById('chart-container');
      cc.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
      try {
        const ts = await getTimeSeries(t, btn.dataset.interval);
        renderChart(ts, null, null);
      } catch (err) { console.warn(err); }
    });
  });
}

function renderChart(data, sma20Series, sma50Series) {
  const container = document.getElementById('chart-container');
  if (!container) return;
  container.innerHTML = '';
  if (chartInstance) { try { chartInstance.remove(); } catch { } }

  chartInstance = createChart(container, {
    width: container.clientWidth,
    height: 350,
    layout: { background: { color: 'transparent' }, textColor: '#94a3b8' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    crosshair: { mode: 1 },
    rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
    timeScale: { borderColor: 'rgba(255,255,255,0.08)', timeVisible: true },
  });

  const candleSeries = chartInstance.addSeries(CandlestickSeries, {
    upColor: '#22c55e', downColor: '#ef4444',
    borderUpColor: '#22c55e', borderDownColor: '#ef4444',
    wickUpColor: '#22c55e', wickDownColor: '#ef4444',
  });
  candleSeries.setData(data);

  if (sma20Series?.length) {
    const sma20Line = chartInstance.addSeries(LineSeries, { color: '#3b82f6', lineWidth: 1.5, title: 'SMA20' });
    sma20Line.setData(sma20Series);
  }
  if (sma50Series?.length) {
    const sma50Line = chartInstance.addSeries(LineSeries, { color: '#8b5cf6', lineWidth: 1.5, title: 'SMA50' });
    sma50Line.setData(sma50Series);
  }

  chartInstance.timeScale().fitContent();

  const ro = new ResizeObserver(() => {
    if (chartInstance && container.clientWidth > 0) {
      chartInstance.applyOptions({ width: container.clientWidth });
    }
  });
  ro.observe(container);
}

function updateSignalCard(signal) {
  const card = document.getElementById('signal-card');
  if (!card) return;
  const badgeCls = signal.signalClass;
  card.innerHTML = `
    <div class="card-title">AI Signal</div>
    <div class="signal-indicator ${badgeCls}">${signal.signal}</div>
    <div class="signal-confidence">Confidence: ${signal.confidence}%</div>
    <div style="display:flex;gap:8px;justify-content:center;margin:10px 0">
      <span style="font-size:13px;color:var(--green)">▲ Bull: ${signal.bullScore}</span>
      <span style="font-size:13px;color:var(--red)">▼ Bear: ${signal.bearScore}</span>
    </div>
    <div class="signal-reasons">
      ${signal.reasons.map(r => `<div class="signal-reason" style="border-left-color:${r.type === 'bull' ? 'var(--green)' : r.type === 'bear' ? 'var(--red)' : 'var(--accent)'}">
        ${r.type === 'bull' ? '▲' : r.type === 'bear' ? '▼' : '●'} ${r.text}
      </div>`).join('')}
    </div>
  `;
}

function updateIndicators(rsi, macd, sma20, sma50, price) {
  const panel = document.getElementById('indicators-panel');
  if (!panel) return;
  const rsiColor = rsi < 30 ? 'var(--green)' : rsi > 70 ? 'var(--red)' : 'var(--text-primary)';
  const macdColor = macd?.hist > 0 ? 'var(--green)' : 'var(--red)';
  panel.innerHTML = `
    <div style="text-align:center;padding:10px">
      <div class="stat-label">RSI (14)</div>
      <div style="font-size:22px;font-weight:800;color:${rsiColor}">${rsi != null ? rsi.toFixed(1) : '—'}</div>
      <div style="font-size:11px;color:var(--text-muted)">${rsi < 30 ? 'Oversold' : rsi > 70 ? 'Overbought' : 'Neutral'}</div>
    </div>
    <div style="text-align:center;padding:10px">
      <div class="stat-label">MACD</div>
      <div style="font-size:22px;font-weight:800;color:${macdColor}">${macd ? macd.macd.toFixed(3) : '—'}</div>
      <div style="font-size:11px;color:var(--text-muted)">${macd?.hist > 0 ? 'Bullish' : 'Bearish'}</div>
    </div>
    <div style="text-align:center;padding:10px">
      <div class="stat-label">SMA 20</div>
      <div style="font-size:22px;font-weight:800">${sma20 ? '$' + sma20.toFixed(2) : '—'}</div>
      <div style="font-size:11px;color:${price > sma20 ? 'var(--green)' : 'var(--red)'}">${price && sma20 ? (price > sma20 ? '▲ Above' : '▼ Below') : ''}</div>
    </div>
    <div style="text-align:center;padding:10px">
      <div class="stat-label">SMA 50</div>
      <div style="font-size:22px;font-weight:800">${sma50 ? '$' + sma50.toFixed(2) : '—'}</div>
      <div style="font-size:11px;color:${price > sma50 ? 'var(--green)' : 'var(--red)'}">${price && sma50 ? (price > sma50 ? '▲ Above' : '▼ Below') : ''}</div>
    </div>
  `;
}
