'use strict';
const assert = require('assert');
const { buildIcs, jdnToGregorian } = require('../js/ics-export.js');
// App day-number 2460000 = 2023-02-24 per js/date-utils.js d2g (same conversion).
assert.deepStrictEqual(jdnToGregorian(2460000), { gy: 2023, gm: 2, gd: 24 });
const ics = buildIcs([
  { uid: 'd1', title: 'مهلت تجدیدنظر, پرونده الف', endJdn: 2460000, description: 'ماده ۳۳۶' },
  { uid: 'bad', title: 'بدون تاریخ', endJdn: 'x' }
], new Date('2026-01-01T00:00:00Z'));
assert.ok(ics.includes('DTSTART;VALUE=DATE:20230224'));
assert.ok(ics.includes('DTEND;VALUE=DATE:20230225'));
assert.ok(ics.includes('TRIGGER:-P1D'));
assert.ok(ics.includes('مهلت تجدیدنظر\\, پرونده الف'));
assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
console.log('ICS export tests passed.');
