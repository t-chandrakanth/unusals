// The sequence of events of a failure: rows of a time and what happened. It is kept
// as plain text, one event to a line ("19:06 Loco stalled at km 478/01"), in the
// same box the reason was always written in, so older reports, the shared
// sheets and the WhatsApp text all keep working.

const CLOCK = '\\d{1,2}[:.]\\d{2}(?:\\s*(?:HRS|HR|hrs|hr))?';
const LINE = new RegExp(`^\\s*(${CLOCK}(?:\\s*[-\\u2013\\u2014]\\s*${CLOCK})?)(?:\\s*[-:\\u2013\\u2014]\\s*|\\s+)(.*)$`);
const ONLY_TIME = new RegExp(`^\\s*(${CLOCK}(?:\\s*[-\\u2013\\u2014]\\s*${CLOCK})?)\\s*$`);

/** "19:06 Loco stalled\nBacked up" -> [{ t: '19:06', text: 'Loco stalled' }, { t: '', text: 'Backed up' }] */
export function parseEvents(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\r/g, '');
    if (!line.trim()) continue;
    const only = ONLY_TIME.exec(line);
    if (only) { out.push({ t: only[1].trim(), text: '' }); continue; }
    const m = LINE.exec(line);
    out.push(m ? { t: m[1].trim(), text: m[2].trim() } : { t: '', text: line.trim() });
  }
  return out;
}

/** The rows back to text; rows with nothing in them are dropped. */
export function formatEvents(rows) {
  return rows
    .map((r) => [String(r.t || '').trim(), String(r.text || '').trim()].filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');
}

/**
 * A time typed as numbers becomes a clock as it is typed: 1906 -> 19:06, 906 -> 9:06, and "19" gets its colon at once.
 * Anything that is not only digits (a range, "HRS", words) is left as typed. deleting: the colon is not put back,
 * so backspace works.
 */
export function autoClock(value, deleting = false) {
  const v = String(value || '');
  if (!/^[\d:]*$/.test(v)) return v;
  const d = v.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 1) return d;
  const hourFirst = Number(d.slice(0, 2)) <= 23;
  if (d.length === 2) return hourFirst ? (deleting ? d : `${d}:`) : `${d[0]}:${d[1]}`;
  if (d.length === 3) return hourFirst ? `${d.slice(0, 2)}:${d[2]}` : `${d[0]}:${d.slice(1)}`;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
}

/**
 * Makes a text box a time box: it shows --:-- while empty, and numbers typed at its end turn into a clock.
 * Call it before the box's own input handler is added, so that handler sees the finished time.
 */
export function clockBox(el) {
  el.placeholder = '--:--';
  el.classList.add('clk');
  el.addEventListener('input', (e) => {
    if (el.selectionStart !== el.value.length) return; // text being changed in the middle is left alone
    const fixed = autoClock(el.value, /^delete/.test(e.inputType || ''));
    if (fixed !== el.value) el.value = fixed;
  });
  return el;
}

/**
 * The rows on the page: a time box, a box for what happened, a remove button, and a button to add a row.
 * h: the app's element builder. text: the events as saved. onChange(text): called as they are typed.
 * Enter in the "what happened" box starts the next row.
 */
import { insertButton } from './lines.js';

export function eventsEditor(h, text, onChange, { min = 4 } = {}) {
  const rows = parseEvents(text);
  while (rows.length < min) rows.push({ t: '', text: '' });
  const box = h('div', { class: 'evbox' });
  const emit = () => onChange(formatEvents(rows));
  const draw = (focusRow) => {
    box.replaceChildren(
      ...rows.map((r, i) => {
        const time = clockBox(h('input', { type: 'text', class: 'evt', 'aria-label': `Time of event ${i + 1}`, autocomplete: 'off', value: r.t }));
        const what = h('input', { type: 'text', class: 'evw', placeholder: 'What happened', 'aria-label': `What happened in event ${i + 1}`, autocomplete: 'off', value: r.text });
        time.addEventListener('input', () => { r.t = time.value; emit(); });
        what.addEventListener('input', () => { r.text = what.value; emit(); });
        what.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          rows.splice(i + 1, 0, { t: '', text: '' });
          draw(i + 1);
        });
        return h('div', { class: 'evrow' }, time, what,
          insertButton(h, `Add an event below event ${i + 1}`, () => { rows.splice(i + 1, 0, { t: '', text: '' }); draw(i + 1); }),
          h('button', {
          type: 'button', class: 'x', title: 'Remove this row', 'aria-label': `Remove event ${i + 1}`,
          onclick: () => { rows.splice(i, 1); if (!rows.length) rows.push({ t: '', text: '' }); emit(); draw(); },
        }, '×'));
      }),
      h('button', { type: 'button', class: 'btn small', onclick: () => { rows.push({ t: '', text: '' }); draw(rows.length - 1); } }, '+ Add a row'));
    if (focusRow !== undefined) { const el = box.querySelectorAll('.evt')[focusRow]; if (el) el.focus(); }
  };
  draw();
  return box;
}
