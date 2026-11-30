'use strict';
const assert = require('node:assert/strict');
const R = require('../js/case-item-repository');

const claims = [{id:'c1',title:'مطالبه وجه'}];
const item = {id:'c2',title:'الزام به تنظیم سند'};
assert.equal(R.add(claims,item),item);
assert.equal(R.findById(claims,'c1'),claims[0]);
assert.equal(R.findById(claims,'missing'),null);
assert.deepEqual(R.removeById(claims,'c1'),[item]);
assert.equal(claims.length,2,'remove must not mutate the source array');
assert.equal(R.add(null,item),null);
assert.equal(R.add(claims,[]),null);
assert.equal(R.findById(null,'x'),null);
assert.deepEqual(R.removeById(null,'x'),[]);
const log=[];
R.add(log,{id:'l1',date:123,text:'تغییر'});
assert.equal(log[0].text,'تغییر');
console.log('Case item repository regression tests passed.');
