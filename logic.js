/* تَعبِئة — منطق سجل الوقود. بلا أي مكتبة خارجية. */
(function (root) {
  'use strict';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function toAr(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function toEn(s) {
    return String(s)
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/\u066B/g, '.')
      .replace(/[\u066C\s]/g, '')
      .replace(/[^\d.]/g, '');
  }
  function arPlural(n, f) {
    var m = n % 100;
    if (n === 1) return f.one;
    if (n === 2) return f.two;
    if (m >= 3 && m <= 10) return f.few;
    return f.many;
  }
  var U = {
    fill: { one: 'تعبئة', oneFull: 'تعبئة واحدة', two: 'تعبئتين', few: 'تعبئات', many: 'تعبئة' },
    liter: { one: 'لتر', oneFull: 'لتر واحد', two: 'لترين', few: 'لترات', many: 'لتر' },
    km: { one: 'كيلومتر', oneFull: 'كيلومتر واحد', two: 'كيلومترين', few: 'كيلومتر', many: 'كيلومتر' },
    pound: { one: 'جنيه', oneFull: 'جنيه واحد', two: 'جنيهين', few: 'جنيه', many: 'جنيه' },
    gap: { one: 'مسافة', oneFull: 'مسافة واحدة', two: 'مسافتين', few: 'مسافات', many: 'مسافة' }
  };
  function count(n, unit) {
    if (n === 1) return unit.oneFull;
    if (n === 2) return unit.two;
    return toAr(n) + ' ' + arPlural(n, unit);
  }
  function fmt(n, dec) {
    var d = dec || 0;
    var s = Number(n).toFixed(d);
    if (d > 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return toAr(s);
  }
  var LIMITS = { liters: [1, 200], price: [1, 100], km: [0, 2000000], service: [100, 50000] };
  // مسافة أقل من ١٠ كم أو أكبر من ٢٠٠٠ كم بين تعبئتين = رقم مش موثوق للاستهلاك
  var GAP = { min: 10, max: 2000 };
  function clampNum(v, min, max) { var n = parseFloat(v); if (isNaN(n)) n = min; return Math.min(max, Math.max(min, n)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  // تقدير الاستهلاك لتر/١٠٠كم من تعبئتين متتاليتين كاملتين
  function consumption(fills) {
    var sorted = fills.slice().sort(function (a, b) { return a.km - b.km; });
    var out = [];
    for (var i = 1; i < sorted.length; i++) {
      var d = sorted[i].km - sorted[i - 1].km;
      var usable = d >= GAP.min && d <= GAP.max && sorted[i].full !== false;
      out.push({
        from: sorted[i - 1].km, to: sorted[i].km, km: d, liters: sorted[i].liters,
        l100: usable ? (sorted[i].liters / d) * 100 : null,
        reason: usable ? null : (d < GAP.min ? 'short' : (d > GAP.max ? 'long' : 'partial'))
      });
    }
    return out;
  }
  function stats(fills, nextServiceKm) {
    var sorted = fills.slice().sort(function (a, b) { return a.km - b.km; });
    var last = sorted.length ? sorted[sorted.length - 1] : null;
    var cons = consumption(sorted);
    var usable = cons.filter(function (c) { return c.l100 != null; });
    var avg = usable.length ? usable.reduce(function (s, c) { return s + c.l100; }, 0) / usable.length : null;
    var totalLiters = sorted.reduce(function (s, f) { return s + f.liters; }, 0);
    var totalCost = sorted.reduce(function (s, f) { return s + f.liters * f.price; }, 0);
    return {
      count: sorted.length, last: last, cons: cons, usablePairs: usable.length,
      avgL100: avg, bestL100: usable.length ? Math.min.apply(null, usable.map(function (c) { return c.l100; })) : null,
      worstL100: usable.length ? Math.max.apply(null, usable.map(function (c) { return c.l100; })) : null,
      totalLiters: totalLiters, totalCost: totalCost,
      lastPrice: last ? last.price : null,
      serviceRemain: (nextServiceKm && last) ? nextServiceKm - last.km : null
    };
  }
  function validate(f) {
    var errs = [];
    if (f.km === '' || isNaN(f.km)) errs.push('اكتب قراءة العدّاد بالكيلومتر.');
    else if (f.km < LIMITS.km[0] || f.km > LIMITS.km[1]) errs.push('قراءة العدّاد لازم تكون بين ٠ و٢٠٠٠٠٠٠ كم.');
    if (!f.liters || f.liters < LIMITS.liters[0] || f.liters > LIMITS.liters[1]) errs.push('عدد اللترات لازم يكون بين ١ و٢٠٠ لتر.');
    if (!f.price || f.price < LIMITS.price[0] || f.price > LIMITS.price[1]) errs.push('سعر اللتر لازم يكون بين ١ و١٠٠ جنيه.');
    return errs;
  }
  function csv(state) {
    var sorted = state.fills.slice().sort(function (a, b) { return a.km - b.km; });
    var head = 'date,odometer_km,liters,price_per_liter,total_cost,estimated_l_per_100km,note';
    var map = {};
    consumption(sorted).forEach(function (c) { if (c.l100 != null) map[c.to] = c.l100; });
    var lines = sorted.map(function (f) {
      var note = String(f.note || '').replace(/"/g, '""');
      var c = map[f.km];
      return [dayKey(f.at), f.km, f.liters, f.price, (f.liters * f.price).toFixed(2), c ? c.toFixed(2) : '', '"' + note + '"'].join(',');
    });
    return '\ufeff' + head + '\n' + lines.join('\n') + '\n';
  }
  function normalize(raw) {
    var s = { nextService: 0, fills: [] };
    if (raw && typeof raw === 'object') {
      if (raw.nextService) s.nextService = clampNum(raw.nextService, 0, LIMITS.km[1]);
      if (Array.isArray(raw.fills)) {
        s.fills = raw.fills.filter(function (f) {
          return f && typeof f.km === 'number' && typeof f.liters === 'number' && typeof f.price === 'number';
        }).map(function (f) {
          return { id: f.id || makeId(), km: f.km, liters: f.liters, price: f.price, at: f.at || Date.now(), note: f.note || '' };
        });
      }
    }
    return s;
  }
  function makeId() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      var a = new Uint32Array(2); crypto.getRandomValues(a);
      return a[0].toString(36) + a[1].toString(36);
    }
    return String(Date.now()) + Math.floor(Math.random() * 1000);
  }
  root.TAE = { toAr: toAr, toEn: toEn, arPlural: arPlural, count: count, fmt: fmt, U: U, LIMITS: LIMITS, GAP: GAP, clampNum: clampNum,
    dayKey: dayKey, consumption: consumption, stats: stats, validate: validate, csv: csv, normalize: normalize, makeId: makeId };
})(window);
