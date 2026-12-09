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
    return g.gy + pad(g.gm) + pad(g.gd);
  }
  function escText(v) {
    return String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function fold(line) {
    var out = [];
    while (line.length > 73) { out.push(line.slice(0, 73)); line = ' ' + line.slice(73); }
    out.push(line);
    return out.join('\r\n');
  }
  /* events: [{uid, title, endJdn, description}] -> ICS string with a 1-day-before alarm. */
  function buildIcs(events, now) {
    var stamp = (now instanceof Date ? now : new Date()).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daftar//Deadlines//FA', 'CALSCALE:GREGORIAN'];
    (Array.isArray(events) ? events : []).forEach(function (e) {
      if (!e || !Number.isFinite(Number(e.endJdn))) return;
      var end = Number(e.endJdn);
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
  var api = { buildIcs: buildIcs, jdnToGregorian: jdnToGregorian };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarIcsExport = api;
})(typeof window !== 'undefined' ? window : globalThis);
