(function () {
  /* ===== حقل تاريخ عربي (عرض عربي + تخزين ISO) ===== */
  var AR_D = '٠١٢٣٤٥٦٧٨٩';
  var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function toEnDigits(s) { return String(s).replace(/[٠-٩]/g, function (c) { return String(AR_D.indexOf(c)); }).replace(/[۰-۹]/g, function (c) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)); }); }
  function toArDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return AR_D[+d]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtAt(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (!m) return '';
    var d = +m[3], mo = +m[2] - 1, h = +m[4], mi = +m[5];
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return toArDigits(d) + ' ' + AR_MONTHS[mo] + ' ' + toArDigits(m[1]) + ' · ' + toArDigits(h12) + ':' + toArDigits(pad2(mi)) + ' ' + (h < 12 ? 'ص' : 'م');
  }
  function parseAt(text) {
    var s = toEnDigits(String(text || '')).replace(/[\u066B\u066C\u060C]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    var pm = /(^|\s)م\s*$/i.test(s) || /\bpm\b/i.test(s), am = /(^|\s)ص\s*$/i.test(s) || /\bam\b/i.test(s);
    s = s.replace(/\s*[صم]\s*$/, '').replace(/\b(am|pm)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    var d, mo, y, hh = 0, mi = 0, mm;
    mm = s.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})(?:[ T·,]+(\d{1,2}):(\d{2}))?/);
    if (mm) { d = +mm[1]; mo = +mm[2] - 1; y = +mm[3]; if (mm[4]) { hh = +mm[4]; mi = +mm[5]; } }
    else if ((mm = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T·,]+(\d{1,2}):(\d{2}))?/))) { y = +mm[1]; mo = +mm[2] - 1; d = +mm[3]; if (mm[4]) { hh = +mm[4]; mi = +mm[5]; } }
    else {
      var name = null, idx = -1;
      for (var i = 0; i < AR_MONTHS.length; i++) { if (s.indexOf(AR_MONTHS[i]) >= 0) { name = AR_MONTHS[i]; idx = i; break; } }
      if (name) {
        mm = s.replace(name, ' ').match(/(\d{1,2})/g);
        var y4 = s.match(/(\d{4})/);
        if (mm && y4) { d = +mm[0]; mo = idx; y = +y4[1]; }
        var t = s.match(/(\d{1,2}):(\d{2})/); if (t) { hh = +t[1]; mi = +t[2]; }
      }
    }
    if (y === undefined || mo === undefined || d === undefined || isNaN(y) || isNaN(d) || d < 1 || d > 31 || mo < 0 || mo > 11) return null;
    if (pm && hh < 12) hh += 12; if (am && hh === 12) hh = 0;
    if (hh > 23 || mi > 59) return null;
    var dt = new Date(y, mo, d, hh, mi);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return y + '-' + pad2(mo + 1) + '-' + pad2(d) + 'T' + pad2(hh) + ':' + pad2(mi);
  }
  var syncAtText = function () {
    var t = document.getElementById('atText'), h = document.getElementById('at');
    if (!t || !h) return;
    if (document.activeElement !== t) t.value = fmtAt(h.value);
  };
  (function initAtText() {
    var t = document.getElementById('atText'), h = document.getElementById('at');
    if (!t || !h) return;
    syncAtText();
    // من غير select() على focus — سلوكها على iOS مش مضمون، والسيبة الافتراضي أأمن
    t.addEventListener('change', function () {
      var iso = parseAt(t.value), hint = document.getElementById('athint');
      if (iso) { h.value = iso; t.value = fmtAt(iso); if (hint) { hint.textContent = 'هتتسجل بتاريخ ' + fmtAt(iso).replace(' · ', ' الساعة '); hint.classList.remove('bad'); } }
      else if (t.value.trim()) { if (hint) { hint.textContent = 'مش قادر أقرا التاريخ ده — اكتبه زي: ٢٤ ديسمبر ٢٠٢٦ · ١٢:٤٠ م'; hint.classList.add('bad'); } }
    });
  })();
  'use strict';
  var T = window.TAE;
  var KEY = 'taebia.log.v1';
  var $ = function (s) { return document.querySelector(s); };

  function load() { try { return T.normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return T.normalize({}); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();

  function arDate(ts) {
    try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(new Date(ts)); } catch (e) { return ''; }
  }
  function localNowValue() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function updateAtHint() {
    var v = $('#at').value, el = $('#athint');
    if (!v) { el.textContent = ''; return; }
    var d = new Date(v);
    if (isNaN(d)) { el.textContent = ''; return; }
    try {
      el.textContent = 'هتتسجل بتاريخ ' + new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { el.textContent = ''; }
  }

  function consumptionLine(st) {
    if (!st.count) return '';
    if (st.usablePairs === 0) {
      return '<div class="stat"><span class="k">الاستهلاك التقديري</span><span class="v muted">مش كفاية بيانات</span>' +
        '<span class="d">محتاج تعبئتين متتاليتين بمسافة معقولة بينهم (من ١٠ لـ٢٠٠٠ كم) عشان يطلع تقدير.</span></div>';
    }
    return '<div class="stat"><span class="k">الاستهلاك التقديري</span><span class="v">' + T.fmt(st.avgL100, 1) + ' لتر / ١٠٠ كم</span>' +
      '<span class="d">من ' + T.count(st.usablePairs, T.U.gap) + ' مقيسة بين تعبئتين متتاليتين — تقدير، مش قياس دقيق.</span></div>';
  }

  function renderStats() {
    var st = T.stats(state.fills, state.nextService);
    var box = $('#stats');
    if (!st.count) {
      box.innerHTML = '<p class="empty">لسه مفيش تعبئات. أول تعبئة بتتسجل من الفورم فوق.</p>';
      return;
    }
    var html = '';
    html += '<div class="stat"><span class="k">آخر تعبئة</span><span class="v">' +
      T.fmt(st.last.km) + ' كم · ' + T.fmt(st.last.liters, 1) + ' لتر</span>' +
      '<span class="d">' + arDate(st.last.at) + ' · ' + T.fmt(st.last.price, 2) + ' جنيه/لتر</span></div>';
    html += consumptionLine(st);
    html += '<div class="stat"><span class="k">الإجمالي</span><span class="v">' +
      T.fmt(st.totalCost, 0) + ' جنيه</span><span class="d">' +
      T.count(st.count, T.U.fill) + ' · ' + T.fmt(st.totalLiters, 1) + ' لتر</span></div>';
    if (state.nextService) {
      if (st.serviceRemain == null) {
        html += '<div class="stat"><span class="k">الصيانة الجاية</span><span class="v">' + T.fmt(state.nextService) + ' كم</span><span class="d">محتاج تعبئة أولًا عشان يتحسب الباقي.</span></div>';
      } else if (st.serviceRemain <= 0) {
        html += '<div class="stat"><span class="k">الصيانة الجاية</span><span class="v">فاتت</span><span class="d">عدّيت ' + T.fmt(state.nextService) + ' كم بـ' + T.fmt(Math.abs(st.serviceRemain)) + ' كم.</span></div>';
      } else {
        html += '<div class="stat"><span class="k">الصيانة الجاية</span><span class="v">فاضل ' + T.fmt(st.serviceRemain) + ' كم</span><span class="d">عند ' + T.fmt(state.nextService) + ' كم.</span></div>';
      }
    }
    box.innerHTML = html;
  }

  function renderList() {
    var list = $('#list');
    if (!state.fills.length) { list.innerHTML = '<li class="empty">مفيش تعبئات مسجّلة.</li>'; return; }
    var sorted = state.fills.slice().sort(function (a, b) { return b.km - a.km; });
    var cons = {};
    T.consumption(state.fills).forEach(function (c) { if (c.l100 != null) cons[c.to] = c.l100; });
    list.innerHTML = sorted.map(function (f) {
      var c = cons[f.km];
      return '<li data-id="' + f.id + '">' +
        '<div class="row-main"><b>' + T.fmt(f.km) + ' كم</b>' +
        '<span class="lit">' + T.fmt(f.liters, 1) + ' لتر</span>' +
        '<span class="when">' + arDate(f.at) + '</span></div>' +
        '<div class="meta">' + T.fmt(f.liters * f.price, 0) + ' جنيه · ' + T.fmt(f.price, 2) + ' جنيه/لتر' +
        (c != null ? ' · تقدير ' + T.fmt(c, 1) + ' لتر/١٠٠كم' : ' · مش كفاية بيانات') +
        '</div>' +
        (f.note ? '<div class="note">' + escapeHtml(f.note) + '</div>' : '') +
        '<button class="del" type="button" data-del="' + f.id + '">امسح</button></li>';
    }).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function render() { renderStats(); renderList(); }
  function showErr(m) { $('#err').textContent = m || ''; }

  $('#form').addEventListener('submit', function (ev) {
    var atT = document.getElementById('atText');
    if (atT) {
      var parsedAt = parseAt(atT.value);
      if (!parsedAt) {
        ev.preventDefault();
        showErr('التاريخ مش مفهوم — اكتبه زي: ٢٤ ديسمبر ٢٠٢٦ · ١٢:٤٠ م، ومش هيتسجل حاجة غير لما يبقى صح.');
        atT.focus();
        var hh = document.getElementById('athint');
        if (hh) { hh.classList.add('bad'); hh.textContent = 'التاريخ مش مفهوم — مش هيتسجل حاجة.'; }
        return;
      }
      document.getElementById('at').value = parsedAt;
    }
    ev.preventDefault(); showErr('');
    var km = T.toEn($('#km').value);
    var liters = T.toEn($('#liters').value);
    var price = T.toEn($('#price').value);
    var atStr = $('#at').value;
    var errs = T.validate({ km: km === '' ? '' : parseFloat(km), liters: parseFloat(liters), price: parseFloat(price) });
    if (!atStr) errs.push('حدّد التاريخ.');
    var at = atStr ? new Date(atStr).getTime() : 0;
    if (atStr && isNaN(at)) errs.push('التاريخ مش مفهوم.');
    if (errs.length) { showErr(errs[0]); return; }
    state.fills.push({ id: T.makeId(), km: parseFloat(km), liters: parseFloat(liters), price: parseFloat(price), at: at, note: $('#note').value.trim().slice(0, 80) });
    save();
    $('#km').value = ''; $('#liters').value = ''; $('#price').value = ''; $('#note').value = '';
    $('#at').value = localNowValue(); syncAtText(); updateAtHint(); var hh2=document.getElementById('athint'); if(hh2) hh2.classList.remove('bad');
    render(); $('#km').focus();
  });

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-del]');
    if (!btn) return;
    var id = btn.getAttribute('data-del');
    state.fills = state.fills.filter(function (f) { return f.id !== id; });
    save(); render();
  });

  $('#service').addEventListener('change', function () {
    var v = T.toEn(this.value);
    state.nextService = v === '' ? 0 : T.clampNum(v, T.LIMITS.service[0], T.LIMITS.km[1]);
    save(); render();
  });

  $('#export').addEventListener('click', function () {
    if (!state.fills.length) { showErr('مفيش تعبئات تتصدّر.'); return; }
    var blob = new Blob([T.csv(state)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'taebia.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  $('#at').value = localNowValue(); syncAtText();
  $('#at').addEventListener('input', updateAtHint);
  updateAtHint();
  if (state.nextService) $('#service').value = state.nextService;
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }



})();
