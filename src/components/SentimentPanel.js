// Sentiment Panel component
import { fetchFinvizNews, scoreSentiment } from '../api/sentiment.js';
import { getHoldings } from '../store/portfolio.js';
import { showToast } from '../main.js';

export async function renderSentiment(container) {
  const holdings = getHoldings();
  const defaultTicker = holdings[0]?.ticker || 'AAPL';

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Sentiment Analysis</h1>
      <p class="page-subtitle">News headlines from Finviz with AI sentiment scoring</p>
    </div>

    <div class="search-bar">
      <input class="input-field" id="sent-ticker" placeholder="Enter ticker (e.g. AAPL)" value="${defaultTicker}">
      <button class="btn btn-primary" id="btn-fetch-news">Fetch News</button>
    </div>

    ${holdings.length > 0 ? `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px">
      ${holdings.map(h => `<button class="ticker-chip sent-quick" data-ticker="${h.ticker}">${h.ticker}</button>`).join('')}
    </div>` : ''}

    <div id="sentiment-content">
      <div class="loading"><div class="spinner"></div><span>Loading news...</span></div>
    </div>
  `;

  document.getElementById('btn-fetch-news').addEventListener('click', () => {
    const t = document.getElementById('sent-ticker').value.trim().toUpperCase();
    if (t) loadSentiment(t);
  });
  document.getElementById('sent-ticker').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const t = e.target.value.trim().toUpperCase();
      if (t) loadSentiment(t);
    }
  });
  document.querySelectorAll('.sent-quick').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('sent-ticker').value = btn.dataset.ticker;
      loadSentiment(btn.dataset.ticker);
    });
  });

  await loadSentiment(defaultTicker);
}

async function loadSentiment(ticker) {
  const content = document.getElementById('sentiment-content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div><span>Fetching news for ${ticker}...</span></div>`;

  try {
    const news = await fetchFinvizNews(ticker);
    if (!news || news.length === 0) {
      content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📰</div><div class="empty-state-title">No news found</div><p>Try a different ticker</p></div>`;
      return;
    }

    const result = scoreSentiment(news);
    const score = result.score;
    const gaugeClass = score > 0.1 ? 'positive' : score < -0.1 ? 'negative' : 'neutral';
    const gaugeWidth = Math.min(100, Math.abs(score) * 200);
    const bullCount = result.headlines.filter(h => h.score > 0.1).length;
    const bearCount = result.headlines.filter(h => h.score < -0.1).length;
    const neutCount = result.headlines.length - bullCount - bearCount;

    content.innerHTML = `
      <div class="two-col" style="margin-bottom:20px">
        <div class="card">
          <div class="card-title">Overall Sentiment — ${ticker}</div>
          <div style="font-size:32px;font-weight:900;margin:8px 0;color:${score > 0.1 ? 'var(--green)' : score < -0.1 ? 'var(--red)' : 'var(--yellow)'}">
            ${result.label}
          </div>
          <div class="sentiment-gauge">
            <span style="font-size:12px;color:var(--text-muted)">Score: ${score.toFixed(2)}</span>
            <div class="gauge-bar"><div class="gauge-fill ${gaugeClass}" style="width:${gaugeWidth}%"></div></div>
          </div>
          <div style="margin-top:12px;font-size:13px;color:var(--text-secondary)">
            Based on ${result.headlines.length} recent headlines
          </div>
        </div>

        <div class="card">
          <div class="card-title">Headline Breakdown</div>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:8px">
            <div style="display:flex;align-items:center;gap:12px">
              <span style="font-size:13px;color:var(--green);width:80px">▲ Bullish</span>
              <div class="gauge-bar"><div class="gauge-fill positive" style="width:${(bullCount / result.headlines.length * 100).toFixed(0)}%"></div></div>
              <span style="font-size:13px;font-weight:700;color:var(--green);width:30px">${bullCount}</span>
            </div>
            <div style="display:flex;align-items:center;gap:12px">
              <span style="font-size:13px;color:var(--yellow);width:80px">● Neutral</span>
              <div class="gauge-bar"><div class="gauge-fill neutral" style="width:${(neutCount / result.headlines.length * 100).toFixed(0)}%"></div></div>
              <span style="font-size:13px;font-weight:700;color:var(--yellow);width:30px">${neutCount}</span>
            </div>
            <div style="display:flex;align-items:center;gap:12px">
              <span style="font-size:13px;color:var(--red);width:80px">▼ Bearish</span>
              <div class="gauge-bar"><div class="gauge-fill negative" style="width:${(bearCount / result.headlines.length * 100).toFixed(0)}%"></div></div>
              <span style="font-size:13px;font-weight:700;color:var(--red);width:30px">${bearCount}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="padding:0">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
          <div class="card-title" style="margin:0">News Headlines</div>
          <div style="display:flex;gap:8px">
            <button class="chart-btn active" id="filter-all">All</button>
            <button class="chart-btn" id="filter-bull" style="color:var(--green)">▲ Bullish</button>
            <button class="chart-btn" id="filter-bear" style="color:var(--red)">▼ Bearish</button>
          </div>
        </div>
        <div id="news-list">
          ${result.headlines.map(h => renderNewsItem(h)).join('')}
        </div>
      </div>
    `;

    // Filter buttons
    const setupFilter = (btnId, filterFn) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        document.querySelectorAll('#sentiment-content .chart-btn').forEach(b => b.classList.remove('active'));
        document.getElementById(btnId).classList.add('active');
        const filtered = filterFn ? result.headlines.filter(filterFn) : result.headlines;
        document.getElementById('news-list').innerHTML = filtered.map(h => renderNewsItem(h)).join('') ||
          `<div class="empty-state" style="padding:30px"><p>No headlines in this category</p></div>`;
      });
    };
    setupFilter('filter-all', null);
    setupFilter('filter-bull', h => h.score > 0.1);
    setupFilter('filter-bear', h => h.score < -0.1);

  } catch (e) {
    console.error(e);
    showToast('Failed to load news. Using sample data.', 'error');
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Could not fetch news</div><p>${e.message}</p></div>`;
  }
}

function renderNewsItem(h) {
  const isPos = h.score > 0.1;
  const isNeg = h.score < -0.1;
  const badgeClass = isPos ? 'badge-positive' : isNeg ? 'badge-negative' : 'badge-neutral';
  const badgeLabel = isPos ? '▲ Bullish' : isNeg ? '▼ Bearish' : '● Neutral';
  const scoreColor = isPos ? 'var(--green)' : isNeg ? 'var(--red)' : 'var(--text-muted)';

  return `
    <div class="news-item">
      <div class="news-headline">
        ${h.url && h.url !== '#'
          ? `<a href="${h.url}" target="_blank" rel="noopener" style="color:var(--text-primary);text-decoration:none"
              onmouseover="this.style.color='var(--accent)'" onmouseout="this.style.color='var(--text-primary)'">${h.headline}</a>`
          : h.headline}
      </div>
      <div class="news-meta">
        <span>${h.source || 'Unknown'}</span>
        <span>${h.date || ''} ${h.time || ''}</span>
        <span class="badge ${badgeClass}">${badgeLabel}</span>
        <span style="font-size:11px;font-weight:700;color:${scoreColor}">Score: ${h.score.toFixed(2)}</span>
      </div>
    </div>
  `;
}
