'use strict';
const assert = require('node:assert/strict');
const CaseRepository = require('../js/case-repository');

const first = { id: 'a', title: 'پرونده اول' };
const second = { id: 'b', title: 'پرونده دوم' };
const cases = [first, second];

assert.equal(CaseRepository.findById(cases, 'a'), first);
assert.equal(CaseRepository.findById(cases, 'b'), second);
assert.equal(CaseRepository.findById(cases, 'missing'), null);
assert.equal(CaseRepository.findById([], 'a'), null);
assert.equal(CaseRepository.findById(null, 'a'), null);
assert.equal(CaseRepository.findById(cases, ''), null);
assert.equal(CaseRepository.findById([{ id: 'x' }, null], 'x').id, 'x');

const created = { id: 'c', title: 'پرونده تازه' };
assert.equal(CaseRepository.create(cases, created), created);
assert.equal(cases[0], created);
assert.equal(CaseRepository.create(null, created), null);
assert.equal(CaseRepository.create(cases, null), null);

const updated = CaseRepository.updateById(cases, 'c', record => { record.title = 'عنوان اصلاح‌شده'; });
assert.equal(updated, created);
assert.equal(cases[0].title, 'عنوان اصلاح‌شده');
assert.equal(CaseRepository.updateById(cases, 'missing', () => {}), null);
assert.equal(CaseRepository.updateById(cases, 'c', null), null);

const remaining = CaseRepository.removeById(cases, 'c');
assert.deepEqual(remaining, [first, second]);
assert.equal(cases.length, 3, 'removeById returns a new array and leaves the original collection unchanged');
assert.deepEqual(CaseRepository.removeById(cases, 'missing'), cases);
assert.deepEqual(CaseRepository.removeById(null, 'c'), []);

console.log('Case repository CRUD regression tests passed.');
