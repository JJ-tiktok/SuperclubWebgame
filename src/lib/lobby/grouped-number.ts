const FORMAT = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** 100000000 → "100.000.000" */
export function formatGroupedNumber(value: number | null) {
  return value === null ? "" : FORMAT.format(value);
}

/** Reads what a person typed or pasted ("100.000.000 €"); null when there is no digit. */
export function parseGroupedNumber(text: string, maxDigits = 10): number | null {
  const digits = text.replace(/\D/g, "").slice(0, maxDigits);
  return digits ? Number(digits) : null;
}

/** Where the cursor belongs after regrouping, so that the same number of digits stays in front of it. */
export function getGroupedCaret(formatted: string, digitsBefore: number) {
  if (digitsBefore <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) seen += 1;
    if (seen === digitsBefore) return index + 1;
  }
  return formatted.length;
}
