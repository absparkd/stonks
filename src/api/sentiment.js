// Sentiment analysis: Finviz news scraping + keyword scoring
const CORS_PROXY = 'https://api.allorigins.win/get?url=';
const FINNHUB_BASE = 'https://finnhub.io/api/v1';

// Financial keyword sentiment lexicon
const BULLISH_WORDS = [
  'beat', 'beats', 'surge', 'surges', 'surged', 'rise', 'rises', 'rose', 'rally',
  'rallies', 'rallied', 'gain', 'gains', 'gained', 'up', 'high', 'higher', 'record',
  'strong', 'growth', 'grows', 'grew', 'profit', 'profits', 'revenue', 'revenues',
  'upgrade', 'upgraded', 'buy', 'outperform', 'exceed', 'exceeds', 'exceeded',
  'positive', 'bullish', 'milestone', 'breakthrough', 'acquisition', 'partnership',
  'dividend', 'buyback', 'optimistic', 'recovery', 'expansion',
];

const BEARISH_WORDS = [
  'miss', 'misses', 'missed', 'fall', 'falls', 'fell', 'drop', 'drops', 'dropped',
  'decline', 'declines', 'declined', 'loss', 'losses', 'down', 'low', 'lower',
  'weak', 'weakness', 'cut', 'cuts', 'downgrade', 'downgraded', 'sell', 'underperform',
  'concern', 'concerns', 'warning', 'risk', 'risks', 'lawsuit', 'investigation',
  'bearish', 'recession', 'layoff', 'layoffs', 'bankruptcy', 'debt', 'negative',
  'disappointing', 'disappoint', 'disappoints', 'penalty', 'fine',
];

export function scoreSentiment(headlines) {
  if (!headlines || headlines.length === 0) return { score: 0, label: 'Neutral', headlines: [] };

  let totalScore = 0;
  const scored = headlines.map(h => {
    const text = (h.headline || h.summary || '').toLowerCase();
    const words = text.split(/\s+/);
    let score = 0;
    words.forEach(w => {
      if (BULLISH_WORDS.includes(w)) score += 1;
      if (BEARISH_WORDS.includes(w)) score -= 1;
    });
    // normalize
    const norm = Math.max(-1, Math.min(1, score / 3));
    totalScore += norm;
    return { ...h, score: norm };
  });

  const avg = totalScore / headlines.length;
  let label = 'Neutral';
  if (avg > 0.3) label = 'Bullish';
  else if (avg > 0.1) label = 'Slightly Bullish';
  else if (avg < -0.3) label = 'Bearish';
  else if (avg < -0.1) label = 'Slightly Bearish';

  return { score: avg, label, headlines: scored };
}

export async function fetchFinvizNews(ticker) {
  const url = encodeURIComponent(`https://finviz.com/quote.ashx?t=${ticker.toUpperCase()}&p=d`);
  try {
    const res = await fetch(`${CORS_PROXY}${url}`);
    if (!res.ok) throw new Error('proxy failed');
    const data = await res.json();
    const html = data.contents;

    // Parse news table
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const rows = doc.querySelectorAll('table#news-table tr');
    if (!rows.length) throw new Error('no news table');

    const items = [];
    let lastDate = '';

    rows.forEach(row => {
      const tds = row.querySelectorAll('td');
      if (tds.length < 2) return;
      const dateCell = tds[0].textContent.trim();
      const linkEl = tds[1].querySelector('a');
      if (!linkEl) return;

      // Date parsing
      if (dateCell.length > 8) lastDate = dateCell.split(' ')[0];
      const timeStr = dateCell.includes(':') ? dateCell.split(' ').pop() : '';

      items.push({
        headline: linkEl.textContent.trim(),
        url: linkEl.href,
        source: tds[1].querySelector('span')?.textContent.trim() || '',
        date: lastDate,
        time: timeStr,
      });
    });

    return items.slice(0, 30);
  } catch (e) {
    console.warn('Finviz fetch failed, trying Finnhub:', e.message);
    return fetchFinnhubNews(ticker);
  }
}

export async function fetchFinnhubNews(ticker) {
  const key = localStorage.getItem('finnhub_api_key') || '';
  if (!key) {
    // Return mock news if no key
    return generateMockNews(ticker);
  }
  const today = new Date();
  const from = new Date(today - 7 * 86400000).toISOString().split('T')[0];
  const to = today.toISOString().split('T')[0];
  const res = await fetch(`${FINNHUB_BASE}/company-news?symbol=${ticker}&from=${from}&to=${to}&token=${key}`);
  if (!res.ok) throw new Error('Finnhub failed');
  const data = await res.json();
  return data.slice(0, 30).map(n => ({
    headline: n.headline,
    url: n.url,
    source: n.source,
    date: new Date(n.datetime * 1000).toISOString().split('T')[0],
    time: new Date(n.datetime * 1000).toLocaleTimeString(),
    summary: n.summary,
  }));
}

function generateMockNews(ticker) {
  const templates = [
    `${ticker} reports strong quarterly earnings, beating analyst estimates`,
    `Analysts upgrade ${ticker} to Buy on robust growth outlook`,
    `${ticker} announces strategic partnership to expand market presence`,
    `Market volatility weighs on ${ticker} shares amid broader selloff`,
    `${ticker} CEO outlines five-year growth strategy at investor day`,
    `${ticker} beats revenue expectations despite supply chain concerns`,
  ];
  return templates.map((headline, i) => ({
    headline,
    url: '#',
    source: ['Reuters', 'Bloomberg', 'CNBC', 'WSJ', 'MarketWatch', 'Yahoo Finance'][i],
    date: new Date(Date.now() - i * 86400000).toISOString().split('T')[0],
    time: '10:30 AM',
  }));
}
