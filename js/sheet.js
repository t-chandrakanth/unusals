// A small "sheet" model shared by the on-screen table, the PNG image and the
// Excel file, so all three always show the same thing.
//
// sheet = { name, cols: [width in characters], rows: [[cell | null, ...]] }
// cell  = { v: text, s: style name, colSpan?, rowSpan? }
// null  = a position covered by a merged cell above or to the left.

import { numbered, reportTitles, historyTitle, fmtDay, unusualsInOrder, workStatus } from './logic.js';
import { computeBlock, longMins } from './block.js';
import { letterCaseLine, letterCaseLines } from './lettercase.js';

export const STYLES = {
  // Navy title for other divisions, teal for SC division; light bands on
  // alternate rows; green, amber and red marks for the working column.
  title:    { bg: '#12263F', color: '#FFFFFF', align: 'center' },
  titleRed: { bg: '#0B6B5C', color: '#FFFFFF', align: 'center' },
  head:     { bg: '#DCE6F2', color: '#12263F', align: 'center' },
  serial:   { bg: '#F2B705', color: '#1B1300', align: 'center' },
  cell:     { bg: '#FFFFFF', color: '#17202B', align: 'center' },
  text:     { bg: '#FFFFFF', color: '#17202B', align: 'left' },
  alt:      { bg: '#F0F5FB', color: '#17202B', align: 'center' },
  altText:  { bg: '#F0F5FB', color: '#17202B', align: 'left' },
  // WORKING in green, NOT WORKING in red
  good:     { bg: '#1E9E5A', color: '#FFFFFF', align: 'center' },
  warn:     { bg: '#FFF0C7', color: '#7A5600', align: 'center' },
  bad:      { bg: '#D93025', color: '#FFFFFF', align: 'center' },
  muted:    { bg: '#F3F3F3', color: '#555555', align: 'center' },
  gap:      { bg: null, color: '#000000', align: 'center', noBorder: true },
  // The current location is highlighted in the position report.
  hl:       { bg: '#FFFF00', color: '#12263F', align: 'center' },
  // Unusual reports: red date above, yellow bands for the heading and DET.
  dateTitle: { bg: '#FFFFFF', color: '#FF0000', align: 'center' },
  band:      { bg: '#FFFF00', color: '#FF0000', align: 'center' },
  label:     { bg: '#FFFFFF', color: '#000000', align: 'left' },
  redLabel:  { bg: '#FFFFFF', color: '#D00000', align: 'left' },
  redText:   { bg: '#FFFFFF', color: '#D00000', align: 'left' },
};

const c = (v, s = 'cell', extra = {}) => ({ v: v == null ? '' : String(v), s, ...extra });
const spanRow = (cell, n) => [cell, ...Array(n - 1).fill(null)];

/** How a loco's "working" entry reads: good, warn (in shed, planned), bad (defective) or ''. */
export function workKind(working) {
  const s = workStatus(working);
  return s === 'WORKING' ? 'good' : s ? 'bad' : '';
}

export function reportSheet(locos, day) {
  const t = reportTitles(day);
  const rows = [];
  const all = numbered(locos);
  const serialCell = (r) => (r.span ? c(r.serial, 'serial', r.span > 1 ? { rowSpan: r.span } : {}) : null);

  rows.push(spanRow(c(t.other, 'title', { colSpan: 9 }), 9));
  rows.push(['S NO', 'DPWCS LOCO NO', 'TR.NO', 'CURRENT LOCATION', 'WORKING',
    'H/O TRAIN TO OTHER DIV', 'H/O POINT', 'H/O- TIME', 'REMARKS'].map((v) => c(v, v === 'CURRENT LOCATION' ? 'hl' : 'head')));
  const other = all.filter((r) => r.loco.division === 'OTHER');
  for (const r of other) {
    const l = r.loco;
    const z = r.serial % 2 ? 'cell' : 'alt';
    rows.push([serialCell(r), c(l.locoNo, z), c(l.trainNo, z), c(l.location, 'hl'), c(workStatus(l.working), workKind(l.working) || z),
      c(l.hoTrain, z), c(l.hoPoint, z), c(l.hoTime, z), c(l.remarks, r.serial % 2 ? 'text' : 'altText')]);
  }
  if (!other.length) rows.push(spanRow(c('NIL', 'cell', { colSpan: 9 }), 9));

  rows.push(spanRow(c('', 'gap', { colSpan: 9 }), 9));

  rows.push(spanRow(c(t.sc, 'titleRed', { colSpan: 9 }), 9));
  rows.push([...['S NO', 'DPWCS LOCO NO', 'TR.NO', 'CURRENT LOCATION', 'WORKING']
    .map((v) => c(v, v === 'CURRENT LOCATION' ? 'hl' : 'head')), c('REMARKS', 'head', { colSpan: 4 }), null, null, null]);
  const sc = all.filter((r) => r.loco.division === 'SC');
  for (const r of sc) {
    const l = r.loco;
    const z = r.serial % 2 ? 'cell' : 'alt';
    rows.push([serialCell(r), c(l.locoNo, z), c(l.trainNo, z), c(l.location, 'hl'), c(workStatus(l.working), workKind(l.working) || z),
      c(l.remarks, z, { colSpan: 4 }), null, null, null]);
  }
  if (!sc.length) rows.push(spanRow(c('NIL', 'cell', { colSpan: 9 }), 9));

  return { name: `Locos ${fmtDay(day)}`, cols: [6, 20, 14, 22, 16, 20, 12, 16, 44], rows };
}

export function historySheet(label, summary, fromKey, toKey) {
  // The "updated by" column only appears when the data is shared between people.
  const withBy = summary.some((r) => r.by);
  const head = ['DATE', 'TIME', 'TR.NO', 'CURRENT LOCATION', 'DIVISION',
    'H/O TRAIN', 'H/O POINT', 'H/O- TIME', 'WORKING', 'REMARKS'];
  const cols = [13, 11, 16, 20, 12, 14, 12, 16, 16, 40];
  if (withBy) { head.push('UPDATED BY'); cols.push(16); }
  const rows = [
    spanRow(c(historyTitle(label, fromKey, toKey), 'title', { colSpan: head.length }), head.length),
    head.map((v) => c(v, 'head')),
  ];
  let n = 0;
  for (const r of summary) {
    const d = r.data;
    if (!r.carried) n++;
    const s = r.carried ? 'muted' : (n % 2 ? 'cell' : 'alt');
    const row = [
      c(fmtDay(r.day), 'serial'),
      c(r.carried ? 'no change' : r.time, s),
      c(d.trainNo, s), c(d.location, s),
      c(d.division === 'OTHER' ? 'OTHER DIV' : 'SC DIV', s),
      c(d.hoTrain, s), c(d.hoPoint, s), c(d.hoTime, s), c(workStatus(d.working), (!r.carried && workKind(d.working)) || s),
      c(r.kind === 'removed' ? 'REMOVED FROM LIST' : d.remarks, r.carried ? 'muted' : (n % 2 ? 'text' : 'altText')),
    ];
    if (withBy) row.push(c(r.by, s));
    rows.push(row);
  }
  if (!summary.length) {
    rows.push(spanRow(c('No records in this period', 'cell', { colSpan: head.length }), head.length));
  }
  return { name: 'Summary', cols, rows };
}

/**
 * Unusual reports in the daily-sheet layout: one block per report with a red
 * "UNUSALS-DATE-..." line above it and a running serial number, oldest first.
 */
export function unusualSheet(list, name = 'Unusuals') {
  const rows = [];
  unusualsInOrder(list).forEach((u, i) => {
    if (i) rows.push(spanRow(c('', 'gap', { colSpan: 3 }), 3));
    const fields = [
      ['TRAIN DETAILS', letterCaseLine(u.title), 'band', 'band'],
      ['LOCATION', u.location, 'label', 'cell'],
      ['TRAIN NO', u.trainNo, 'label', 'cell'],
      ['LOCO NO', u.locoNo, 'label', 'cell'],
      u.load && ['LOAD', u.load, 'label', 'cell'],
      u.ex && ['EX', u.ex, 'label', 'cell'],
      u.loadingPoint && ['LOADING POINT', u.loadingPoint, 'label', 'cell'],
      ['REASON', letterCaseLines(u.reason), 'label', 'text'],
      u.wagonNo && ['WAGON NO', u.wagonNo, 'redLabel', 'redText'],
      u.bpcNo && ['BPC NO', u.bpcNo, 'redLabel', 'redText'],
      ['DET', u.det, 'band', 'band'],
      u.rep && ['REP', u.rep, 'label', 'cell'],
    ].filter(Boolean);
    rows.push(spanRow(c(`UNUSALS-DATE-${fmtDay(u.day)}`, 'dateTitle', { colSpan: 3 }), 3));
    fields.forEach(([label, value, ls, vs], j) => {
      rows.push([j === 0 ? c(i + 1, 'serial', { rowSpan: fields.length }) : null, c(label, ls), c(value, vs)]);
    });
  });
  if (!rows.length) rows.push(spanRow(c('No unusual reports', 'cell', { colSpan: 3 }), 3));
  return { name, cols: [6, 18, 72], rows };
}

/** A block detention report as a table, for the picture, the PDF and the Excel file. */
export function blockSheet(b) {
  const k = computeBlock(b);
  const pair = (label, value) => [c(label, 'head', { colSpan: 2 }), null, c(value, 'cell', { colSpan: 4 }), null, null, null];
  const rows = [
    spanRow(c('SIR,', 'text', { colSpan: 6 }), 6),
    spanRow(c(k.title, 'title', { colSpan: 6 }), 6),
  ];
  if (b.from || b.to) rows.push(pair('BLOCK PERMITTED', `${b.from || '--:--'} TO ${b.to || '--:--'} HRS${k.duration !== null ? `   (DURATION ${longMins(k.duration)})` : ''}`));
  if (b.cleared) rows.push(pair('BLOCK CLEARED AT', `${b.cleared} HRS`));
  if (k.burst !== null) rows.push(pair('BLOCK BURST', k.burst > 0 ? `${k.burst} MINS` : 'NIL'));
  rows.push(spanRow(c('', 'gap', { colSpan: 6 }), 6));
  rows.push(spanRow(c('REPERCUSSIONS', 'titleRed', { colSpan: 6 }), 6));
  rows.push(['S NO', 'TR.NO', 'AT', 'FROM', 'TO', 'DETENTION'].map((v) => c(v, 'head')));
  for (const r of k.rows) {
    const z = r.n % 2 ? 'cell' : 'alt';
    rows.push([c(r.n, 'serial'), c(String(r.tr || '').toUpperCase(), z), c(String(r.at || '').toUpperCase(), z), c(r.from ? `${r.from} HRS` : '', z),
      c(r.to ? `${r.to} HRS` : 'STILL NOT DEPARTED', z), c(r.det ? `${r.det.mins} MINS${r.det.still ? ` (UP TO ${b.asOn} HRS)` : ''}` : '', z)]);
  }
  if (!k.rows.length) rows.push(spanRow(c('NIL', 'cell', { colSpan: 6 }), 6));
  return { name: 'Block detention', cols: [7, 14, 12, 14, 24, 34], rows };
}
