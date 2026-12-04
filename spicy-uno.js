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
  winning:    { name: '#Winning',      scheme: 'winning', colors: ['Blue', 'Green', 'Red', 'Yellow', 'Wild'],    keys: 'bgryw', packs: 7 },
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
