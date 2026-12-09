'use strict';
const assert = require('assert');
global.DaftarSearch = require('../js/search-engine.js');
const gs = require('../js/global-search.js');
// Legacy/corrupt records must not crash global search.
const cases = [
  { id: 'a', title: 'پرونده الف', claims: 'broken', parties: [null, { name: 'علی' }], notes: 42, deadlines: [null] },
  null, 'junk', { title: 'بدون شناسه' }
];
const recs = gs.createRecords(cases);
assert.ok(recs.length >= 2);
assert.ok(gs.search(cases, 'علی').length >= 1);
// Empty query respects limit.
const idx = global.DaftarSearch.createIndex([{ id: 1 }, { id: 2 }, { id: 3 }]);
assert.strictEqual(idx.search('', { limit: 2 }).length, 2);
assert.strictEqual(idx.search('').length, 3);
console.log('Search robustness tests passed.');
