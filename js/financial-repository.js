/* Daftar financial repository: in-memory payment and expense operations. */
(function (root) {
  'use strict';

  function findById(collection, id) {
    if (!Array.isArray(collection)) return null;
    return collection.find(function (item) { return item && item.id === id; }) || null;
  }

  function add(collection, record) {
    if (!Array.isArray(collection) || !record || typeof record !== 'object' || Array.isArray(record)) return null;
    collection.push(record);
    return record;
  }

  function removeById(collection, id) {
    if (!Array.isArray(collection)) return [];
    return collection.filter(function (item) { return !item || item.id !== id; });
  }

  function amountOf(item) {
    var amount = Number(item && item.amount);
    return Number.isFinite(amount) ? amount : 0;
  }

  function summarize(payments, expenses) {
    var paid = (Array.isArray(payments) ? payments : []).reduce(function (sum, item) {
      return sum + amountOf(item);
    }, 0);
    var lawyerExpenses = 0;
    var clientExpenses = 0;

    (Array.isArray(expenses) ? expenses : []).forEach(function (item) {
      if (!item) return;
      if (item.who === 'موکل') clientExpenses += amountOf(item);
      else lawyerExpenses += amountOf(item);
    });

    return {
      paid: paid,
      lawyerExpenses: lawyerExpenses,
      clientExpenses: clientExpenses,
      totalExpenses: lawyerExpenses + clientExpenses
    };
  }

  var api = {
    findById: findById,
    add: add,
    removeById: removeById,
    summarize: summarize
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarFinancialRepository = api;
})(typeof window !== 'undefined' ? window : globalThis);
