/* Daftar conflict check: read-only name/national-id matching across cases.
   Pure projection of existing data; never mutates cases and contains no legal rules. */
(function (root) {
  'use strict';
  function normalize(value) {
    if (root.DaftarSearch && root.DaftarSearch.normalize) return root.DaftarSearch.normalize(value);
    return String(value == null ? '' : value).toLowerCase()
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه')
      .replace(/[^0-9a-z\u0600-\u06FF]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function digits(value) {
    var fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, function (d) { return String(fa.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String(ar.indexOf(d)); })
      .replace(/\D/g, '');
  }
  function arr(v) { return Array.isArray(v) ? v : []; }
  /* Returns matches for a person in OTHER cases: [{caseId, caseTitle, role, matchedBy}] */
  function check(cases, person, excludeCaseId) {
    var name = normalize(person && person.name);
    var nid = digits(person && person.nid);
    if (!name && nid.length < 8) return [];
    var out = [];
    arr(cases).forEach(function (c) {
      if (!c || !c.id || c.id === excludeCaseId) return;
      var title = c.title || 'پرونده بدون نام';
      if (name && normalize(c.title) === name) out.push({ caseId: c.id, caseTitle: title, role: 'موکل', matchedBy: 'name' });
      if (name && c.opponent && normalize(c.opponent) === name) out.push({ caseId: c.id, caseTitle: title, role: 'طرف مقابل', matchedBy: 'name' });
      arr(c.parties).forEach(function (p) {
        if (!p) return;
        var byName = name && normalize(p.name) === name;
        var byNid = nid.length >= 8 && digits(p.nid) === nid;
        if (byName || byNid) out.push({ caseId: c.id, caseTitle: title, role: p.role || 'طرف پرونده', matchedBy: byNid ? 'nid' : 'name' });
      });
    });
    return out;
  }
  var api = { check: check, normalize: normalize, digits: digits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarConflictCheck = api;
})(typeof window !== 'undefined' ? window : globalThis);
