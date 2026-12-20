const test = require('node:test');
const assert = require('node:assert');
const J = require('../js/jalali.js');

test('known conversions', () => {
    assert.deepStrictEqual(J.toJalali(2026, 12, 20), [1405, 9, 29]);
    assert.deepStrictEqual(J.toJalali(2026, 3, 21), [1405, 1, 1]);
    assert.deepStrictEqual(J.toGregorian(1405, 1, 1), [2026, 3, 21]);
    assert.deepStrictEqual(J.toGregorian(1404, 12, 29), [2026, 3, 20]);
});

test('round trip for every valid date 1395..1415', () => {
    for (let y = 1395; y <= 1415; y++)
        for (let m = 1; m <= 12; m++)
            for (let d = 1; d <= J.daysInMonth(y, m); d++) {
                assert.deepStrictEqual(J.toJalali(...J.toGregorian(y, m, d)), [y, m, d], `${y}/${m}/${d}`);
            }
});

test('leap years: Esfand has 30 days only in leap years', () => {
    assert.strictEqual(J.daysInMonth(1403, 12), 30);
    assert.strictEqual(J.daysInMonth(1404, 12), 29);
    assert.strictEqual(J.daysInMonth(1405, 12), 29);
    assert.strictEqual(J.daysInMonth(1408, 12), 30);
    assert.strictEqual(J.daysInMonth(1405, 1), 31);
    assert.strictEqual(J.daysInMonth(1405, 7), 30);
});

test('first weekday offset (Saturday-first)', () => {
    // 1405/01/01 = Saturday 2026-03-21 -> offset 0
    assert.strictEqual(J.firstWeekdayOffset(1405, 1), 0);
    // 1405/10/01 = Tuesday 2026-12-22 -> Sat0 Sun1 Mon2 Tue3
    assert.strictEqual(J.firstWeekdayOffset(1405, 10), 3);
});

test('format / parse / sortKey', () => {
    assert.strictEqual(J.format(1405, 9, 5), '1405/09/05');
    assert.deepStrictEqual(J.parse('1405/09/05'), [1405, 9, 5]);
    assert.strictEqual(J.parse('garbage'), null);
    assert.ok(J.sortKey('1405/10/01') > J.sortKey('1405/09/30'));
});
