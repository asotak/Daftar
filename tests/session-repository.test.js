'use strict';
const assert = require('node:assert/strict');
const SessionRepository = require('../js/session-repository');

const first = { id: 's1', date: 20400, note: 'دفاعیات', result: 'تجدید جلسه', done: false };
const sessions = [first];
const added = { id: 's2', date: 20401, time: '09:30', place: 'شعبه اول', note: 'رسیدگی', done: false };
assert.equal(SessionRepository.add(sessions, added), added);
assert.equal(SessionRepository.findById(sessions, 's1'), first);
assert.equal(SessionRepository.findById(sessions, 'missing'), null);
assert.equal(SessionRepository.add(null, added), null);
assert.equal(SessionRepository.add(sessions, []), null);

assert.equal(SessionRepository.toggleDone(sessions, 's1'), first);
assert.equal(first.done, true);
assert.equal(SessionRepository.toggleDone(sessions, 'missing'), null);
assert.equal(SessionRepository.updateResult(sessions, 's2', 'ارجاع به کارشناسی'), added);
assert.equal(added.result, 'ارجاع به کارشناسی');
assert.equal(SessionRepository.updateResult(sessions, 'missing', 'x'), null);

assert.deepEqual(SessionRepository.toDeadlineSeed(first), { date: 20400, note: 'دفاعیات - تجدید جلسه' });
assert.deepEqual(SessionRepository.toTimelineEvent(first, 'ev1', 'نتیجه جلسه: تجدید جلسه'), {
  id: 'ev1', date: 20400, title: 'نتیجه جلسه: تجدید جلسه'
});
assert.deepEqual(SessionRepository.toDeadlineSeed(null), null);
assert.deepEqual(SessionRepository.toTimelineEvent(null, 'ev', 'عنوان'), null);

const remaining = SessionRepository.removeById(sessions, 's1');
assert.deepEqual(remaining, [added]);
assert.equal(sessions.length, 2, 'removeById must not mutate source array');
assert.equal(SessionRepository.removeById(sessions, 'missing').length, 2);
assert.deepEqual(SessionRepository.removeById(null, 's1'), []);

console.log('Session repository regression tests passed.');
