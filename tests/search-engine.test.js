/* Run with: node tests/search-engine.test.js */
'use strict';
var assert = require('node:assert/strict');
var Search = require('../js/search-engine.js');

assert.equal(Search.normalize('كريم يَحْيى ۱۲۳'), 'کریم یحیی 123');
assert.equal(Search.matches('پرونده کیفری شماره ۱۲۳', 'کیفری 123'), true);
assert.equal(Search.matches('پرونده حقوقی', 'کیفری'), false);

var index = Search.createIndex([
  { id: 'a', fields: { title: 'پرونده حقوقی', client: 'علی رضایی' } },
  { id: 'b', fields: { title: 'پرونده کیفری', client: 'علی احمدی' } }
], { fields: { title: 5, client: 2 } });

assert.deepEqual(index.search('علی کیفری').map(function (x) { return x.id; }), ['b']);
assert.equal(index.search('حقوقی', { limit: 1 })[0].id, 'a');
console.log('Daftar Search Engine: all tests passed');
