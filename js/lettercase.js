// What the reports say, in letter case: an ordinary word written in all capitals is shown in small letters
// ("TRAIN STOPPED BY TMR" -> "Train stopped by TMR"), with a capital at the start of each sentence. Codes stay in
// capitals: a word with no vowel (KPCC, GDQ, VKB, TMR, KM), the railway terms in KEEP, and every code the app has seen
// in a train, loco, location or wagon box (learnCodes). A word that is already in small letters or has both kinds is
// left as it is, and so are numbers. Used for the copied text, the PDF, the picture and the Excel file; the saved
// report itself is not changed. Pure functions, no DOM.

const KEEP = new Set([
  'LP', 'ALP', 'CLI', 'TMR', 'TMRT', 'TXR', 'PWI', 'ENGG', 'SSE', 'ADEN', 'DEN', 'DRM', 'ADRM', 'BPC', 'EOT', 'OHE', 'TSR', 'DET', 'ARR', 'DEP',
  'STN', 'SIG', 'CCC', 'FOIS', 'FIR', 'PSR', 'LE', 'MU', 'SL', 'RD', 'UP', 'DN', 'BV', 'CAF', 'JBP', 'JSG', 'JSGR', 'STB', 'BOXN', 'BOXNHL', 'BCN',
  'BCNHL', 'BTPN', 'BRN', 'BLC', 'WAG', 'HRS', 'MINS', 'MIN', 'OBHS', 'TNO', 'RTM', 'ICD', 'CGS', 'SECR', 'SCR', 'NR', 'NCR', 'NER', 'WCR', 'ECR',
  'ECOR', 'SER', 'SWR', 'IMP', 'NIL', 'IRCA', 'DPWCS', 'ROH', 'POH', 'IOH', 'TOR', 'CTR', 'PL', 'RL', 'BG', 'SG', 'NG', 'AC', 'DC', 'SPM',
  'CO', 'IB', 'OB', 'TL',
]);
// ordinary words of the reports: always small letters, even when the same word is also written in a train or place box
const WORDS = new Set((
  'BY MY WHY TRY DRY A ABOUT ABOVE ACCORDING AFTER AGAIN AGAINST ALL ALSO AN AND ANY ARE ARRANGED ARRIVED AS ASKED AT ATTACH ATTACHED AVAILABLE AWAY ' +
  'BACK BACKED BANKER BE BECAUSE BEEN BEFORE BEING BETWEEN BLOCK BOTH BRAKE BRAKES BROKEN BUT CALLED CAME CANCELLED CAUSE CAUSED CHANGE CHANGED CHECK ' +
  'CHECKED CLEAR CLEARED COMMUNICATION CONTROL COUPLING CREW DAMAGE DAMAGED DEFECT DEFECTIVE DELAY DELAYED DEPARTED DETACH DETACHED DETAINED DID DONE ' +
  'DOWN DRIVER DUE DURING EACH ENGINE ENTERED EXAMINATION EXAMINED FAILED FAILURE FAULT FIRE FIT FITTED FIRST FOLLOWING FOR FORMATION FOUND FROM FRONT ' +
  'FULL GIVEN GOING GOODS GUARD HAD HAS HAVE HE HEAVY HELD HER HIM HIS HOME HOT HOUR HOURS HOW IF IN INFORMED INSPECTION INTO IS IT ITS JOINED LAST LEFT ' +
  'LESS LET LINE LOAD LOADED LOCO LOCOS LONG LOOP LOOSE MAIN MAY MORE MOVE MOVED NEAR NEW NEXT NO NOT NOTICED NOW OF OFF ON ONE ONLY OPPOSITE OR OTHER ' +
  'OUR OUT OVER PASSED PASSING PERMITTED PLACED PLANNED PLATFORM POSITION PRESSURE PRIOR PROBLEM PROCEEDED PULLED PUT RAKE READY REACHED REASON REPORTED ' +
  'REQUIRED RESTARTED RESUMED RUN RUNNING SAME SAID SECOND SECTION SENT SET SHED SHORT SIDE SIGNAL SO SOME SOUND SPEED SPOT STARTED STARTER STATION ' +
  'STAYED STOPPED STOPPING STUCK SUCH TAKEN TEST THAN THAT THE THEIR THEM THEN THERE THESE THEY THIS THOSE THROUGH TIME TO TOO TOP TRAIN TRAILING ' +
  'TRAINS TROUBLE TRYING TWO UNDER UNABLE UNTIL UNUSUAL UPON USED VERY WAGON WAGONS WAS WATER WE WENT WERE WHEEL WHEELS WHEN WHERE WHICH WHILE WILL WITH ' +
  'WITHOUT WORK WORKING WRONG YARD YES YET YOU'
).split(' '));
let learned = new Set();

/** Codes the app has met in the train, loco and place boxes of the reports: they stay in capitals (but never an ordinary word of WORDS). */
export function learnCodes(texts) {
  const next = new Set();
  for (const t of texts) for (const w of String(t || '').match(/[A-Za-z]{2,}/g) || []) if (w === w.toUpperCase() && !WORDS.has(w)) next.add(w);
  learned = next;
}

const isCode = (w) => !WORDS.has(w) && (KEEP.has(w) || learned.has(w) || !/[AEIOU]/.test(w));

/** A capital at the start of the text and of each sentence and line. */
export const startCapital = (s) => String(s).replace(/(^|[.!?]\s+|\n\s*)([a-z])/g, (_, b, c) => b + c.toUpperCase());

/** All capitals -> letter case; a capital at the start of the text and of each sentence and line. */
export function letterCase(value) {
  const s = String(value == null ? '' : value);
  if (!/[A-Z]/.test(s)) return s;
  const small = s.replace(/[A-Za-z]+/g, (w, at) => {
    if (w !== w.toUpperCase() || w.length < 2 || isCode(w)) return w;
    // a letter stuck to a digit ("42CAF") is part of a code
    const before = s[at - 1];
    const after = s[at + w.length];
    if ((before && /\d/.test(before)) || (after && /\d/.test(after))) return w;
    // a word joined by - or / to a code is part of a place or a train ("ASAF-SKZR")
    const near = [
      before && /[-/]/.test(before) ? /([A-Za-z]+)$/.exec(s.slice(0, at - 1)) : null,
      after && /[-/]/.test(after) ? /^([A-Za-z]+)/.exec(s.slice(at + w.length + 1)) : null,
    ];
    if (near.some((m) => m && m[1] === m[1].toUpperCase() && isCode(m[1]))) return w;
    return w.toLowerCase();
  });
  return startCapital(small);
}

/** One line in letter case; a time at its start ("21:04-", "12:10 ") is kept and the words after it start with a capital. */
export function letterCaseLine(line) {
  const m = /^(\d{1,2}[:.]\d{2}(?:\s*[-\u2013]\s*\d{1,2}[:.]\d{2})?\s*[-:]?\s*)([\s\S]*)$/.exec(String(line == null ? '' : line));
  return m ? m[1] + letterCase(m[2]) : letterCase(line);
}

/** Several lines, each in letter case. */
export const letterCaseLines = (text) => String(text == null ? '' : text).split('\n').map(letterCaseLine).join('\n');
