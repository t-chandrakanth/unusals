import test from 'node:test';
import assert from 'node:assert/strict';
import { letterCase, learnCodes } from '../js/lettercase.js';

test('ordinary words in capitals come out in small letters, codes stay in capitals, a sentence starts with a capital', () => {
  assert.equal(letterCase('VKB DEP FROM LOOP LINE OPPSITE TMR NOTICED UNUSAL SOUND FROM THE WAGON INFORMED TO KPCC TMRT'),
    'VKB DEP from loop line oppsite TMR noticed unusal sound from the wagon informed to KPCC TMRT');
  assert.equal(letterCase('AFTER PASSING STARTER IN SECTION KM NO-111/01 TRAIN STOPPED BY TMR AND CHECKED THE WAGON'),
    'After passing starter in section KM no-111/01 train stopped by TMR and checked the wagon');
  assert.equal(letterCase('KPCC METAL ON TYRE'), 'KPCC metal on tyre');
  assert.equal(letterCase('LOCO FAILED. RELIEF LOCO ASKED'), 'Loco failed. Relief loco asked');
  assert.equal(letterCase('LINE ONE\nLINE TWO'), 'Line one\nLine two');
});

test('what is already in small letters or mixed is left alone, and so are numbers and codes stuck to numbers', () => {
  assert.equal(letterCase('Train stopped at KM 108/30'), 'Train stopped at KM 108/30');
  assert.equal(letterCase('loco 33111'), 'loco 33111');
  assert.equal(letterCase('42CAF JBP TRAIN 27609(D)+28411'), '42CAF JBP train 27609(D)+28411');
  assert.equal(letterCase(''), '');
  assert.equal(letterCase(null), '');
});

test('a code the app has seen in a train or location box stays in capitals', () => {
  assert.equal(letterCase('TRAIN REACHED UMRI'), 'Train reached umri');
  learnCodes(['UMRI', 'KZJ-PQL']);
  assert.equal(letterCase('TRAIN REACHED UMRI'), 'Train reached UMRI');
  learnCodes([]);
});
