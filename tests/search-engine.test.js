/* Run with: node tests/search-engine.test.js */
'use strict';
var assert = require('node:assert/strict');
var Search = require('../js/search-engine.js');

// Persian and Arabic spelling/digit normalization.
assert.equal(Search.normalize('كريم يَحْيى ۱۲۳'), 'کریم یحیی 123');
assert.equal(Search.normalize('علي ١٢٣'), 'علی 123');
assert.equal(Search.matches('پرونده کیفری شماره ۱۲۳', 'کیفری 123'), true);
assert.equal(Search.matches('پرونده حقوقی', 'کیفری'), false);
assert.equal(Search.matches('جلسه\u200cدادگاه', 'جلسه دادگاه'), true);
assert.equal(Search.matches('هر متن دلخواه', ''), true);
assert.deepEqual(Search.tokenize('  '), []);

var index = Search.createIndex([
  { id: 'a', fields: { title: 'پرونده حقوقی', client: 'علی رضایی' } },
  { id: 'b', fields: { title: 'پرونده کیفری', client: 'علی احمدی' } }
], { fields: { title: 5, client: 2 } });

assert.deepEqual(index.search('علی کیفری').map(function (x) { return x.id; }), ['b']);
assert.equal(index.search('حقوقی', { limit: 1 })[0].id, 'a');
assert.equal(index.search('حقوقی', { limit: 0 }).length, 0);

// The index accepts any scalar fields, including flattened case sub-records.
var caseIndex = Search.createIndex([
  { id: 'case-1', fields: {
    caseNo: '۱۴۰۵/۱۲۳',
    client: 'مریم احمدی',
    note: 'اظهارات موکل درباره قرارداد',
    document: 'تصویر سند مالکیت',
    session: 'جلسه شعبه دوم',
    deadline: 'مهلت تجدیدنظر'
  } },
  { id: 'case-2', fields: { caseNo: '۱۴۰۴/۹۹', client: 'رضا کریمی' } }
], {
  fields: { caseNo: 6, client: 5, note: 2, document: 2, session: 2, deadline: 2 }
});
['مریم احمدی', 'قرارداد', 'مالکیت', 'شعبه دوم', 'تجدیدنظر', '1405 123'].forEach(function (query) {
  assert.equal(caseIndex.search(query).some(function (x) { return x.id === 'case-1'; }), true, query);
});
assert.equal(caseIndex.search('مالکیت شعبه دوم').length, 1);
assert.equal(caseIndex.search('مالکیت شعبه دوم')[0].id, 'case-1');
assert.equal(caseIndex.search('ناموجود').length, 0);

console.log('Daftar Search Engine: all tests passed');
