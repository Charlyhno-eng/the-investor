const euroFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
});
export function money(value: number): string {
  return euroFormatter.format(value);
}

const euroUnitFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 20,
});
export function euroUnitPrice(value: number): string {
  return euroUnitFormatter.format(value);
}
