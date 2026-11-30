'use strict';
const assert = require('node:assert/strict');
const F = require('../js/financial-repository');

const payments = [{ id: 'p1', amount: 1200 }];
const expenses = [
  { id: 'e1', amount: 200, who: 'موکل' },
  { id: 'e2', amount: 100, who: 'وکیل' }
];
const payment = { id: 'p2', amount: 300 };

assert.equal(F.findById(payments, 'p1'), payments[0]);
assert.equal(F.add(payments, payment), payment);
assert.equal(F.add(null, payment), null);
assert.equal(F.add(payments, []), null);
assert.deepEqual(F.summarize(payments, expenses), {
  paid: 1500, lawyerExpenses: 100, clientExpenses: 200, totalExpenses: 300
});

const signed = F.summarize(
  [{ amount: 1000 }, { amount: -250 }, { amount: 0 }, { amount: 'invalid' }],
  [{ amount: 500, who: 'وکیل' }, { amount: -75, who: 'وکیل' }, { amount: 300, who: 'موکل' }, { amount: -25, who: 'موکل' }]
);
assert.deepEqual(signed, {
  paid: 750, lawyerExpenses: 425, clientExpenses: 275, totalExpenses: 700
});

const removed = F.removeById(payments, 'p1');
assert.deepEqual(removed, [payment]);
assert.equal(payments.length, 2);
assert.deepEqual(F.removeById(null, 'x'), []);
console.log('Financial repository regression tests passed.');
