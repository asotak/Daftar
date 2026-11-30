'use strict';
const assert = require('node:assert/strict');
const DocumentRepository = require('../js/document-repository');

const original = { id: 'd1', name: 'دادخواست', kind: 'اصلی', status: 'موجود', where: 'پوشه موکل' };
const documents = [original];
const added = { id: 'd2', name: 'وکالت‌نامه', kind: 'رونوشت', status: 'ناقص', where: 'بایگانی' };

assert.equal(DocumentRepository.add(documents, added), added);
assert.equal(documents.length, 2);
assert.equal(DocumentRepository.add(null, added), null);
assert.equal(DocumentRepository.add(documents, []), null);
assert.equal(DocumentRepository.findById(documents, 'd1'), original);
assert.equal(DocumentRepository.findById(documents, 'missing'), null);
assert.equal(DocumentRepository.updateStatus(documents, 'd2', 'تکمیل شد'), added);
assert.equal(added.status, 'تکمیل شد');
assert.equal(DocumentRepository.updateStatus(documents, 'missing', 'x'), null);

const remaining = DocumentRepository.removeById(documents, 'd1');
assert.deepEqual(remaining, [added]);
assert.equal(documents.length, 2, 'removeById must not mutate source array');
assert.equal(DocumentRepository.removeById(documents, 'missing').length, 2);
assert.deepEqual(DocumentRepository.removeById(null, 'd1'), []);

console.log('Document repository regression tests passed.');
