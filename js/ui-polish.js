/* UI-only polish layer. No legal/calculator/deadline/backup logic. */
(function () {
  'use strict';
  var ZWNJ = {
    'پروندهها': 'پرونده‌ها', 'مهلتها': 'مهلت‌ها', 'یادآوریها': 'یادآوری‌ها',
    'پشتیبانگیری': 'پشتیبان‌گیری', 'سهشنبه': 'سه‌شنبه', 'ثبتشده': 'ثبت‌شده',
    'اضافهکاری': 'اضافه‌کاری', 'جستجو': 'جست‌وجو', 'ماشینحساب': 'ماشین‌حساب'
  };
  function faDigits(s) {
    return String(s).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; });
  }
  function fixText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var t = node.nodeValue, orig = t;
      Object.keys(ZWNJ).forEach(function (k) { t = t.split(k).join(ZWNJ[k]); });
      t = t.replace(/\b[a-z]+_[a-z_]+\b/g, '').replace(/\s+-\s*-\s+/g, ' - ');
      if (t !== orig) node.nodeValue = t;
    });
  }
  function collapseForms(app) {
    app.querySelectorAll('.workspace-add').forEach(function (sec) {
      if (sec.dataset.uiCollapsed) return;
      sec.dataset.uiCollapsed = '1';
      var details = document.createElement('details');
      details.className = 'card ui-collapse';
      var summary = document.createElement('summary');
      summary.textContent = '+ افزودن مورد جدید';
      details.appendChild(summary);
      sec.parentNode.insertBefore(details, sec);
      details.appendChild(sec);
      sec.classList.remove('card');
      /* list/history first: move collapsed form after following list/summary */
      var parent = details.parentNode, next = details.nextElementSibling;
      while (next && !next.classList.contains('workspace-list') && !next.classList.contains('empty')) next = next.nextElementSibling;
      if (next) parent.insertBefore(details, next.nextElementSibling);
    });
    /* case-tab add cards: headings starting with ثبت/افزودن */
    app.querySelectorAll('section.card').forEach(function (sec) {
      if (sec.dataset.uiCollapsed || sec.closest('.ui-collapse')) return;
      var h = sec.querySelector(':scope > h2');
      if (!h || !/^(ثبت|افزودن)/.test(h.textContent.trim())) return;
      if (!sec.querySelector('input,select,textarea')) return;
      sec.dataset.uiCollapsed = '1';
      var details = document.createElement('details');
      details.className = 'card ui-collapse';
      var summary = document.createElement('summary');
      summary.textContent = '+ ' + h.textContent.trim();
      details.appendChild(summary);
      sec.parentNode.insertBefore(details, sec);
      details.appendChild(sec);
      sec.classList.remove('card');
    });
  }
  function filePickers(app) {
    app.querySelectorAll('input[type=file]').forEach(function (input) {
      if (input.dataset.uiFile) return;
      input.dataset.uiFile = '1';
      input.classList.add('ui-file-native');
      var wrap = document.createElement('span');
      wrap.className = 'ui-file-wrap';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn sm'; btn.textContent = 'انتخاب فایل';
      var name = document.createElement('span');
      name.className = 'muted ui-file-name'; name.textContent = 'فایلی انتخاب نشده است';
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(btn); wrap.appendChild(name); wrap.appendChild(input);
      btn.addEventListener('click', function () { input.click(); });
      input.addEventListener('change', function () {
        name.textContent = input.files && input.files.length
          ? Array.prototype.map.call(input.files, function (f) { return f.name; }).join('، ')
          : 'فایلی انتخاب نشده است';
      });
    });
  }
  function calculatorHub(app) {
    var h1 = app.querySelector('h1');
    if (!h1 || h1.textContent.trim() !== 'میز محاسبات حقوقی') return;
    app.querySelectorAll('button').forEach(function (b) {
      var card = b.closest('section.card, .item');
      var title = card && card.querySelector('strong, .t');
      if (title && /^(ورود به زیرگروه|ورود به محاسبه|ورود)$/.test(b.textContent.trim())) {
        b.textContent = 'ورود به ' + title.textContent.trim();
      }
      if (card && b.textContent.indexOf('ورود به') === 0) {
        card.classList.add('ui-clickable-card');
        card.addEventListener('click', function (e) { if (e.target !== b) b.click(); });
      }
    });
    if (app.querySelector('.ui-calc-search')) return;
    var stack = app.querySelector('.stack');
    if (!stack) return;
    var label = document.createElement('label');
    label.className = 'field ui-calc-search';
    label.innerHTML = '<span>جست‌وجوی ابزار محاسبه</span>';
    var input = document.createElement('input');
    input.type = 'search'; input.placeholder = 'مثلاً چک، سنوات، ارث…';
    input.setAttribute('aria-label', 'جست‌وجوی ابزار محاسبه');
    label.appendChild(input);
    stack.insertBefore(label, stack.children[1] || null);
    input.addEventListener('input', function () {
      var q = input.value.trim();
      app.querySelectorAll('.stack section.card, .stack .item').forEach(function (el) {
        if (el.contains(input)) return;
        el.style.display = !q || el.textContent.indexOf(q) >= 0 ? '' : 'none';
      });
    });
  }
  function saveButtons(app) {
    app.querySelectorAll('[data-act="labsave"],[data-act="gensave"],[data-act="labcopy"],[data-act="gencopy"]').forEach(function (b) {
      var out = document.getElementById('lab-out') || document.getElementById('gen-out');
      var has = out && out.textContent.trim() && out.textContent.indexOf('محاسبه متوقف شد') < 0 &&
        !/ورودی|وارد کنید/.test(out.textContent.slice(0, 80));
      b.disabled = !has;
      b.title = has ? '' : 'ابتدا محاسبه را کامل کنید';
    });
    /* neutral pre-input error */
    app.querySelectorAll('#lab-out .res, #lab-out').forEach(function (el) {
      if (el.textContent.indexOf('محاسبه متوقف شد') >= 0 && !app.querySelector('[data-labv]')?.value) {
        /* keep message only after user typed something */
        var typed = Array.prototype.some.call(app.querySelectorAll('input'), function (i) { return i.value.trim(); });
        if (!typed) el.innerHTML = '<p class="muted">اطلاعات را وارد کنید تا نتیجه اینجا نمایش داده شود.</p>';
      }
    });
  }
  function calendarGrid(app) {
    var h1 = app.querySelector('h1');
    if (!h1 || h1.textContent.trim() !== 'تقویم و جلسات' || app.querySelector('.ui-calendar')) return;
    if (!window.SDate) return;
    var D = window.SDate, t = D.today(), j = D.d2j(t);
    var first = D.j2d(j.jy, j.jm, 1), len = D.monthLen(j.jy, j.jm), offset = D.weekday(first);
    var sessionDays = {};
    app.querySelectorAll('.workspace-row').forEach(function (row) {
      var m = row.textContent.match(/(\d{4})\/(\d{2})\/(\d{2})/);
      if (!m) {
        var fa = row.textContent.replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
        m = fa.match(/(\d{4})\/(\d{2})\/(\d{2})/);
      }
      if (m && +m[1] === j.jy && +m[2] === j.jm) sessionDays[+m[3]] = true;
    });
    var sec = document.createElement('section');
    sec.className = 'card ui-calendar';
    var html = '<h2>' + D.MN[j.jm - 1] + ' ' + faDigits(j.jy) + '</h2><div class="ui-cal-grid" role="grid" aria-label="تقویم ماه جاری">';
    D.WN.forEach(function (w) { html += '<span class="ui-cal-head">' + w.slice(0, 3) + '</span>'; });
    for (var i = 0; i < offset; i++) html += '<span></span>';
    for (var d = 1; d <= len; d++) {
      html += '<span class="ui-cal-day' + (d === j.jd ? ' today' : '') + (sessionDays[d] ? ' has-session' : '') + '">' +
        faDigits(d) + (sessionDays[d] ? '<i aria-label="جلسه دارد"></i>' : '') + '</span>';
    }
    sec.innerHTML = html + '</div>';
    var top = app.querySelector('.top');
    if (top && top.nextSibling) top.parentNode.insertBefore(sec, top.nextSibling);
  }
  function misc(app) {
    var partials = app.querySelector('#g-partials');
    if (partials && !app.querySelector('.ui-partial-builder')) {
      var b = document.createElement('div');
      b.className = 'ui-partial-builder two';
      b.innerHTML = '<label class="field"><span>شاخص زمان پرداخت</span><input type="text" inputmode="decimal" class="ui-p-idx"></label>' +
        '<label class="field"><span>مبلغ پرداخت (ریال)</span><input type="text" inputmode="numeric" class="ui-p-amt"></label>' +
        '<button type="button" class="btn sm ui-p-add">+ افزودن پرداخت جزئی</button>';
      partials.parentNode.insertBefore(b, partials);
      b.querySelector('.ui-p-add').addEventListener('click', function () {
        var idx = b.querySelector('.ui-p-idx').value.trim(), amt = b.querySelector('.ui-p-amt').value.trim();
        if (!idx || !amt) return;
        partials.value = (partials.value.trim() ? partials.value.trim() + '\n' : '') + idx + '=' + amt;
        partials.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    app.querySelectorAll('iframe').forEach(function (f) {
      f.style.border = '1px solid var(--line)'; f.style.borderRadius = '12px'; f.style.width = '100%';
    });
    var dup = app.querySelector('.today-search');
    if (dup) dup.remove();
    app.querySelectorAll('.empty').forEach(function (el) {
      if (!el.querySelector('button') && el.textContent.trim()) el.classList.add('ui-empty');
    });
    app.querySelectorAll('input[data-sep], input[inputmode=numeric]').forEach(function (input) {
      if (input.dataset.uiSep) return;
      input.dataset.uiSep = '1';
      input.addEventListener('blur', function () {
        var raw = input.value.replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[^\d]/g, '');
        if (raw) input.value = faDigits(Number(raw).toLocaleString('en-US'));
      });
    });
    /* autosave indicator in case view */
    if (app.querySelector('.case-head') && !app.querySelector('.ui-autosave')) {
      var chip = document.createElement('span');
      chip.className = 'pill ok ui-autosave';
      chip.textContent = 'ذخیره خودکار فعال است';
      app.querySelector('.case-head').appendChild(chip);
    }
  }
  var busy = false;
  function enhance() {
    if (busy) return;
    var app = document.getElementById('app');
    if (!app) return;
    busy = true;
    try {
      fixText(app); collapseForms(app); filePickers(app);
      calculatorHub(app); saveButtons(app); calendarGrid(app); misc(app);
    } finally { busy = false; }
  }
  document.addEventListener('DOMContentLoaded', function () {
    enhance();
    var app = document.getElementById('app');
    if (app) new MutationObserver(function () { requestAnimationFrame(enhance); })
      .observe(app, { childList: true, subtree: true });
  });
})();
