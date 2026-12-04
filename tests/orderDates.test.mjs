import test from 'node:test';
import assert from 'node:assert/strict';
import { isOrderDate, orderAgeDays, orderAgeLabel } from '../src/orderDates.js';

test('accepts real dates and rejects missing or normalized invalid dates', () => {
  assert.equal(isOrderDate('2024-02-29'), true);
  for (const value of ['', undefined, '2026-02-29', '2026-04-31', '2026-13-01', '0000-01-01', '2026-1-1']) {
    assert.equal(isOrderDate(value), false);
    assert.equal(orderAgeDays(value), null);
  }
});

test('editing the original date changes age by calendar days in Oman', () => {
  const now = new Date('2026-12-04T20:01:00Z'); // Dec 5 in Oman.
  assert.equal(orderAgeDays('2026-12-05', now), 0);
  assert.equal(orderAgeDays('2026-12-04', now), 1);
  assert.equal(orderAgeDays('2026-11-04', now), 31);
  assert.equal(orderAgeDays('2026-12-06', now), 0);
  assert.equal(orderAgeDays('2026-12-04', new Date('2026-12-04T19:59:00Z')), 0);
  assert.equal(orderAgeLabel('2026-12-04', true, now), '1 يوم منذ الطلب');
});
