/* Daftar global search records - read-only projection of existing case data. */
(function (root) {
  'use strict';
  function text(values) {
    return (values || []).filter(function (value) {
      return value !== null && value !== undefined && value !== '';
    }).map(String).join(' ');
  }
  function entries(value) {
    return Array.isArray(value) ? value.filter(function (item) { return item && typeof item === 'object' && !Array.isArray(item); }) : [];
  }
  function createRecords(cases) {
    var records = [];
    function add(caseItem, kind, id, title, content, sub, extra) {
      var record = {
        id: String(caseItem.id) + ':' + kind + ':' + String(id || 'main'),
        caseId: caseItem.id,
        kind: kind,
        title: title || kind,
        caseTitle: caseItem.title || 'پرونده بدون نام',
        caseNo: caseItem.caseNo || '',
        content: content || '',
        sub: sub || 'info'
      };
      if (extra) record.extra = extra;
      records.push({
        id: record.id,
        fields: {
          title: record.title,
          caseTitle: record.caseTitle,
          caseNo: record.caseNo,
          content: record.content,
          category: record.kind
        },
        result: record
      });
    }
    entries(cases).forEach(function (c) {
      if (!c || !c.id) return;
      add(c, 'پرونده', 'main', c.title || 'پرونده بدون نام',
        text([c.phone, c.opponent, c.caseNo, c.archiveNo, c.court, c.vakalat,
          c.status, c.state, c.branch, c.body, c.crime, c.charge,
          entries(c.claims).map(function (x) { return text([x.title, x.kind, x.subject, x.value]); }).join(' '),
          entries(c.charges).map(function (x) { return text([x.title, x.note]); }).join(' '),
          c.intake && text([c.intake.facts, c.intake.wants, c.intake.sensitive, c.intake.opp])]),
        'info');
      entries(c.claims).forEach(function (x) {
        add(c, 'خواسته', x.id, x.title || 'خواسته بدون عنوان',
          text([x.kind, x.subject, x.value, x.prop && text([x.prop.plaque, x.prop.area, x.prop.addr, x.prop.doc])]), 'info');
      });
      entries(c.charges).forEach(function (x) {
        add(c, 'اتهام', x.id, x.title || 'اتهام بدون عنوان', text([x.note]), 'info');
      });
      entries(c.parties).forEach(function (x) {
        add(c, 'طرف پرونده', x.id, x.name || 'شخص بدون نام',
          text([x.role, x.phone, x.nid, x.note, x.ours ? 'موکل ما' : '']), 'parties');
      });
      entries(c.notes).forEach(function (x) {
        add(c, 'یادداشت', x.id, x.kind || 'یادداشت',
          text([x.text, x.date]), 'notes');
      });
      entries(c.docs).forEach(function (x) {
        add(c, 'مدرک', x.id, x.name || 'مدرک بدون عنوان',
          text([x.kind, x.status, x.where]), 'docs');
      });
      entries(c.sessions).forEach(function (x) {
        add(c, 'جلسه', x.id, x.place || 'جلسه',
          text([x.time, x.note, x.result, x.date, x.done ? 'برگزار شده' : '']), 'sess');
      });
      entries(c.deadlines).forEach(function (x) {
        add(c, 'مهلت', x.id, x.title || 'مهلت بدون عنوان',
          text([x.note, x.ref, x.ruleId, x.start, x.end, x.done ? 'انجام شده' : 'باز']), 'dl');
      });
      entries(c.events).forEach(function (x) {
        add(c, 'تایم‌لاین', x.id, x.title || 'رویداد',
          text([x.date]), 'tl');
      });
      entries(c.calculations).forEach(function (x) {
        add(c, 'محاسبه', x.id, x.title || 'نتیجه محاسبه',
          text([x.text, x.tool, x.date]), 'calculations');
      });
      ['payments', 'expenses'].forEach(function (key) {
        entries(c[key]).forEach(function (x) {
          add(c, key === 'payments' ? 'دریافتی' : 'هزینه', x.id,
            x.note || (key === 'payments' ? 'دریافتی' : 'هزینه'),
            text([x.who, x.amount, x.date]), 'money');
        });
      });
      entries(c.log).forEach(function (x) {
        add(c, 'سوابق تغییر', x.id, x.title || x.action || 'سابقه',
          text([x.text, x.action, x.date]), 'tl');
      });
    });
    return records;
  }
  function search(cases, query, limit) {
    if (!root.DaftarSearch) return [];
    var records = createRecords(cases);
    if (!root.DaftarSearch.tokenize(query).length) return [];
    var index = root.DaftarSearch.createIndex(records, {
      fields: { title: 8, caseTitle: 5, caseNo: 6, content: 2, category: 1 }
    });
    return index.search(query, { limit: Number.isFinite(limit) ? limit : 100 })
      .map(function (item) { return item.record.result; });
  }
  var api = { createRecords: createRecords, search: search };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarGlobalSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
