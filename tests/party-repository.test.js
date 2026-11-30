'use strict';
const assert = require('node:assert/strict');
const PartyRepository = require('../js/party-repository');

const existing = { id: 'p1', name: 'شخص اول', role: 'خواهان' };
const parties = [existing];
const added = { id: 'p2', name: 'شخص دوم', role: 'شاهد', nid: '۰۰۱۲۳۴۵۶۷۸' };

assert.equal(PartyRepository.add(parties, added), added);
assert.equal(parties.length, 2);
assert.equal(parties[1], added);
assert.equal(PartyRepository.add(null, added), null);
assert.equal(PartyRepository.add(parties, null), null);
assert.equal(PartyRepository.add(parties, []), null);

const remaining = PartyRepository.removeById(parties, 'p2');
assert.deepEqual(remaining, [existing]);
assert.equal(parties.length, 2, 'removeById must not mutate the source array');
assert.equal(PartyRepository.removeById(parties, 'missing').length, 2);
assert.deepEqual(PartyRepository.removeById(null, 'p1'), []);
assert.deepEqual(PartyRepository.removeById([{ id: 'p1' }, null], 'p1'), [null]);

console.log('Party repository regression tests passed.');
