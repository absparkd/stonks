// Alpha Vantage API wrapper
const BASE = 'https://www.alphavantage.co/query';

function getKey() {
  return localStorage.getItem('av_api_key') || '';
}

async function avFetch(params) {
  const key = getKey();
  if (!key) throw new Error('NO_KEY');
  const url = new URL(BASE);
  Object.entries({ ...params, apikey: key }).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data['Note'] || data['Information']) throw new Error('RATE_LIMIT');
  if (data['Error Message']) throw new Error('INVALID_SYMBOL');
  return data;
}

export async function getQuote(symbol) {
  const data = await avFetch({ function: 'GLOBAL_QUOTE', symbol });
  const q = data['Global Quote'];
  if (!q || !q['05. price']) throw new Error('INVALID_SYMBOL');
  return {
    symbol: q['01. symbol'],
    price: parseFloat(q['05. price']),
    change: parseFloat(q['09. change']),
    changePct: parseFloat(q['10. change percent']),
    volume: parseInt(q['06. volume']),
    high: parseFloat(q['03. high']),
    low: parseFloat(q['04. low']),
    open: parseFloat(q['02. open']),
    prevClose: parseFloat(q['08. previous close']),
  };
}

export async function getTimeSeries(symbol, interval = 'daily') {
  const fnMap = {
    daily: 'TIME_SERIES_DAILY',
    weekly: 'TIME_SERIES_WEEKLY',
    monthly: 'TIME_SERIES_MONTHLY',
  };
  const keyMap = {
    daily: 'Time Series (Daily)',
    weekly: 'Weekly Time Series',
    monthly: 'Monthly Time Series',
  };
  const data = await avFetch({ function: fnMap[interval], symbol, outputsize: 'compact' });
  const series = data[keyMap[interval]];
  if (!series) throw new Error('INVALID_SYMBOL');
  return Object.entries(series).slice(0, 120).map(([date, v]) => ({
    time: date,
    open: parseFloat(v['1. open']),
    high: parseFloat(v['2. high']),
    low: parseFloat(v['3. low']),
    close: parseFloat(v['4. close']),
    volume: parseInt(v['5. volume']),
  })).reverse();
}

export async function getRSI(symbol) {
  const data = await avFetch({ function: 'RSI', symbol, interval: 'daily', time_period: 14, series_type: 'close' });
  const series = data['Technical Analysis: RSI'];
  if (!series) throw new Error('INVALID_SYMBOL');
  const entries = Object.entries(series).slice(0, 60);
  return {
    latest: parseFloat(entries[0][1]['RSI']),
    series: entries.map(([date, v]) => ({ time: date, value: parseFloat(v['RSI']) })).reverse(),
  };
}

export async function getMACD(symbol) {
  const data = await avFetch({
    function: 'MACD', symbol, interval: 'daily',
    series_type: 'close', fastperiod: 12, slowperiod: 26, signalperiod: 9,
  });
  const series = data['Technical Analysis: MACD'];
  if (!series) throw new Error('INVALID_SYMBOL');
  const entries = Object.entries(series).slice(0, 60);
  return {
    macd: parseFloat(entries[0][1]['MACD']),
    signal: parseFloat(entries[0][1]['MACD_Signal']),
    hist: parseFloat(entries[0][1]['MACD_Hist']),
    series: entries.map(([date, v]) => ({
      time: date,
      macd: parseFloat(v['MACD']),
      signal: parseFloat(v['MACD_Signal']),
      hist: parseFloat(v['MACD_Hist']),
    })).reverse(),
    crossover: parseFloat(entries[0][1]['MACD']) - parseFloat(entries[1][1]['MACD']),
  };
}

export async function getSMA(symbol, period = 20) {
  const data = await avFetch({
    function: 'SMA', symbol, interval: 'daily',
    time_period: period, series_type: 'close',
  });
  const series = data[`Technical Analysis: SMA`];
  if (!series) throw new Error('INVALID_SYMBOL');
  const entries = Object.entries(series).slice(0, 60);
  return {
    latest: parseFloat(entries[0][1]['SMA']),
    series: entries.map(([date, v]) => ({ time: date, value: parseFloat(v['SMA']) })).reverse(),
  };
}

export async function getCompanyOverview(symbol) {
  const data = await avFetch({ function: 'OVERVIEW', symbol });
  if (!data.Symbol) throw new Error('INVALID_SYMBOL');
  return {
    name: data.Name,
    sector: data.Sector,
    industry: data.Industry,
    description: data.Description,
    marketCap: parseInt(data.MarketCapitalization),
    pe: parseFloat(data.PERatio),
    eps: parseFloat(data.EPS),
    dividendYield: parseFloat(data.DividendYield),
    week52High: parseFloat(data['52WeekHigh']),
    week52Low: parseFloat(data['52WeekLow']),
    beta: parseFloat(data.Beta),
    analystTarget: parseFloat(data.AnalystTargetPrice),
  };
}

export function formatMarketCap(v) {
  if (!v || isNaN(v)) return 'N/A';
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v.toLocaleString()}`;
}
