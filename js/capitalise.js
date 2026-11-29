// The saved reports put in letter case: what was written in all capitals comes out in small letters ("TRAIN STOPPED
// BY TMR" -> "Train stopped by TMR", the codes staying in capitals: see lettercase.js) in the heading, the events,
// the plan of action and, in a stalling report, its cause, remarks, events and plan. The other boxes (location, train,
// loco, load, wagon, BPC, repercussions) are codes and numbers: they only get a capital at the start of a sentence.
// Pure functions, no DOM.

import { sentenceStart } from './uppercase.js';
import { letterCaseLine, letterCaseLines } from './lettercase.js';

const LETTER_FIELDS = ['title', 'reason', 'plan'];
const START_FIELDS = ['location', 'trainNo', 'locoNo', 'load', 'ex', 'loadingPoint', 'det', 'rep', 'incident', 'wagonNo', 'bpcNo'];
// the boxes of a stalling report that hold writing and not codes
const STALLING_WORDS = new Set(['cause', 'weather', 'caution', 'signals', 'speed', 'gradient', 'remarks', 'text', 'loadHead', 'loadNote', 'profileHead', 'profileNote']);

/** Every text in a kept report: the boxes named in words are in letter case, the others start a sentence with a capital. Picture data is left alone. */
function deep(v, words, key) {
  if (typeof v === 'string') {
    if (/^data:/i.test(v)) return v;
    return words.has(key) ? letterCaseLine(v) : sentenceStart(v);
  }
  if (Array.isArray(v)) return v.map((x) => deep(x, words, key));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, words, k)]));
  return v;
}

/** The report in letter case, or null when it already is (nothing to save). */
export function capitaliseUnusual(u) {
  const out = { ...u };
  let changed = false;
  for (const f of LETTER_FIELDS) {
    if (typeof u[f] !== 'string' || !u[f]) continue;
    const v = letterCaseLines(u[f]);
    if (v !== u[f]) { out[f] = v; changed = true; }
  }
  for (const f of START_FIELDS) {
    if (typeof u[f] !== 'string' || !u[f]) continue;
    const v = sentenceStart(u[f]);
    if (v !== u[f]) { out[f] = v; changed = true; }
  }
  for (const [f, words] of [['stalling', STALLING_WORDS], ['block', new Set()]]) {
    if (typeof u[f] !== 'string' || !u[f]) continue;
    let parsed;
    try { parsed = JSON.parse(u[f]); } catch { continue; }
    if (!parsed || typeof parsed !== 'object') continue;
    const v = JSON.stringify(deep(parsed, words, ''));
    if (v !== JSON.stringify(parsed)) { out[f] = v; changed = true; }
  }
  return changed ? out : null;
}

/** The boxes that capitaliseUnusual may change, as they are now: kept before the change so it can be undone. */
export function textsOf(u) {
  const out = {};
  for (const f of [...LETTER_FIELDS, ...START_FIELDS]) if (typeof u[f] === 'string' && u[f]) out[f] = u[f];
  for (const f of ['stalling', 'block']) {
    if (typeof u[f] !== 'string' || !u[f]) continue;
    // the pictures in a stalling report are not copied: they are not changed
    try { out[f] = JSON.stringify(JSON.parse(u[f]), (k, v) => (typeof v === 'string' && /^data:/i.test(v) ? '' : v)); } catch { /* not a kept report */ }
  }
  return out;
}
