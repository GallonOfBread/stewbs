// Spicy Uno decks and cards, shared by /stats, /sign and /audit.
//
// Load this with a plain <script> in <head>, after /uno-decks.js. Its top-level names
// (DECKS, VALUES, cardName, …) are visible to the page's own scripts.
// DECKS, VALUES, WILD_VALUES and SUFFIX_SEQ must match the same names in apps-script/Code.gs.

// The Apps Script web app behind the Google Sheet (apps-script/Code.gs)
const PROD_API = 'https://script.google.com/macros/s/AKfycby9GCZ5w-2jrnLqmvhTSQWwmTa5J0WEUsK1hncPz2RndKMQ0So_kD8TbE8EkWzJpkFSBA/exec';
// Local testing only: on localhost, ?api=/path points the page at a fake server
const IS_LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const SCRIPT_URL = (IS_LOCAL && new URLSearchParams(location.search).get('api')) || PROD_API;

// Physical-card suffixes, in order. Only ever append, so existing IDs keep their "Card N" number.
const SUFFIX_SEQ = `123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ@#$%!&()*+-/;<=>?^|~0αβγδεζηθικλμνξοπρστυφχψω`;
const WILD_COLOR = '#7c7f87';

// Decks, oldest first. The IDs are saved in links, so they never change (gridfetti is 3.0).
// `scheme`    a color scheme in /uno-decks.js
// `colors`    the deck's colors, Wild last
// `keys`      the keyboard letter that picks each color on /sign, in the same order as `colors`
// `packs`     how many packs of cards were shuffled together
// `snapshots` the wins were counted from the cards now and then, not logged as they happened.
//             A win's date is the snapshot that first saw it, so many share a day. Nobody
//             plays these decks any more, so they only get audit links.
// `note`      a line under the deck's heading on /stats
const DECKS = {
  classic:    { name: 'Classic',       scheme: '00s',     colors: ['Blue', 'Green', 'Red', 'Yellow', 'Wild'],    keys: 'bgryw', packs: 2, snapshots: true,
                note: 'This deck was lost a few weeks after its only snapshot, so the wins after that were never counted.' },
  gridfetti1: { name: 'Gridfetti 1.0', scheme: '90s',     colors: ['Gold', 'Pink', 'Purple', 'Teal', 'Wild'],    keys: 'grptw', packs: 2, snapshots: true },
  gridfetti2: { name: 'Gridfetti 2.0', scheme: '90s',     colors: ['Gold', 'Pink', 'Purple', 'Teal', 'Wild'],    keys: 'grptw', packs: 5, snapshots: true },
  harvest:    { name: 'Harvest',       scheme: '70s',     colors: ['Banana', 'Berry', 'Orange', 'Plum', 'Wild'], keys: 'beopw', packs: 5, snapshots: true },
  discolight: { name: 'Discolight',    scheme: '80s',     colors: ['Blue', 'Green', 'Orange', 'Purple', 'Wild'], keys: 'bgopw', packs: 5, snapshots: true },
  gridfetti:  { name: 'Gridfetti 3.0', scheme: '90s',     colors: ['Gold', 'Pink', 'Purple', 'Teal', 'Wild'],    keys: 'grptw', packs: 5 },
  matrix:     { name: 'Matrix',        scheme: '00s',     colors: ['Blue', 'Green', 'Red', 'Yellow', 'Wild'],    keys: 'bgryw', packs: 7 },
  winning:    { name: '#Winning',      scheme: '10s',     colors: ['Blue', 'Green', 'Red', 'Yellow', 'Wild'],    keys: 'bgryw', packs: 7 },
};

// Card values, in the order every page lists them. "Basic" is the plain Wild card.
const VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Draw 2', 'Skip', 'Reverse'];
const WILD_VALUES = ['Draw 4', 'Basic'];
const valuesOf = color => color === 'Wild' ? WILD_VALUES : VALUES;

// Names people read. Full: "Blue Draw 2", "Wild Draw 4", "Wild". Short, for tight spots:
// 0–9, +2, Skip, Rev, +4, Wild.
const valueName = value => value === 'Basic' ? 'Wild' : value;
const cardName = (color, value) =>
  color === 'Wild' ? (value === 'Basic' ? 'Wild' : `Wild ${value}`) : `${color} ${value}`;
const VALUE_SHORT = { 'Draw 2': '+2', 'Skip': 'Skip', 'Reverse': 'Rev', 'Draw 4': '+4', 'Basic': 'Wild' };
const shortValue = value => VALUE_SHORT[value] || value;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// A suit's color in a deck's scheme, or in any scheme with that color name
function deckSuitColor(deck, color) {
  if (color === 'Wild') return WILD_COLOR;
  const name = String(color).toLowerCase();
  const find = scheme => scheme && ['a', 'b', 'c', 'd'].map(s => scheme[s]).find(([n]) => n.toLowerCase() === name);
  const hit = (deck && DECKS[deck] && find(UNO_DECKS[DECKS[deck].scheme])) || Object.values(UNO_DECKS).map(find).find(Boolean);
  return hit ? hit[1] : WILD_COLOR;
}
// Dark or white text, whichever reads better on a solid suit color
const colorCtx = document.createElement('canvas').getContext('2d');
function textOn(color) {
  colorCtx.fillStyle = '#000'; colorCtx.fillStyle = color;   // normalises names like "Blue" to #rrggbb
  const hex = colorCtx.fillStyle;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#1c1d21' : '#ffffff';
}
// The CSS variables a .suit element reads
function suitVars(hex) {
  return `--suit:${esc(hex)};--on:${textOn(hex)}`;
}

// ── Share links ──────────────────────────────────────────────────────────────
// Every page opens from a link like stewbs.com/stats#CODE. The code stays after the #, so it
// never reaches GitHub's servers.
const readLinkCode = () => (/^#([A-Za-z0-9]{12})$/.exec(location.hash) || [])[1] || '';

// Thrown after the page has already shown a gate for a link that ran out or doesn't exist
class LinkError extends Error {}

// One call to the sheet. A link that ran out or doesn't exist calls the page's own
// showGate() and throws LinkError; anything else throws Error with the sheet's error code.
async function sheetCall(code, action, data) {
  let res;
  try {
    const r = await fetch(SCRIPT_URL, {
      method: 'POST',
      // text/plain keeps this a "simple" request, so the browser skips the CORS preflight
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action, code }, data)),
    });
    res = await r.json();
  } catch (e) {
    throw new Error('network');
  }
  if (!res.ok) {
    if (res.error === 'expired' || res.error === 'invalid-link') {
      forgetLink(code);
      showGate(res.error);
      throw new LinkError(res.error);
    }
    throw new Error(res.error || 'server');
  }
  rememberLink(code, res);
  return res;
}

// ── Saved links ──────────────────────────────────────────────────────────────
// Every link that opens is saved in this browser, so the home page can list it until it runs
// out. Links the sheet turns down are removed. /index.html reads the same key.
const LINKS_STORE = 'spicyUnoLinks';
function savedLinks() {
  try { return JSON.parse(localStorage.getItem(LINKS_STORE) || '[]') || []; } catch (e) { return []; }
}
function saveLinks(links) {
  try { localStorage.setItem(LINKS_STORE, JSON.stringify(links)); } catch (e) {}
}
function rememberLink(code, res) {
  if (!code) return;
  const page = location.pathname.replace(/^\/|\.html$/g, '');
  const expires = res.expires ? new Date(res.expires).getTime() : null;
  const entry = {
    page, code,
    deck: DECKS[res.deck] ? DECKS[res.deck].name : '',
    player: res.preview ? '' : String(res.player || ''),
    preview: !!res.preview,
    expires: Number.isFinite(expires) ? expires : null,
    opened: Date.now(),
  };
  saveLinks([entry, ...savedLinks().filter(l => !(l.page === page && l.code === code))]);
}
function forgetLink(code) {
  saveLinks(savedLinks().filter(l => l.code !== code));
}

// Short messages for a toast or status line, by the sheet's error code. Pages add their own.
const SHEET_ERRORS = {
  network:      "Couldn't reach the sheet. Check your connection and try again.",
  busy:         'The sheet is busy. Try again in a moment.',
  'not-set-up': "The sheet isn't set up yet.",
  server:       'Something went wrong on the sheet side. Try again.',
};
// Whole-page messages when the page can't show anything. Each page adds `none` and `expired`.
const GATE_TEXT = {
  'invalid-link': ["This link doesn't work", 'Check that you copied the whole link, or ask for a new one.'],
  network:        ["Couldn't reach the sheet", 'Check your connection and try again.'],
  busy:           ['The sheet is busy', 'Try again in a moment.'],
  'not-set-up':   ["The sheet isn't set up yet", 'Try again once it is.'],
  server:         ['Something went wrong', 'Something went wrong on the sheet side. Try again.'],
};
function gateHtml(kind, pageText) {
  const [title, text] = pageText[kind] || GATE_TEXT[kind] || GATE_TEXT.server;
  const retry = ['network', 'busy', 'server', 'not-set-up'].includes(kind) || !(pageText[kind] || GATE_TEXT[kind]);
  return `<div class="empty-state"><strong>${esc(title)}</strong>${esc(text)}
    ${retry ? '<div style="margin-top:16px"><button type="button" class="btn btn-primary" onclick="location.reload()">Try again</button></div>' : ''}
  </div>`;
}

// When a link stops working. Links that run out within a day and a half show the time
// ("Sun 2:00 AM"); longer ones show the date ("Sun, Jan 3").
function formatExpiry(d) {
  const soon = d - Date.now() < 36 * 36e5;
  return d.toLocaleString(undefined, soon
    ? { weekday: 'short', hour: 'numeric', minute: '2-digit' }
    : { weekday: 'short', month: 'short', day: 'numeric' });
}
const untilText = d => d ? ` This link works until ${formatExpiry(d)}.` : '';

// Closes the page when its link runs out, and reloads when a different link is pasted into
// the same tab. getExpires returns the link's end as a Date, or null.
function watchLink(getExpires) {
  setInterval(() => { const d = getExpires(); if (d && Date.now() > d) showGate('expired'); }, 30000);
  window.addEventListener('hashchange', () => location.reload());
}

// ── Signature checks ─────────────────────────────────────────────────────────
// Used by /audit (to review cards) and /sign (to catch mistakes while logging). They return
// plain flags; each page words them its own way.

// Copies of each card in one pack (from the deck list on /uno.html, which is for 5 packs).
// Times a deck's `packs`, that's how many of a card the deck has.
function perPack(color, value) {
  if (color === 'Wild') return value === 'Basic' ? 8 : value === 'Draw 4' ? 4 : 0;
  return value === '0' ? 1 : VALUES.includes(value) ? 2 : 0;
}

// Signatures in the order they happened: by day, then by win number
const bySig = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.n - b.n;

// "Ann, then Bo, Kim, Pat": the first signer, then everyone else A–Z
function heldNames(sigs) {
  const first = sigs[0].signer.trim();
  const rest = [...new Set(sigs.slice(1).map(t => t.signer.trim()))].filter(n => n !== first)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  return rest.length ? `${first}, then ${rest.join(', ')}` : first;
}

// Every card of one color and value: cards is [{ cid, sigs }], each sig { id, n, signer, date }
// with date a "2026-10-30" key ('' when missing). Sorts each card's sigs and adds:
//   errors    { kind: 'noName' | 'noDate', count }
//   warnings  { kind: 'sameDay', day, count, ids }
//             { kind: 'prefix', prefix }            (card ID doesn't start with prefix)
//             { kind: 'twoFit', role, ... }         (see below)
//   dupDays   days with more than one signature
//   guessRows signature IDs that might belong on another card
// sameDay: false skips the same-day check (snapshot decks, where many wins share a date).
function checkCards(cards, { prefix, sameDay = true } = {}) {
  cards.forEach(c => {
    c.sigs.sort(bySig);
    const errors = [], warnings = [];
    const noName = c.sigs.filter(s => !s.signer.trim() || s.signer.trim() === '?').length;
    const noDate = c.sigs.filter(s => !s.date).length;
    if (noName) errors.push({ kind: 'noName', count: noName });
    if (noDate) errors.push({ kind: 'noDate', count: noDate });
    const perDay = {};
    c.sigs.forEach(s => { if (s.date) perDay[s.date] = (perDay[s.date] || 0) + 1; });
    const dupDays = sameDay ? Object.keys(perDay).filter(k => perDay[k] > 1).sort() : [];
    dupDays.forEach(day => warnings.push({ kind: 'sameDay', day, count: perDay[day], ids: c.sigs.filter(s => s.date === day).map(s => s.id) }));
    if (prefix && !c.cid.startsWith(prefix)) warnings.push({ kind: 'prefix', prefix });
    Object.assign(c, { errors, warnings, dupDays: new Set(dupDays), guessRows: new Set() });
  });
  findGuesses(cards);
  return cards;
}

// Two possible worlds. A physical card shows who signed first (they mark it with a dot)
// and the names on it, but not the order of the rest. When a signature turned card X into
// a card that is also card Y plus one different name, the card in hand could have been
// either one, so the log may have picked the wrong card. (Cards that looked identical
// don't count: swapping them changes nothing.)
// Both cards get a flag: { kind: 'twoFit', role: 'x' | 'y', winId, day, signer, cid, other,
// otherCid, held }. The other world is "`other` signed `otherCid`" instead of "`signer`
// signed `cid`" in win `winId`; either way the card would read `held`.
function findGuesses(cards) {
  const nm = s => s.signer.trim().toLowerCase();
  const bag = sigs => { const m = new Map(); sigs.forEach(s => m.set(nm(s), (m.get(nm(s)) || 0) + 1)); return m; };
  const minus = (a, b) => { const out = []; a.forEach((n, k) => { for (let i = b.get(k) || 0; i < n; i++) out.push(k); }); return out; };
  cards.forEach(x => {
    for (let k = 1; k < x.sigs.length; k++) {
      const s = x.sigs[k];
      if (!s.date) continue;
      const px = bag(x.sigs.slice(0, k));
      cards.forEach(y => {
        if (y === x || nm(y.sigs[0]) !== nm(x.sigs[0])) return;
        const before = y.sigs.filter(t => bySig(t, s) < 0);
        if (before.length !== k) return;
        const py = bag(before);
        const yOnly = minus(py, px), xOnly = minus(px, py);
        if (yOnly.length !== 1 || xOnly.length !== 1 || yOnly[0] !== nm(s)) return;
        const fit = {
          kind: 'twoFit', winId: s.id, day: s.date, signer: s.signer.trim(), cid: x.cid,
          other: x.sigs.find(t => nm(t) === xOnly[0]).signer.trim(), otherCid: y.cid,
          held: heldNames(x.sigs.slice(0, k + 1)),
        };
        x.guessRows.add(s.id);
        x.warnings.push(Object.assign({ role: 'x' }, fit));
        y.warnings.push(Object.assign({ role: 'y' }, fit));
      });
    }
  });
}
