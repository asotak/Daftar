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

console.log('Case repository regression tests passed.');
