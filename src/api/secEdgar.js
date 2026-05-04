// SEC EDGAR API — no key required
// Uses allorigins.win CORS proxy for cross-origin requests

const PROXY = 'https://api.allorigins.win/get?url=';
const cikCache = {};

async function proxyFetch(url) {
  const res = await fetch(`${PROXY}${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error(`Proxy request failed: ${res.status}`);
  const data = await res.json();
  return data.contents;
}

export async function getCIKByTicker(ticker) {
  const t = ticker.toUpperCase();
  if (cikCache[t]) return cikCache[t];

  // Use EDGAR company search Atom feed (returns XML, browser-parseable)
  const atomUrl = `https://www.sec.gov/cgi-bin/browse-edgar?company=&CIK=${t}&type=10-K&dateb=&owner=include&count=10&search_text=&action=getcompany&output=atom`;
  const xml = await proxyFetch(atomUrl);

  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');

  // Check for parse errors
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    // Try HTML parse as fallback
    const htmlDoc = parser.parseFromString(xml, 'text/html');
    const rows = htmlDoc.querySelectorAll('table.tableFile2 tr');
    if (rows.length > 1) {
      const cells = rows[1].querySelectorAll('td');
      const cik = (cells[0]?.textContent?.trim() || '').replace(/\D/g, '').padStart(10, '0');
      const name = cells[1]?.textContent?.trim() || t;
      if (cik && cik !== '0000000000') {
        const result = { cik, name };
        cikCache[t] = result;
        return result;
      }
    }
    throw new Error(`Could not parse EDGAR response for "${t}"`);
  }

  const entries = doc.querySelectorAll('entry');
  if (!entries.length) throw new Error(`Ticker "${t}" not found in SEC EDGAR`);

  // Extract CIK from the filing index URL in the entry
  const link = entries[0].querySelector('filing-href')?.textContent ||
               entries[0].querySelector('link')?.getAttribute('href') || '';
  const cikMatch = link.match(/CIK=(\d+)/i) ||
                   link.match(/data\/(\d+)\//i) ||
                   link.match(/CIK%3D(\d+)/i);

  const companyName = doc.querySelector('company-name')?.textContent?.trim() ||
                      entries[0].querySelector('company-name')?.textContent?.trim() ||
                      t;

  if (!cikMatch) {
    // Last resort: parse CIK from the atom feed entity-id
    const entityId = entries[0].querySelector('entity-id')?.textContent?.trim() || '';
    const numericCIK = entityId.replace(/\D/g, '').padStart(10, '0');
    if (numericCIK && numericCIK !== '0000000000') {
      const result = { cik: numericCIK, name: companyName };
      cikCache[t] = result;
      return result;
    }
    throw new Error(`Could not resolve CIK for "${t}"`);
  }

  const cik = cikMatch[1].padStart(10, '0');
  const result = { cik, name: companyName };
  cikCache[t] = result;
  return result;
}

export async function getRecentFilings(ticker) {
  const { cik, name } = await getCIKByTicker(ticker);

  // data.sec.gov supports CORS — try direct first, fall back to proxy
  let data;
  try {
    const res = await fetch(`https://data.sec.gov/submissions/CIK${cik}.json`, {
      headers: { 'User-Agent': 'Stonks-App contact@stonks.app' },
    });
    if (!res.ok) throw new Error('direct failed');
    data = await res.json();
  } catch {
    const contents = await proxyFetch(`https://data.sec.gov/submissions/CIK${cik}.json`);
    data = JSON.parse(contents);
  }

  const recent = data.filings?.recent;
  if (!recent) throw new Error('No filings data from EDGAR');

  const { form: forms, filingDate: dates, accessionNumber: accNums, primaryDocument: descriptions } = recent;
  const targetForms = ['10-K', '10-Q', '8-K', 'S-1', 'DEF 14A', '4'];
  const results = [];

  for (let i = 0; i < forms.length && results.length < 30; i++) {
    if (targetForms.includes(forms[i])) {
      const accNum = accNums[i].replace(/-/g, '');
      const docUrl = `https://www.sec.gov/Archives/edgar/data/${parseInt(cik)}/${accNum}/${descriptions[i]}`;
      const daysDiff = Math.floor((Date.now() - new Date(dates[i])) / 86400000);
      results.push({
        form: forms[i],
        date: dates[i],
        accNum: accNums[i],
        docUrl,
        isNew: daysDiff <= 30,
        daysAgo: daysDiff,
      });
    }
  }

  return { cik, name, filings: results };
}
