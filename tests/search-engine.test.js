/* Run with: node tests/search-engine.test.js */
'use strict';
var assert = require('node:assert/strict');
var Search = require('../js/search-engine.js');
var GlobalSearch = require('../js/global-search.js');
global.DaftarSearch = Search;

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

// Global search creates category-specific, read-only records from legacy case objects.
var cases = [{
  id: 'c1', title: 'پرونده مریم احمدی', caseNo: '۱۴۰۵/۱۲۳', phone: '09120000000',
  opponent: 'شرکت نمونه', claims: [{ title: 'مطالبه وجه قرارداد' }],
  charges: [{ id: 'ch1', title: 'تصرف عدوانی', note: 'شرح اتهام آزمایشی' }],
  parties: [{ id: 'p1', name: 'علی رضایی', role: 'شاهد', note: 'شماره تماس شاهد' }],
  notes: [{ id: 'n1', kind: 'اظهارات موکل', text: 'قرارداد اجاره و خسارت' }],
  docs: [{ id: 'd1', name: 'سند مالکیت', kind: 'سند رسمی', where: 'پوشه بایگانی' }],
  sessions: [{ id: 's1', place: 'شعبه دوم', note: 'استماع شهادت', time: '09:30' }],
  deadlines: [{ id: 'dl1', title: 'تجدیدنظرخواهی', note: 'مهلت قانونی', ref: 'ماده ۳۳۶' }],
  events: [{ id: 'e1', title: 'صدور رأی بدوی' }],
  calculations: [{ id: 'ca1', title: 'محاسبه خسارت', text: 'مبلغ خسارت قراردادی' }],
  payments: [{ id: 'pay1', note: 'پیش پرداخت', amount: 5000000, who: 'موکل' }],
  expenses: [{ id: 'ex1', note: 'هزینه کارشناسی', amount: 1000000 }],
  log: [{ id: 'l1', action: 'تغییر وضعیت', text: 'در جریان' }]
}, {
  id: 'c2', title: 'پرونده رضا کریمی', caseNo: '۱۴۰۴/۹۹',
  parties: [], notes: [], docs: [], sessions: [], deadlines: [], events: [], log: []
}];
var original = JSON.stringify(cases);
var records = GlobalSearch.createRecords(cases);
assert.ok(records.some(function (r) { return r.result.kind === 'طرف پرونده'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'خواسته'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'اتهام'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'مدرک'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'یادداشت'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'جلسه'; }));
assert.ok(records.some(function (r) { return r.result.kind === 'مهلت'; }));
assert.equal(GlobalSearch.search(cases, 'علی رضایی')[0].kind, 'طرف پرونده');
assert.equal(GlobalSearch.search(cases, 'وجه قرارداد')[0].kind, 'خواسته');
assert.equal(GlobalSearch.search(cases, 'تصرف عدوانی')[0].kind, 'اتهام');
assert.equal(GlobalSearch.search(cases, 'مالکیت')[0].sub, 'docs');
assert.equal(GlobalSearch.search(cases, 'استماع شهادت')[0].sub, 'sess');
assert.equal(GlobalSearch.search(cases, 'تجدیدنظرخواهی')[0].sub, 'dl');
assert.equal(GlobalSearch.search(cases, 'اجاره خسارت')[0].kind, 'یادداشت');
assert.equal(GlobalSearch.search(cases, '۱۴۰۵ ۱۲۳')[0].kind, 'پرونده');
assert.equal(GlobalSearch.search(cases, 'عبارت ناموجود').length, 0);
assert.deepEqual(cases, JSON.parse(original), 'search must not mutate saved case data');

// Malformed optional collections must not break indexing or search.
var malformed = [
  null,
  { id: 'bad1', title: 'پرونده ناقص', claims: null, parties: 'not-an-array', docs: { name: 'غیرمعتبر' } },
  { id: 'bad2', title: 'پرونده دارای رکورد ناقص', notes: [null, false, { id: 'n2', text: 'یادداشت سالم' }], sessions: [null], deadlines: 'invalid' }
];
assert.doesNotThrow(function () { GlobalSearch.createRecords(malformed); });
assert.equal(GlobalSearch.search(malformed, 'یادداشت سالم')[0].kind, 'یادداشت');
assert.equal(GlobalSearch.search(malformed, 'پرونده ناقص')[0].kind, 'پرونده');


console.log('Daftar Search Engine: all tests passed');
