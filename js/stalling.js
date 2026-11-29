import { planLines } from './logic.js';
// Stalling reports: a train that stalled in a section, written up in the layout of
// the one-page stalling report (train and stalling details, sequence of events,
// detention, remarks, repercussions, load table and section profile). Everything
// that can be worked out is: the detention, the relief loco's wait, the remarks.
// Pure functions, no DOM.

import { toMin, gap } from './block.js';
import { letterCase, letterCaseLine, startCapital } from './lettercase.js';

export function blankStalling(day = '') {
  return {
    day, trainNo: '', locoNo: '', load: '', section: '', km: '', gradient: '', speed: '', signals: '', weather: '', caution: '', cause: '', detFrom: '', detTo: '',
    station: '', arr: '', dep: '',
    events: Array.from({ length: 6 }, () => ({ t: '', text: '' })),
    stallAt: '', reliefAt: '', spotDep: '',
    remarks: '', plan: [{ t: '', text: '' }, { t: '', text: '' }, { t: '', text: '' }], repercussions: ['', '', ''],
    loadHead: '', loadNote: '', loadImg: '', profileHead: '', profileNote: '', profileImg: '', profFrom: '', profTo: '', markX: '', markOff: false,
  };
}

/** Reads a stalling report out of its saved text; anything missing is blank. */
export function readStalling(text, day = '') {
  let o = {};
  try { o = JSON.parse(text) || {}; } catch { /* a blank report */ }
  const b = blankStalling(day);
  return {
    ...b, ...o,
    events: Array.isArray(o.events) && o.events.length ? o.events.map((e) => ({ t: String(e.t || ''), text: String(e.text || '') })) : b.events,
    plan: Array.isArray(o.plan) && o.plan.length ? o.plan.map((e) => (typeof e === 'string' ? { t: '', text: e } : { t: String(e.t || ''), text: String(e.text || '') })) : b.plan,
    repercussions: Array.isArray(o.repercussions) && o.repercussions.length ? o.repercussions.map(String) : b.repercussions,
  };
}

const text = (v) => String(v == null ? '' : v).trim();

/** The events that were written, in the order they were written. */
export const writtenEvents = (s) => s.events.map((e) => ({ t: text(e.t), text: text(e.text) })).filter((e) => e.t || e.text);
export const writtenRepercussions = (s) => s.repercussions.map(text).filter(Boolean).map(letterCaseLine);
/** The plan lines as written, time first: "12:10 Relief loco ordered" or just the text. */
export const writtenPlan = (s) => (s.plan || []).map((e) => [text(e.t), letterCase(text(e.text))].filter(Boolean).join(' ')).filter(Boolean);

/**
 * The events as the report shows them: when the time of the incident is given and no
 * event is the stalling itself, "Loco stalled at km ..." is the first row by itself.
 */
export function eventsOf(s) {
  const ev = writtenEvents(s).map((e) => ({ ...e, text: letterCase(e.text) }));
  const t = text(s.stallAt);
  if (t && !ev.some((e) => /stall/i.test(e.text))) {
    const km = text(s.km);
    ev.unshift({ t, text: km ? `Loco stalled at km ${km}` : 'Loco stalled' });
  }
  return ev;
}

/** The time of the first event whose words match, when it has a time. */
function timeOf(s, re) {
  const e = writtenEvents(s).find((x) => re.test(x.text) && toMin(x.t) !== null);
  return e ? e.t : '';
}

/** Stalled, relief loco arrived and spot departure: as written in the boxes, else found in the events. */
export function keyTimes(s) {
  return {
    stall: text(s.stallAt) || timeOf(s, /stall/i),
    relief: text(s.reliefAt) || timeOf(s, /relief.*(arr|came|reach)/i),
    spot: text(s.spotDep) || timeOf(s, /spot\s*dep/i),
  };
}

/** 111 -> "1 hr 51 min", 100 -> "1 hr 40 min", 120 -> "2 hr", 45 -> "45 min" */
export function fmtDuration(mins) {
  if (mins === null || mins === undefined) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h ? `${h} hr` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
}

/** The detention the train suffered and how long the relief loco took, from the key times. */
export function detention(s) {
  const k = keyTimes(s);
  // the detention runs between the two times written for it; left empty, from the time of the incident to the spot departure
  const from = text(s.detFrom) || k.stall;
  const to = text(s.detTo) || k.spot;
  const total = from && to ? gap(from, to) : null;
  const wait = k.stall && k.relief ? gap(k.stall, k.relief) : null;
  return { ...k, from, to, total, wait };
}

/** "Detention: 1 hr 51 min from 19:06 to 20:57 hrs. Relief loco arrived after 1 hr 40 min at 20:46 hrs." */
export function detentionText(s) {
  const d = detention(s);
  const parts = [];
  if (d.total !== null) parts.push(`Detention: ${fmtDuration(d.total)} from ${d.from} to ${d.to} hrs.`);
  if (d.wait !== null) parts.push(`Relief loco arrived after ${fmtDuration(d.wait)} at ${d.relief} hrs.`);
  return parts.join(' ');
}

/** The detention as lines for the block under the brief: ['Detention: 1 hr 51 min from 19:06 to 20:57 hrs.', 'Relief loco arrived ...']. */
export const detentionLines = (s) => { const d = detention(s); return [d.total !== null && `Detention: ${fmtDuration(d.total)} from ${d.from} to ${d.to} hrs.`, d.wait !== null && `Relief loco arrived after ${fmtDuration(d.wait)} at ${d.relief} hrs.`].filter(Boolean); };

/** The short form kept in the register's DET box: "1 HR 51 MIN". */
export const detShort = (s) => { const d = detention(s); return d.total === null ? '' : fmtDuration(d.total).toUpperCase(); };

export function reportTitle(s) {
  return `STALLING REPORT – TRAIN ${text(s.trainNo).toUpperCase() || '----'}`;
}

/** "Cause: DRIZZLING WEATHER · Section KMT–MLMG · Stalled at km 478/01" */
export function reportSubtitle(s) {
  return [
    text(s.cause) && `Cause: ${letterCase(text(s.cause))}`,
    text(s.section) && `Section ${text(s.section)}`,
    text(s.km) && `Stalled at km ${text(s.km)}`,
  ].filter(Boolean).join(' · ');
}

/** The left table: label and value, the key lines highlighted. Empty lines are left out. */
export function detailRows(s) {
  const km = text(s.km);
  return [
    ['Train No', text(s.trainNo), false],
    ['Loco No', text(s.locoNo), false],
    ['Load', text(s.load), false],
    ['Section', text(s.section), false],
    ['Stalled at', km ? `KM ${km}` : '', true],
    ['Gradient', text(s.gradient), true],
    ['Loco speed at stalling point', letterCase(text(s.speed)), false],
    ['Signal aspects', letterCase(text(s.signals)), false],
    ['Weather', letterCase(text(s.weather)), false],
    ['Caution order', letterCase(text(s.caution)), false],
    ['Cause of stalling', letterCase(text(s.cause)), true],
  ].filter(([, v]) => v);
}

/** The heading line of the events table: "KMT main line | Arr 16:47 · Dep 18:45". */
export function eventsHead(s) {
  const when = [text(s.arr) && `Arr ${text(s.arr)}`, text(s.dep) && `Dep ${text(s.dep)}`].filter(Boolean).join(' · ');
  return text(s.station) || when ? [text(s.station) || 'Train', when] : null;
}

/** The first rows of the chronology, the time first like every other row: [{ t: '13:39', text: 'GDQ DEP' }]. */
export function headRows(s) {
  const at = text(s.station) || 'Train';
  return [
    text(s.arr) && { t: text(s.arr), text: `${at} ARR` },
    text(s.dep) && { t: text(s.dep), text: `${at} DEP` },
  ].filter(Boolean);
}

/** An event is highlighted when it is the stalling itself. */
export const isStallEvent = (e) => /stall/i.test(e.text);

/**
 * The remarks: what was written, or if nothing was, a paragraph made from the
 * train timings and the events, in the words of the report.
 */
export function remarksText(s) {
  if (text(s.remarks)) return text(s.remarks);
  // The whole incident as one paragraph, each happening with its time:
  // "KPCC MLYG ARR at 09:45 HRS, crew on duty @ MLYG at 09:45 HRS, ready @ MLYG at 10:20 HRS ...", then the steps of
  // the plan of action in the same way (without a label). The detention is shown in a block below it.
  const who = [text(s.trainNo), text(s.station)].filter(Boolean).join(' ');
  const hrs = (t) => (/hrs?\b/i.test(t) ? t : `${t} HRS`);
  const at = (what, t) => {
    const w = text(what).replace(/[.;,\s]+$/, '').replace(/\s*@\s*/g, ' @ ');
    const when = text(t);
    if (!when) return w;
    if (w.includes(when.split(/[\u2013-]/)[0].trim()) && /\d\d[:.]\d\d/.test(w)) return w; // the words already carry the time
    const range = /^(\d{1,2}[:.]\d{2})\s*[\u2013-]\s*(\d{1,2}[:.]\d{2})$/.exec(when);
    if (range) return `${w} from ${range[1]} to ${hrs(range[2])}`;
    return `${w} at ${hrs(when)}`;
  };
  const incident = [
    text(s.arr) && at(`${who} ARR`, s.arr),
    text(s.dep) && at(`${who} DEP`, s.dep),
    ...eventsOf(s).map((e) => at(e.text || '', e.t)),
  ].filter(Boolean);
  const plan = (s.plan || []).map((e) => at(letterCase(text(e.text)), e.t)).filter(Boolean);
  const sentences = [
    incident.length && `${incident.join(', ')}.`,
    plan.length && `${plan.join(', ')}.`,
  ].filter(Boolean);
  return startCapital(sentences.join(' '));
}

/** The message for WhatsApp: the report in a few lines. */
export function whatsappText(s) {
  // "*DRTA-STALLING@KMT - MLMG*": train no, STALLING and the section or km as one bold heading
  const where = text(s.section) || (text(s.km) && `KM ${text(s.km)}`);
  const lines = [`*${[text(s.trainNo).toUpperCase(), 'STALLING'].filter(Boolean).join('-')}${where ? `@${where}` : ''}*`];
  if (where) lines.push('', `Location : ${where}`);
  if (text(s.trainNo)) lines.push(`Train no : ${text(s.trainNo).toUpperCase()}`);
  if (text(s.cause)) lines.push(`Cause: ${text(s.cause)}`);
  lines.push('');
  for (const [label, value] of detailRows(s)) lines.push(`${label}: ${value}`);
  const ev = eventsOf(s);
  if (ev.length) {
    lines.push('', '*Sequence of Events:*');
    for (const r of headRows(s)) lines.push(`${r.t}-${r.text}`);
    for (const e of ev) lines.push(e.t && e.text ? `${e.t}-${e.text}` : e.text || e.t);
  }
  const plan = writtenPlan(s);
  if (plan.length) { lines.push('', '*Plan of action:*'); lines.push(...planLines(plan)); }
  if (detentionText(s)) lines.push('', `*${detentionText(s)}*`);
  const rep = writtenRepercussions(s);
  if (rep.length) { lines.push('', '*Goods Repercussion:*'); rep.forEach((r, i) => lines.push(`${i + 1}. ${r}`)); }
  return lines.join('\n');
}

/** "478/01" -> 478.05 (the figure after the slash is the post within the km, 20 to the km); "478" -> 478; else null. */
export function kmValue(v) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+))?/.exec(String(v == null ? '' : v));
  if (!m) return null;
  return Number(m[1]) + (m[2] ? Math.min(Number(m[2]), 19) / 20 : 0);
}

/**
 * Where the stall is on the section profile, as a percentage of the picture's width: the
 * stall km between the km at the picture's left and right edges. A position set by hand
 * wins. null when the stall is not to be marked, or cannot be placed.
 */
export function markPosition(s) {
  if (s.markOff) return null;
  const clamp = (n) => Math.max(0, Math.min(100, n));
  if (text(s.markX) !== '' && !Number.isNaN(Number(s.markX))) return clamp(Number(s.markX));
  const km = kmValue(s.km);
  const a = kmValue(s.profFrom);
  const b = kmValue(s.profTo);
  if (km === null || a === null || b === null || a === b) return null;
  return clamp(((km - a) / (b - a)) * 100);
}

/** True when the report has something worth saving. */
export const hasContent = (s) => !!(text(s.trainNo) || text(s.cause) || eventsOf(s).length);
