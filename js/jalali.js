/* Jalali (Persian) calendar helpers, built on jalaali-js (MIT, vendor/jalaali.min.js).
 * Works in the browser (global `Jalali`) and in Node (module.exports) for tests. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('../vendor/jalaali.min.js'));
    } else {
        root.Jalali = factory(root.jalaali);
    }
})(typeof self !== 'undefined' ? self : this, function (jalaali) {
    'use strict';

    const pad2 = (n) => String(n).padStart(2, '0');

    function toJalali(gy, gm, gd) {
        const r = jalaali.toJalaali(gy, gm, gd);
        return [r.jy, r.jm, r.jd];
    }

    function toGregorian(jy, jm, jd) {
        const r = jalaali.toGregorian(jy, jm, jd);
        return [r.gy, r.gm, r.gd];
    }

    function format(jy, jm, jd) {
        return `${jy}/${pad2(jm)}/${pad2(jd)}`;
    }

    function dateToString(d) {
        const j = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
        return format(j[0], j[1], j[2]);
    }

    function parse(str) {
        const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(String(str).trim());
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    }

    function daysInMonth(jy, jm) {
        return jalaali.jalaaliMonthLength(jy, jm);
    }

    /** Offset of the 1st of a Jalali month in a Saturday-first week (0 = Saturday ... 6 = Friday). */
    function firstWeekdayOffset(jy, jm) {
        const g = toGregorian(jy, jm, 1);
        const dow = new Date(g[0], g[1] - 1, g[2]).getDay(); // 0 = Sunday
        return (dow + 1) % 7;
    }

    /** Numeric sort key for a "yyyy/mm/dd" Jalali string (no Date objects, no timezone issues). */
    function sortKey(str) {
        const p = parse(str);
        return p ? p[0] * 10000 + p[1] * 100 + p[2] : 0;
    }

    return { toJalali, toGregorian, format, dateToString, parse, daysInMonth, firstWeekdayOffset, sortKey };
});
