/* Run with: node tests/date-utils.test.js */
'use strict';
var assert = require('node:assert/strict');
var SDate = require('../js/date-utils.js');

// Jalali/Gregorian conversion round-trips across representative dates.
[
  [1400, 1, 1],
  [1402, 12, 29],
  [1403, 1, 1],
  [1405, 8, 9],
  [1399, 12, 30]
].forEach(function (parts) {
  var day = SDate.j2d(parts[0], parts[1], parts[2]);
  assert.deepEqual(SDate.d2j(day), { jy: parts[0], jm: parts[1], jd: parts[2] });
  var gregorian = SDate.d2g(day);
  assert.deepEqual(SDate.g2d(gregorian.gy, gregorian.gm, gregorian.gd), day);
});

// Persian/Arabic digits, formatting, validation and month arithmetic.
assert.equal(SDate.parse('۱۴۰۵/۰۸/۰۹'), SDate.j2d(1405, 8, 9));
assert.equal(SDate.parse('1405-08-09'), SDate.j2d(1405, 8, 9));
assert.equal(SDate.parse('1405/13/01'), null);
assert.equal(SDate.parse('1405/12/31'), null);
assert.equal(SDate.fmt(SDate.j2d(1405, 8, 9)), '1405/08/09');
assert.equal(SDate.d2j(SDate.addMonths(SDate.j2d(1405, 6, 31), 1)).jd, 30);
assert.equal(SDate.monthLen(1405, 1), 31);

console.log('Daftar Persian Date Utilities: all tests passed');
