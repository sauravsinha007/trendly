/** All prices are whole paise (₹1 = 100 paise), so totals never pick up rounding errors. */
const rupees = (digits: 0 | 2) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const wholeRupees = rupees(0);
const rupeesAndPaise = rupees(2);

export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Price must be a whole number of paise');
  }
  return (paise % 100 === 0 ? wholeRupees : rupeesAndPaise).format(paise / 100);
}

/**
 * Reads an amount someone typed in rupees, such as "1,299.50", as whole paise.
 * Empty text is null (not set); anything that is not an amount is undefined.
 */
export function parseRupees(text: string): number | null | undefined {
  const plain = text.replace(/[₹,\s]/g, '');
  if (plain === '') return null;
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(plain);
  if (!match) return undefined;
  // Digits are joined, never multiplied as decimals, so 1299.55 cannot become 129954.99.
  return Number(match[1]! + (match[2] ?? '').padEnd(2, '0'));
}

/** An amount as plain text for an input box: 129950 becomes "1299.50", null becomes "". */
export function rupeesText(paise: number | null): string {
  if (paise === null) return '';
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}
