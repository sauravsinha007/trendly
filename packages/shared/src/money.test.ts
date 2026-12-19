import { describe, expect, it } from 'vitest';
import { formatPaise } from './money.js';

describe('formatPaise', () => {
  it('shows whole rupees without decimals', () => {
    expect(formatPaise(49900)).toBe('₹499');
  });
  it('shows paise as two digits', () => {
    expect(formatPaise(47950)).toBe('₹479.50');
  });
  it('uses Indian digit grouping', () => {
    expect(formatPaise(12345600)).toBe('₹1,23,456');
  });
  it('rejects fractions of a paisa', () => {
    expect(() => formatPaise(10.5)).toThrow(RangeError);
  });
});
