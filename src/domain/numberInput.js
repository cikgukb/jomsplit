export function normalizeNumberInput(value, min = 0) {
  if (value === '') return '';

  const number = Number(value);
  if (Number.isNaN(number)) return '';

  return Math.max(min, number);
}
