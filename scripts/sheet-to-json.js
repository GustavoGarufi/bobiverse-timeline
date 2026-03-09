/**
 * Convert Bobiverse Timeline Enhanced Google Sheet CSV export to data/events.json.
 * Usage: node scripts/sheet-to-json.js [path/to/export.csv]
 * Default CSV path: ./sheet-export.csv (project root).
 * Output: overwrites data/events.json.
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_CSV = path.join(__dirname, '..', 'sheet-export.csv');
const OUTPUT_JSON = path.join(__dirname, '..', 'data', 'events.json');

const META = {
  description: 'Bobiverse timeline events. Sourced from Bobiverse Timeline Enhanced Google Sheet.',
  bookTitles: {
    '1': 'We Are Legion (We Are Bob)',
    '2': 'For We Are Many',
    '3': 'All These Worlds',
    '4': "Heaven's River",
    '5': 'Not Till We Are Lost',
  },
};

function parseCSVLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && c === ',') {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  out.push(cur.trim());
  return out;
}

function parseCSV(content) {
  const lines = content.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseCSVLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    rows.push(parseCSVLine(lines[i]));
  }
  return { headers, rows };
}

function indexOfHeader(headers, name) {
  const i = headers.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  return i >= 0 ? i : -1;
}

function mapRow(headers, row) {
  const get = (name) => {
    const i = indexOfHeader(headers, name);
    return i >= 0 && row[i] !== undefined ? String(row[i]).trim() : '';
  };
  const bobRaw = get('Bob');
  const deathFromBob = /\*/.test(bobRaw);
  const deathFromCol = /^(1|yes|true|x|\*)$/i.test(String(get('Death')).trim());
  const replicantStr = get('Replicant List');
  const replicantEntries = replicantStr
    ? replicantStr.split(';').map((s) => s.trim()).filter(Boolean)
    : [];
  const deathFromReplicantList = replicantEntries.some((s) => /\*/.test(s));
  const death = deathFromBob || deathFromCol || deathFromReplicantList;
  const bob = bobRaw.replace(/\*/g, '').trim() || 'Other';
  const replicants = replicantEntries.map((s) => s.replace(/\*/g, '').trim()).filter(Boolean);
  const bookOrder = parseInt(get('Book Order'), 10);
  const timeOrder = parseInt(get('Time Order'), 10);
  const book = parseInt(get('Book'), 10);
  if (isNaN(book) || isNaN(bookOrder)) return null;
  const ev = {
    book,
    chapter: get('Chapter') || '',
    bookOrder,
    timeOrder: isNaN(timeOrder) ? bookOrder : timeOrder,
    year: parseInt(get('Year'), 10) || 0,
    month: parseInt(get('Month'), 10) || 0,
    bob,
    replicants: replicants.length ? replicants : [bob],
    system: get('System') || '',
    planet: get('Planet') || '',
    city: get('City') || '',
    description: get('Description') || '',
    death: death || undefined,
  };
  // Original Bob's death: mark as death (no asterisk in source) and draw branch to Bob (first replicant)
  if (ev.bob === 'Original Bob' && ev.bookOrder === 1) {
    ev.death = true;
    ev.replicants = ['Original Bob', 'Bob'];
  }
  return ev;
}

function main() {
  const csvPath = process.argv[2] || DEFAULT_CSV;
  if (!fs.existsSync(csvPath)) {
    console.error('CSV file not found:', csvPath);
    console.error('Usage: node scripts/sheet-to-json.js [path/to/export.csv]');
    process.exit(1);
  }
  const content = fs.readFileSync(csvPath, 'utf8');
  const { headers, rows } = parseCSV(content);
  const events = [];
  let id = 1;
  for (const row of rows) {
    const ev = mapRow(headers, row);
    if (!ev) continue;
    events.push({ id: id++, ...ev });
  }
  const output = { meta: META, events };
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(output, null, 2), 'utf8');
  console.log('Wrote', events.length, 'events to', OUTPUT_JSON);
}

main();
