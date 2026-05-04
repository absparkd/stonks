# Stonks — Stock Portfolio & Intelligence Dashboard

A beautiful, full-featured stock market web app with portfolio management, AI-style buy/sell signals, SEC filings lookup, and sentiment analysis from Finviz news.

---

## User Review Required

> [!IMPORTANT]
> **API Key Needed**: The app will use **Alpha Vantage** (free tier) for live stock price data, technical indicators (RSI, MACD, SMA/EMA), and company fundamentals. The free tier allows **25 requests/day**. You'll need a free API key from [alphavantage.co](https://www.alphavantage.co/support/#api-key). The key is entered in the app's settings panel — no hardcoding needed.

> [!WARNING]
> **Finviz News (Sentiment Analysis)**: Finviz does not have an official public API. The app will fetch news from Finviz's ticker page (`https://finviz.com/quote.ashx?t=TICKER`) via a CORS proxy since the browser cannot directly fetch cross-origin pages. This is for personal/educational use only. If Finviz blocks requests, a fallback to **Finnhub's free news API** will be used automatically.

> [!NOTE]
> **SEC EDGAR**: Completely free, no API key required. The app will hit `https://data.sec.gov/submissions/CIK{id}.json` and the full-text search API to show recent filings (10-K, 10-Q, 8-K) for any portfolio stock.

---

## Open Questions

> [!IMPORTANT]
> 1. **Do you have or want to get a free Alpha Vantage API key?** (Required for live price data & technical signals). Get one free at https://www.alphavantage.co/support/#api-key
> 2. **Portfolio persistence**: Should the portfolio save to `localStorage` (browser-only, no backend), or do you want a simple Node.js/Express backend with SQLite? Starting with localStorage is the simplest path.
> 3. **Finnhub API key** (optional fallback for news): Free at https://finnhub.io — useful if Finviz blocks requests. Should we include this as a secondary API key in settings?

---

## Proposed Architecture

This will be a **single-page application** built with **Vite + Vanilla JavaScript** (no heavy framework needed, but Vite gives us hot reload and module bundling). The design will be a dark-mode financial dashboard with a premium aesthetic.

### Technology Stack
- **Build Tool**: Vite (vanilla JS/HTML/CSS)
- **Charts**: [Lightweight Charts](https://github.com/tradingview/lightweight-charts) by TradingView (free, MIT licensed) — professional candlestick + indicator charts
- **Styling**: Custom dark-mode CSS with glassmorphism cards, animated gradients
- **Data APIs**:
  | Feature | API | Key Required |
  |---|---|---|
  | Stock price + OHLCV | Alpha Vantage | Yes (free) |
  | Technical indicators (RSI/MACD/SMA) | Alpha Vantage | Yes (free) |
  | Company overview / fundamentals | Alpha Vantage | Yes (free) |
  | News sentiment | Finviz scrape via allorigins.win proxy | No |
  | News fallback | Finnhub | Optional free |
  | SEC filings | data.sec.gov EDGAR API | No |

---

## Pages / Sections

```
App Layout
├── 🏠 Dashboard — Portfolio overview, total P&L, top movers
├── 📊 Portfolio — Holdings table with real-time prices, gains/losses
├── 🔍 Stock Detail — Full chart, technical signals, buy/sell recommendation
├── 📰 Sentiment — News feed from Finviz with AI-style sentiment scores
├── 📋 SEC Filings — Latest 10-K, 10-Q, 8-K filings for any ticker
└── ⚙️ Settings — Enter Alpha Vantage API key, Finnhub key (optional)
```

---

## Proposed Changes

### Project Scaffold

#### [NEW] Project root (Vite vanilla JS app)
- `package.json`, `vite.config.js`, `index.html`
- Entry point wires up all modules

---

### Core Data Layer

#### [NEW] `src/api/alphaVantage.js`
- `getQuote(symbol)` — current price, change, volume
- `getTimeSeries(symbol, interval)` — OHLCV for chart (daily/weekly)
- `getRSI(symbol)`, `getMACD(symbol)`, `getSMA(symbol)` — technical indicators
- `getCompanyOverview(symbol)` — P/E, market cap, EPS, sector

#### [NEW] `src/api/secEdgar.js`
- `getCIKByTicker(ticker)` — resolves ticker → CIK using EDGAR company search
- `getRecentFilings(cik)` — fetches submission history, filters 10-K, 10-Q, 8-K
- Returns filing date, type, description, and link to full document on SEC website

#### [NEW] `src/api/sentiment.js`
- `fetchFinvizNews(ticker)` — fetches `https://finviz.com/quote.ashx?t=TICKER` via `https://api.allorigins.win/get?url=...` proxy, parses `<table id="news-table">` for headlines + timestamps
- `scoreSentiment(headlines)` — simple VADER-style financial keyword scoring (bullish/bearish keywords weighted, returns composite score -1 to +1)
- `fetchFinnhubNews(ticker)` — fallback if Finviz fails

#### [NEW] `src/store/portfolio.js`
- LocalStorage-backed portfolio store
- `addHolding(ticker, shares, avgCost)`
- `removeHolding(ticker)`
- `getHoldings()`, `updatePrices(quotes)`

---

### Buy/Sell Signal Engine

#### [NEW] `src/signals/analyzer.js`
- Combines RSI + MACD + SMA crossover + sentiment score into a composite signal
- Signal logic:
  - **Strong Buy**: RSI < 30 (oversold) AND MACD bullish crossover AND sentiment > 0.2
  - **Buy**: RSI < 45 AND MACD positive AND price above 50-day SMA
  - **Hold**: Mixed signals
  - **Sell**: RSI > 65 AND MACD bearish AND sentiment < -0.1
  - **Strong Sell**: RSI > 75 (overbought) AND MACD bearish crossover AND sentiment < -0.3
- Output: `{ signal, confidence, reasoning[] }`

---

### UI Components

#### [NEW] `src/components/StockChart.js`
- TradingView Lightweight Charts candlestick chart
- Overlays: 20-day SMA, 50-day SMA
- Sub-chart: RSI panel, MACD histogram

#### [NEW] `src/components/Portfolio.js`
- Holdings table: ticker, shares, avg cost, current price, P&L ($), P&L (%), signal badge
- Add/remove holding modal

#### [NEW] `src/components/SentimentPanel.js`
- News headlines list with timestamp, source
- Color-coded sentiment badge per headline (positive/neutral/negative)
- Overall sentiment gauge (donut chart)

#### [NEW] `src/components/SECFilings.js`
- Search by ticker → shows recent filings in a table
- Columns: date, form type, description, link to SEC document
- Badges for filing recency (within 30 days = highlighted)

#### [NEW] `src/components/SignalCard.js`
- Large, prominent buy/sell/hold indicator
- Confidence percentage
- Bulleted reasoning list (why this signal was generated)

---

### Styling

#### [NEW] `src/styles/main.css`
- Dark mode design system: near-black background (#0a0e1a), electric blue accent (#3b82f6), green P&L (#22c55e), red P&L (#ef4444)
- Glassmorphism cards with subtle backdrop-blur
- Custom sidebar navigation with animated hover states
- Responsive grid layout
- Smooth transitions on all state changes
- Google Font: **Inter** for clean, financial-grade typography

---

## Verification Plan

### Automated
- `npm run dev` — verify hot-reload dev server starts successfully
- Browser test via subagent: open app, add AAPL to portfolio, navigate to each section, verify data loads

### Manual Verification
- Portfolio add/remove flow works
- Stock chart renders correctly with overlays
- SEC filings show real EDGAR data (no API key needed)
- Sentiment panel shows news headlines with scores
- Buy/sell signal card shows correct signal with reasoning
- Settings page saves API key to localStorage

---

## Implementation Order

1. Scaffold Vite app, install Lightweight Charts
2. Build CSS design system
3. Implement API modules (Alpha Vantage, EDGAR, sentiment)
4. Build signal analyzer
5. Build UI components
6. Wire up routing and navigation
7. Polish: animations, loading states, error handling
