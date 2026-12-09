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
// Invalid dates are rejected explicitly; null/'' must not coerce to 0.
const invalid = [null, undefined, '', '2460000', 'x', 0, -5, NaN, Infinity, -Infinity, 2460000.5, true, false, {}, []];
const badIcs = buildIcs(invalid.map((v, i) => ({ uid: 'bad' + i, title: 'نامعتبر', endJdn: v })),
  new Date('2026-01-01T00:00:00Z'));
assert.strictEqual((badIcs.match(/BEGIN:VEVENT/g) || []).length, 0, 'invalid dates must produce no events');
// Folding is by UTF-8 octets (max 75/line), never splitting multibyte characters.
const longTitle = 'مهلت تجدیدنظرخواهی پرونده '.repeat(12).trim();
const folded = buildIcs([{ uid: 'long', title: longTitle, endJdn: 2460000, description: longTitle }],
  new Date('2026-01-01T00:00:00Z'));
for (const physical of folded.split('\r\n')) {
  assert.ok(Buffer.byteLength(physical, 'utf8') <= 75, 'line exceeds 75 octets: ' + Buffer.byteLength(physical, 'utf8'));
}
assert.ok(!folded.includes('�'), 'folding must not split a character');
const unfolded = folded.replace(/\r\n /g, '');
assert.ok(unfolded.includes('SUMMARY:' + longTitle), 'unfolding must restore the original text');
console.log('ICS export tests passed.');
