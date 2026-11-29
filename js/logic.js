// Pure data logic: no DOM, no storage. Everything here is covered by tests.

import { parseEvents } from './events.js';
import { repLines } from './repercussions.js';
import { letterCase, letterCaseLine } from './lettercase.js';

export const FIELDS = [
  'locoNo', 'dueDate', 'trainNo', 'location', 'division',
  'hoTrain', 'hoPoint', 'hoTime', 'foisDate', 'working', 'remarks', 'sameSerial',
];

export const UNUSUAL_FIELDS = ['day', 'time', 'title', 'location', 'trainNo', 'locoNo', 'load', 'ex', 'loadingPoint', 'reason', 'det', 'detFrom', 'detTo', 'rep', 'incident', 'official', 'type', 'wagonNo', 'bpcNo', 'plan', 'app', 'block', 'stalling', 'photos', 'repAsOn'];

export const DIVISIONS ={ OTHER: 'Other division', SC: 'SC division' };

const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD (sortable). */
export function dayKey(d) {
  d = new Date(d);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM-DD -> DD-MM-YYYY, the format used on the report. */
export function fmtDay(key) {
  const [y, m, d] = key.split('-');
  return `${d}-${m}-${y}`;
}

export function fmtTime(d) {
  d = new Date(d);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** DD-MM-YY HH:MM, the format used in the H/O time column. */
export function fmtDateTime(d) {
  d = new Date(d);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${String(d.getFullYear()).slice(2)} ${fmtTime(d)}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function blankLoco(division = 'SC') {
  return {
    id: uid(), locoNo: '', dueDate: '', trainNo: '', location: '', division,
    hoTrain: '', hoPoint: '', hoTime: '', foisDate: '', working: '', remarks: '',
    sameSerial: false, updatedAt: '',
  };
}

/** Only the tracked fields of a loco, trimmed. */
export function pick(loco) {
  const out = {};
  for (const f of FIELDS) {
    const v = loco[f];
    out[f] = typeof v === 'string' ? v.trim() : (f === 'sameSerial' ? !!v : (v ?? ''));
  }
  return out;
}

export function sameFields(a, b) {
  const pa = pick(a), pb = pick(b);
  return FIELDS.every((f) => pa[f] === pb[f]);
}

/**
 * The FOIS message date written inside a remark (DD-MM-YYYY), as YYYY-MM-DD.
 * Used for locos saved before the date had its own field.
 */
export function foisDateFromRemarks(remarks) {
  const m = /\bon\s+(\d{2})-(\d{2})-(\d{4})/i.exec(remarks || '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

export function foisRemark(day) {
  return `FOIS message given to the division on ${fmtDay(day)}. Following it up with the Division regularly. FOIS MESSAGE GIVEN TODAY IT SELF.`;
}

/**
 * Report order: other-division locos first, then SC division, with one running
 * serial number. A loco marked sameSerial shares the number of the loco above
 * it (a split consist shown as two rows under one S.No).
 * span is the number of rows the serial cell covers; 0 means "covered above".
 */
export function numbered(locos) {
  const out = [];
  let serial = 0;
  for (const division of ['OTHER', 'SC']) {
    let head = null;
    for (const loco of locos.filter((l) => l.division === division)) {
      if (loco.sameSerial && head) {
        head.span++;
        out.push({ loco, serial, span: 0 });
      } else {
        serial++;
        head = { loco, serial, span: 1 };
        out.push(head);
      }
    }
  }
  return out;
}

/**
 * The moment the current round of updating began: when the last report was
 * sent, or the start of today if nothing has been sent yet today.
 */
/** Saved with the Save button, not sent: the name carries a "(saved)" mark, which is what the shared database keeps. */
export const isSavedCopy = (r) => /\(saved\)\s*$/.test(String((r && r.by) || ''));

/** The name without the mark. */
export const savedBy = (r) => String((r && r.by) || '').replace(/\s*\(saved\)\s*$/, '');

export function roundStart(reports, now = new Date()) {
  let since = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  // A position that was only saved (marked after the name) is a record, not a report sent: the dots stay as they are.
  for (const r of reports) if (r.at > since && !isSavedCopy(r)) since = r.at;
  return since;
}

/** Has this loco been updated, or confirmed unchanged, in the current round? */
export function isUpdated(loco, since) {
  return (loco.updatedAt || '') > since || (loco.checkedAt || '') > since;
}

export function blankUnusual(day) {
  return { id: uid(), day, time: '', title: '', location: '', trainNo: '', locoNo: '', load: '', ex: '', loadingPoint: '', reason: '', plan: '', det: '', detFrom: '', detTo: '', rep: '', incident: '', official: '', type: '', wagonNo: '', bpcNo: '', app: '', block: '', photos: '', repAsOn: '' };
}

/**
 * Detention between two clock times (HH:MM), in minutes only: "399 MIN".
 * A To that is earlier than From means it ran past midnight. '' if either is missing.
 */
export function detentionBetween(from, to) {
  const minutes = (t) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const a = minutes(from);
  const b = minutes(to);
  if (a === null || b === null) return '';
  let d = b - a;
  if (d < 0) d += 24 * 60;
  return `${d} MIN`;
}

/** Only the written fields of an unusual report, trimmed. */
export function pickUnusual(u) {
  const out = {};
  for (const f of UNUSUAL_FIELDS) out[f] = String(u[f] ?? '').trim();
  return out;
}

export function sameUnusual(a, b) {
  const pa = pickUnusual(a), pb = pickUnusual(b);
  return UNUSUAL_FIELDS.every((f) => pa[f] === pb[f]);
}

/** Newest day first; within a day, the order they were written in. */
export function unusualsByDay(list) {
  const days = new Map();
  const byTime = (a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || '');
  for (const u of [...list].sort(byTime)) {
    if (!days.has(u.day)) days.set(u.day, []);
    days.get(u.day).push(u);
  }
  return [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

/** Oldest day first, the order of the monthly statement. */
export function unusualsInOrder(list) {
  return unusualsByDay(list).reverse().flatMap(([, items]) => items);
}

/**
 * One report as the text message: the heading, location, train, loco and load, the events one to a line
 * ("21:04-WHAT HAPPENED"), the wagon and BPC, the detention and the repercussions. A box that was not
 * written is left out.
 */
export function unusualMessage(u) {
  return cwMessage(u);
}

/**
 * One report as the control-office message: bold "TRAIN NO-TRAIN DETAILS@LOCATION" heading; loco and load; the
 * wagon and BPC when there are any; then the bold sections "Sequence of Events" (one dash per
 * event, time at the end), "Plan of action" (numbered) and "Goods Repercussion" (numbered, the
 * first train's detention in bold). A box that was not written is left out.
 */
/**
 * Plan of action lines for a message: a line written with a time at the start keeps it
 * ("12:10-RELIEF LOCO ORDERED"); the lines without a time are numbered 1., 2. in their own order.
 */
export function planLines(plan) {
  let n = 0;
  return plan.map((p) => (/^\d{1,2}[:.]\d{2}\b/.test(p) ? p.replace(/^(\d{1,2}[:.]\d{2})\s*[-:]?\s*/, '$1-') : `${++n}. ${p}`));
}

/** "*YTPY-LOCO FAILED@KZJ*": the train no, the train details and the location as one bold heading. */
export function messageHeading(u) {
  const t = (v) => String(v == null ? '' : v).trim();
  const title = t(u.title).toUpperCase();
  const train = t(u.trainNo).toUpperCase();
  // a heading that already starts with the train no is not given it twice
  const parts = title.startsWith(train) && train ? [title] : [train, title];
  const head = parts.filter(Boolean).join('-') + (t(u.location) ? `@${t(u.location)}` : '');
  return head ? `*${head}*` : '';
}

export function cwMessage(u) {
  const t = (v) => String(v == null ? '' : v).trim();
  const out = [];
  const head = messageHeading(u);
  if (head) out.push(head, '');
  const rows = [['Location', u.location], ['Train no', u.trainNo], ['Loco no', u.locoNo], ['Load', u.load], ['Ex', u.ex], ['Loading point', u.loadingPoint]].filter(([, v]) => t(v));
  if (rows.length) out.push(...rows.map(([k, v]) => `${k} : ${t(v)}`), '');
  const wagons = t(u.wagonNo).split('\n').map((w) => w.trim()).filter(Boolean);
  const wagon = [...wagons.map((w) => ['Wagon no', w]), ['BPC no', u.bpcNo]].filter(([, v]) => t(v));
  if (wagon.length) out.push(...wagon.map(([k, v]) => `${k} : ${t(v)}`), '');
  // time first on every line: "08:30-KZJ YTPY ARR"
  const events = parseEvents(u.reason).map((e) => (e.t && e.text ? `${e.t}-${letterCase(e.text)}` : letterCase(e.text) || e.t));
  if (events.length) out.push('', '*Sequence of Events:*', ...events, '');
  // plan lines keep a leading time if one was written, otherwise they are numbered
  const plan = repLines(u.plan);
  if (plan.length) out.push('*Plan of action:*', ...planLines(plan).map(letterCaseLine), '');
  if (t(u.det)) out.push(`*Detention :* ${t(u.det)}`, '');
  let official = {};
  try { official = JSON.parse(u.official) || {}; } catch { /* no official report */ }
  const rep = repLines(t(u.rep) || t(official.repercussions));
  if (rep.length) {
    out.push('', '*Goods Repercussion (if any):*', ...rep.map((r, n) => {
      // the trains and stations are codes, so only the words "not departed" and "up to" go to small letters
      const w = r.replace(/NOT DEPARTED/g, 'not departed').replace(/\(UP TO /g, '(up to ');
      return `${n + 1}. ${n === 0 ? w.replace(/(DET\s*:?\s*\d+\s*MINS?)/i, '*$1*') : w}`;
    }));
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

/** The DPWCS loco failures of a list as one message: each report in the DPWCS style, one after another, oldest day first. */
export function dpwcsUnusualText(list) {
  return unusualsInOrder(list).map((u) => cwMessage(u)).join('\n\n\n');
}

/** The reports of a list as one message, each under its date, oldest day first. */
export function unusualText(list) {
  return unusualsInOrder(list).map((u, i) => `*${i + 1}. UNUSALS-DATE-${fmtDay(u.day)}*\n${unusualMessage(u)}`).join('\n\n');
}

/**
 * What a loco's "working" entry means: 'WORKING', 'NOT WORKING', or '' when nothing is written.
 * Entries from before are read too: YES, YES/MU and the like are working; Shed in, DEFICTIVE,
 * P/I - PLANING and anything else written are not.
 */
export function workStatus(working) {
  const w = String(working == null ? '' : working).trim();
  if (!w || /^[-\u2013\s]*$/.test(w)) return '';
  return /^(YES|WORKING|OK|GOOD)\b/i.test(w) ? 'WORKING' : 'NOT WORKING';
}

export function emptyState() {
  return { version: 1, locos: [], log: [], reports: [], unusuals: [] };
}

/** All state changes go through here so every edit is logged with its time. */
export function reduce(state, action) {
  switch (action.type) {
    case 'save': {
      const now = action.now;
      const existing = state.locos.find((l) => l.id === action.loco.id);
      if (existing && sameFields(existing, action.loco)) return state;
      const loco = { ...existing, ...action.loco, ...pick(action.loco), updatedAt: now, updatedBy: action.by || '' };
      let locos;
      if (!existing) {
        locos = [...state.locos, loco];
      } else if (existing.division !== loco.division) {
        // Moved between divisions: goes to the end of its new section.
        loco.sameSerial = false;
        locos = [...state.locos.filter((l) => l.id !== loco.id), loco];
      } else {
        locos = state.locos.map((l) => (l.id === loco.id ? loco : l));
      }
      const entry = {
        id: uid(), locoId: loco.id, at: now,
        kind: existing ? 'updated' : 'created', data: pick(loco), by: action.by || '',
      };
      return { ...state, locos, log: [...state.log, entry] };
    }
    case 'check': {
      // "Looked at it, nothing has changed": counts as updated for the round
      // without adding a history entry.
      if (!state.locos.some((l) => l.id === action.id)) return state;
      return { ...state, locos: state.locos.map((l) => (l.id === action.id ? { ...l, checkedAt: action.now } : l)) };
    }
    case 'remove': {
      const loco = state.locos.find((l) => l.id === action.id);
      if (!loco) return state;
      const entry = { id: uid(), locoId: loco.id, at: action.now, kind: 'removed', data: pick(loco), by: action.by || '' };
      return { ...state, locos: state.locos.filter((l) => l.id !== loco.id), log: [...state.log, entry] };
    }
    case 'move': {
      const i = state.locos.findIndex((l) => l.id === action.id);
      if (i < 0) return state;
      const division = state.locos[i].division;
      let j = i + action.dir;
      while (j >= 0 && j < state.locos.length && state.locos[j].division !== division) j += action.dir;
      if (j < 0 || j >= state.locos.length) return state;
      const locos = [...state.locos];
      [locos[i], locos[j]] = [locos[j], locos[i]];
      return { ...state, locos };
    }
    case 'addReport':
      return { ...state, reports: [...state.reports, action.report] };
    case 'removeReport':
      return { ...state, reports: state.reports.filter((r) => r.id !== action.id) };
    case 'saveUnusual': {
      const existing = state.unusuals.find((u) => u.id === action.unusual.id);
      if (existing && sameUnusual(existing, action.unusual)) return state;
      const unusual = { ...existing, id: action.unusual.id, ...pickUnusual(action.unusual), updatedAt: action.now, updatedBy: action.by || '' };
      return { ...state, unusuals: existing
        ? state.unusuals.map((u) => (u.id === unusual.id ? unusual : u))
        : [...state.unusuals, unusual] };
    }
    case 'removeUnusual':
      return { ...state, unusuals: state.unusuals.filter((u) => u.id !== action.id) };
    default:
      return state;
  }
}

/**
 * Day-wise history of one loco between two days (inclusive).
 * Each update made on a day is its own row. A day with no update repeats the
 * last known position, marked carried: true, so every day has an answer.
 */
export function daySummary(log, locoId, fromKey, toKey) {
  const entries = log.filter((e) => e.locoId === locoId).sort((a, b) => a.at.localeCompare(b.at));
  const rows = [];
  if (!entries.length || fromKey > toKey) return rows;
  let i = 0;
  let last = null;
  // Catch up to the state as it was before the range starts.
  while (i < entries.length && dayKey(entries[i].at) < fromKey) last = entries[i++];
  for (let day = fromKey; day <= toKey; day = addDays(day, 1)) {
    let any = false;
    while (i < entries.length && dayKey(entries[i].at) === day) {
      last = entries[i++];
      any = true;
      rows.push({ day, time: fmtTime(last.at), kind: last.kind, data: last.data, by: last.by || '', carried: false });
    }
    if (!any && last && last.kind !== 'removed') {
      rows.push({ day, time: '', kind: last.kind, data: last.data, by: '', carried: true });
    }
  }
  return rows;
}

/**
 * The whole fleet as it stood at the end of a given day, rebuilt from the
 * log. Locos keep their current list order; ones removed since then follow.
 */
export function locosOnDay(state, day) {
  const last = new Map();
  for (const e of [...state.log].sort((a, b) => a.at.localeCompare(b.at))) {
    if (dayKey(e.at) <= day) last.set(e.locoId, e);
  }
  const out = [];
  const take = (id) => {
    const e = last.get(id);
    if (e && e.kind !== 'removed') out.push({ id, updatedAt: e.at, ...e.data });
    last.delete(id);
  };
  for (const l of state.locos) take(l.id);
  for (const id of [...last.keys()]) take(id);
  return out;
}

/** Every loco that has history, including removed ones. */
export function locoChoices(state) {
  const out = state.locos.map((l) => ({ id: l.id, label: l.locoNo || '(no number)' }));
  const seen = new Set(out.map((o) => o.id));
  const removed = new Map();
  for (const e of state.log) if (!seen.has(e.locoId)) removed.set(e.locoId, e.data.locoNo);
  for (const [id, no] of removed) out.push({ id, label: `${no || '(no number)'} (removed)` });
  return out;
}

export function reportTitles(day) {
  return {
    other: `DPWS LOCOS IN OTHER DIV DATA DT-${fmtDay(day)}`,
    sc: `SC DIV DPWS LOCOS DATA DT-${fmtDay(day)}`,
  };
}

/** Plain-text report for pasting into WhatsApp or SMS. */
export function reportText(locos, day) {
  const t = reportTitles(day);
  const rows = numbered(locos);
  const lines = [];
  const section = (title, division, detail) => {
    lines.push(`*${title}*`);
    const list = rows.filter((r) => r.loco.division === division);
    if (!list.length) lines.push('NIL');
    for (const { loco, serial } of list) {
      lines.push(`${serial}. ${loco.locoNo}`);
      lines.push(`   TR: ${loco.trainNo || '-'}${workStatus(loco.working) ? ` | ${workStatus(loco.working)}` : ''}`);
      lines.push(`   Loc: ${loco.location || '-'}`);
      const d = detail(loco);
      if (d) lines.push(`   ${d}`);
      if (loco.remarks) lines.push(`   Rem: ${loco.remarks}`);
    }
  };
  section(t.other, 'OTHER', (l) =>
    `H/O: ${l.hoTrain || '-'} at ${l.hoPoint || '-'}, ${l.hoTime || '-'}`);
  lines.push('');
  section(t.sc, 'SC', () => '');
  return lines.join('\n');
}

export function historyTitle(label, fromKey, toKey) {
  return `LOCO ${label} DAY-WISE SUMMARY ${fmtDay(fromKey)} TO ${fmtDay(toKey)}`;
}

export function historyText(label, rows, fromKey, toKey) {
  const lines = [`*${historyTitle(label, fromKey, toKey)}*`];
  if (!rows.length) lines.push('No records in this period.');
  for (const r of rows) {
    const d = r.data;
    const where = d.division === 'OTHER'
      ? `Other div | H/O ${d.hoTrain || '-'} at ${d.hoPoint || '-'}, ${d.hoTime || '-'}`
      : `SC div${workStatus(d.working) ? ` | ${workStatus(d.working)}` : ''}`;
    const when = r.carried ? `${fmtDay(r.day)} (no change)` : `${fmtDay(r.day)} ${r.time}`;
    const tail = r.kind === 'removed' ? ' | REMOVED FROM LIST' : (d.remarks ? ` | ${d.remarks}` : '');
    const who = r.by ? ` | by ${r.by}` : '';
    lines.push(`${when}: TR ${d.trainNo || '-'} | ${d.location || '-'} | ${where}${tail}${who}`);
  }
  return lines.join('\n');
}
