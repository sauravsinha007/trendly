/** All prices are whole paise (₹1 = 100 paise), so totals never pick up rounding errors. */
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Price must be a whole number of paise');
  }
  return rupees.format(paise / 100);
}
