'use strict';
const assert=require('node:assert/strict');
const {calculateIndexedDebt}=require('../js/legal-calculations');
let r=calculateIndexedDebt(1000,100,120,'','delay');
assert.equal(r.error,undefined);assert.equal(r.total,1200);assert.equal(r.hasPartials,false);
r=calculateIndexedDebt(1000,100,120,'110=200','cheque');
assert.equal(r.error,undefined);assert.ok(Math.abs(r.total-981.8181818181818)<1e-9);assert.equal(r.rows[0][1],900);
r=calculateIndexedDebt(1000,100,120,'۱۱۰=۲۰۰
۱۲۰=۱۰۰','delay');
assert.equal(r.error,undefined);assert.ok(Math.abs(r.total-881.8181818181818)<1e-9);
assert.match(calculateIndexedDebt(0,100,120,'','delay').error,/اصل مبلغ/);
assert.match(calculateIndexedDebt(1000,100,120,'bad','delay').error,/قالب/);
assert.match(calculateIndexedDebt(1000,100,120,'90=10','delay').error,/صعودی/);
assert.match(calculateIndexedDebt(1000,100,120,'110=99999','delay').error,/بیشتر/);
console.log('Legal calculation regression tests passed.');
