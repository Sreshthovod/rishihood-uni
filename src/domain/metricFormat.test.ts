import { describe, it, expect } from 'vitest';
import { formatMedianMs, formatPercentagePoints, formatRate } from './metricFormat';

describe('metric formatting', () => {
  it('shows a calculated rate with its numerator and denominator', () => {
    expect(formatRate({ value: 5 / 7, numerator: 5, denominator: 7, minimum: 5, status: 'calculated' })).toBe('71% (5/7)');
  });

  it('explains withheld and missing values instead of showing a number', () => {
    expect(formatRate({ value: null, numerator: 2, denominator: 3, minimum: 5, status: 'insufficient_data' }))
      .toBe('Not enough data (3 of 5 needed)');
    expect(formatRate({ value: null, numerator: 0, denominator: 0, minimum: 5, status: 'no_data' })).toBe('No data');
    expect(formatMedianMs({ value: null, numerator: 0, denominator: 0, minimum: 5, status: 'no_data' })).toBe('No data');
  });

  it('formats medians in seconds and signed percentage points', () => {
    expect(formatMedianMs({ value: 3500, numerator: 0, denominator: 6, minimum: 5, status: 'calculated' })).toBe('3.5 s (n=6)');
    expect(formatPercentagePoints(20)).toBe('+20 pp');
    expect(formatPercentagePoints(-6.6)).toBe('-7 pp');
    expect(formatPercentagePoints(0)).toBe('0 pp');
  });
});
