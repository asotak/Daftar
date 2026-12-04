/* Daftar Search Engine - independent, dependency-free, Persian-aware search */
(function (root) {
  'use strict';

  var DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[ۀة]/g, 'ه')
      .replace(/[أإٱآ]/g, 'ا')
      .replace(/[۰-۹]/g, function (d) { return String(DIGITS.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String(ARABIC_DIGITS.indexOf(d)); })
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[ـ\u200c\u200d]/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenize(value) {
    var text = normalize(value);
    return text ? text.split(' ') : [];
  }

  function matches(text, query) {
    var haystack = normalize(text);
    var terms = tokenize(query);
    if (!terms.length) return true;
    return terms.every(function (term) { return haystack.indexOf(term) !== -1; });
  }

  function createIndex(records, options) {
    options = options || {};
    var fields = options.fields || null;
    var defaultWeight = options.defaultWeight || 1;
    var docs = (records || []).map(function (record, position) {
      var source = record.fields || record;
      var searchable = [];
      var weighted = [];
      Object.keys(source).forEach(function (key) {
        if (fields && !fields[key]) return;
        var value = source[key];
        if (value == null || typeof value === 'object') return;
        var text = normalize(value);
        if (!text) return;
        searchable.push(text);
        weighted.push({ text: text, weight: fields && fields[key] || defaultWeight });
      });
      return { id: record.id == null ? position : record.id, position: position, text: searchable.join(' '), fields: weighted, record: record };
    });
    return {
      size: docs.length,
      search: function (query, searchOptions) {
        searchOptions = searchOptions || {};
        var terms = tokenize(query);
        if (!terms.length) {
          var emptyResults = docs.map(function (doc) {
            return { id: doc.id, record: doc.record, score: 0 };
          });
          var emptyLimit = searchOptions.limit;
          if (Number.isFinite(emptyLimit) && emptyLimit >= 0) {
            emptyResults = emptyResults.slice(0, emptyLimit);
          }
          return emptyResults;
        }
        var results = [];
        docs.forEach(function (doc) {
          var score = 0;
          var allFound = terms.every(function (term) {
            var best = 0;
            doc.fields.forEach(function (field) {
              if (field.text.indexOf(term) !== -1 && field.weight > best) best = field.weight;
            });
            score += best;
            return best > 0;
          });
          if (allFound) results.push({ id: doc.id, record: doc.record, score: score, position: doc.position });
        });
        results.sort(function (a, b) { return b.score - a.score || a.position - b.position; });
        var limit = searchOptions.limit;
        if (Number.isFinite(limit) && limit >= 0) results = results.slice(0, limit);
        return results.map(function (item) { delete item.position; return item; });
      }
    };
  }

  var api = { normalize: normalize, tokenize: tokenize, matches: matches, createIndex: createIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
