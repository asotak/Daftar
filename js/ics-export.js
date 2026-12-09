/* Daftar ICS export: builds an iCalendar file from already-computed deadline/session
   dates. It only formats stored dates; it never computes or shifts any deadline. */
(function (root) {
  'use strict';
  /* Julian day number -> Gregorian (calendar conversion only, no deadline rule). */
  function jdnToGregorian(jdn) {
    var j = 4 * jdn + 139361631;
    j = j + Math.floor((Math.floor((4 * jdn + 183187720) / 146097) * 3) / 4) * 4 - 3908;
    var i = Math.floor((j % 1461) / 4) * 5 + 308;
    var gd = Math.floor((i % 153) / 5) + 1;
    var gm = Math.floor(i / 153) % 12 + 1;
    var gy = Math.floor(j / 1461) - 100100 + Math.floor((8 - gm) / 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateStamp(jdn) {
    var g = jdnToGregorian(jdn);
    return ('000' + g.gy).slice(-4) + pad(g.gm) + pad(g.gd);
  }
  function escText(v) {
    return String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  /* Explicit validation: only a positive integer Julian day number is a date.
     null/''/booleans/strings must never coerce to 0 and pass as a valid date. */
  function isValidJdn(v) {
    if (typeof v !== 'number' || !Number.isFinite(v) || Math.floor(v) !== v || v <= 0) return false;
    var g = jdnToGregorian(v);
    return g.gy >= 1 && g.gy <= 9999 && g.gm >= 1 && g.gm <= 12 && g.gd >= 1 && g.gd <= 31;
  }
  function utf8Bytes(codePoint) {
    return codePoint <= 0x7f ? 1 : codePoint <= 0x7ff ? 2 : codePoint <= 0xffff ? 3 : 4;
  }
  /* RFC 5545 folding: physical lines max 75 octets (UTF-8 bytes), continuation
     lines start with one space (counted in the 75). Never split a character. */
  function fold(line) {
    var out = [];
    var cur = '';
    var curBytes = 0;
    var limit = 75;
    for (var i = 0; i < line.length;) {
      var cp = line.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      var b = utf8Bytes(cp);
      if (curBytes + b > limit) {
        out.push(cur);
        cur = ' ';
        curBytes = 1;
        limit = 75;
      }
      cur += ch;
      curBytes += b;
      i += ch.length;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  /* events: [{uid, title, endJdn, description}] -> ICS string with a 1-day-before alarm. */
  function buildIcs(events, now) {
    var stamp = (now instanceof Date ? now : new Date()).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daftar//Deadlines//FA', 'CALSCALE:GREGORIAN'];
    (Array.isArray(events) ? events : []).forEach(function (e) {
      if (!e || !isValidJdn(e.endJdn)) return;
      var end = e.endJdn;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + escText(e.uid || ('daftar-' + end)));
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART;VALUE=DATE:' + dateStamp(end));
      lines.push('DTEND;VALUE=DATE:' + dateStamp(end + 1));
      lines.push(fold('SUMMARY:' + escText(e.title || 'مهلت')));
      if (e.description) lines.push(fold('DESCRIPTION:' + escText(e.description)));
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D',
        fold('DESCRIPTION:' + escText(e.title || 'مهلت')), 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  var api = { buildIcs: buildIcs, jdnToGregorian: jdnToGregorian, isValidJdn: isValidJdn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarIcsExport = api;
})(typeof window !== 'undefined' ? window : globalThis);
