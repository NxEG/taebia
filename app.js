(function () {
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
    $('#at').value = localNowValue(); updateAtHint();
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

  $('#at').value = localNowValue();
  $('#at').addEventListener('input', updateAtHint);
  updateAtHint();
  if (state.nextService) $('#service').value = state.nextService;
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
