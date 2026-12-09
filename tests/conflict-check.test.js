'use strict';
const assert = require('assert');
global.DaftarSearch = require('../js/search-engine.js');
const { check } = require('../js/conflict-check.js');
const cases = [
  { id: 'a', title: 'علی کریمی', opponent: 'رضا محمدی', parties: [{ name: 'سارا احمدی', role: 'شاهد', nid: '0012345678' }] },
  { id: 'b', title: 'مریم حسینی', parties: 'broken-legacy' },
  null, { parties: [] }
];
assert.strictEqual(check(cases, { name: 'علي كريمي' }, 'b')[0].role, 'موکل');
assert.strictEqual(check(cases, { name: 'رضا محمدی' }, 'b')[0].role, 'طرف مقابل');
assert.strictEqual(check(cases, { name: 'نام دیگر', nid: '۰۰۱۲۳۴۵۶۷۸' }, 'b')[0].matchedBy, 'nid');
assert.deepStrictEqual(check(cases, { name: 'علی کریمی' }, 'a'), []);
assert.deepStrictEqual(check(cases, { name: '' }, 'b'), []);
assert.deepStrictEqual(check(null, { name: 'x' }), []);
console.log('Conflict check tests passed.');
