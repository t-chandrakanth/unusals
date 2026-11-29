import test from 'node:test';
import assert from 'node:assert/strict';
import { capitaliseUnusual, textsOf } from '../js/capitalise.js';

test('a saved report written in capitals is put in letter case; the codes and numbers stay', () => {
  const u = {
    id: 'a', day: '2026-10-12', title: 'BRAKE BINDING', location: 'tngm-yp/gnn', trainNo: 'KPCC', locoNo: '60529/SBI/01/07',
    reason: '21:04 VKB DEP FROM LOOP LINE\nTRAIN STOPPED BY TMR', plan: '12:10 RELIEF LOCO ORDERED', rep: 'ksnk arr 15:30', photos: '["data:image/jpeg;base64,AAAA"]',
  };
  const c = capitaliseUnusual(u);
  assert.equal(c.title, 'Brake binding');
  assert.equal(c.reason, '21:04 VKB DEP from loop line\nTrain stopped by TMR');
  assert.equal(c.plan, '12:10 Relief loco ordered');
  assert.equal(c.location, 'Tngm-yp/gnn');
  assert.equal(c.trainNo, 'KPCC');
  assert.equal(c.locoNo, '60529/SBI/01/07');
  assert.equal(c.rep, 'Ksnk arr 15:30');
  assert.equal(c.photos, u.photos);
  assert.equal(c.day, '2026-10-12');
});

test('a report that is already in letter case gives nothing to save, so it is saved once and then left alone', () => {
  assert.equal(capitaliseUnusual({ id: 'a', title: 'Brake binding', reason: 'KPCC stalled at GDQ' }), null);
  const once = capitaliseUnusual({ id: 'b', title: 'HOT AXLE FOUND' });
  assert.equal(once.title, 'Hot axle found');
  assert.equal(capitaliseUnusual(once), null);
});

test('the stalling report kept inside a record: its words in letter case, its codes and pictures as they were', () => {
  const stalling = JSON.stringify({
    trainNo: 'msir', cause: 'LOCO UNABLE TO HAUL THE LOAD', weather: 'CLEAR', events: [{ t: '14:26', text: 'LE DEP FROM VKB' }, { t: '', text: 'RELIEF LOCO ASKED' }],
    plan: [{ t: '12:30', text: 'BACKED FROM SPOT AND CLEARED R&D LINE' }], station: 'GDQ', loadImg: 'data:image/png;base64,abc. def', repercussions: ['SKP@RMY-180"'],
  });
  const c = capitaliseUnusual({ id: 'c', type: 'stalling', stalling });
  const s = JSON.parse(c.stalling);
  assert.equal(s.cause, 'Loco unable to haul the load');
  assert.equal(s.weather, 'Clear');
  assert.equal(s.events[0].text, 'LE DEP from VKB');
  assert.equal(s.events[1].text, 'Relief loco asked');
  assert.equal(s.plan[0].text, 'Backed from spot and cleared R&D line');
  assert.equal(s.trainNo, 'Msir');
  assert.equal(s.station, 'GDQ');
  assert.equal(s.loadImg, 'data:image/png;base64,abc. def');
  assert.deepEqual(s.repercussions, ['SKP@RMY-180"']);
  assert.equal(capitaliseUnusual({ id: 'd', stalling: 'not json' }), null);
});

test('the text kept before the change has the words but not the pictures', () => {
  const t = textsOf({ id: 'a', title: 'HOT AXLE', stalling: JSON.stringify({ cause: 'X', loadImg: 'data:image/png;base64,AAAA' }), day: '2026-01-01' });
  assert.equal(t.title, 'HOT AXLE');
  assert.equal(JSON.parse(t.stalling).loadImg, '');
  assert.equal(t.day, undefined);
});
