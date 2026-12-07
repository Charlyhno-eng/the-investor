const numberFormatters = new Map<string, Intl.NumberFormat>();
export function number(value: number, digits = 2, signed = false) {
  const key = `${digits}:${signed}`;
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: digits,
      signDisplay: signed ? "exceptZero" : "auto",
    });
    numberFormatters.set(key, formatter);
  }
  return formatter.format(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value);
}
export const percent = (value: number | null | undefined, signed = false) =>
  value == null ? "—" : `${number(value * 100, 2, signed)} %`;
export function changeTone(value: number | null | undefined) {
  if (value == null || Math.abs(value) < 0.005) return "muted";
  return value > 0 ? "positive" : "negative";
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const date = (value: string) => {
  const day = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(day.getTime())
    ? day.toLocaleDateString("fr-FR")
    : dateFormatter.format(day);
};
export const categories = [
  { id: "stock", name: "Actions", short: "Actions", icon: "stock" },
  { id: "crypto", name: "Cryptomonnaies", short: "Crypto", icon: "crypto" },
  {
    id: "commodity",
    name: "Matières premières",
    short: "Matières",
    icon: "commodity",
  },
  { id: "etf", name: "ETF", short: "ETF", icon: "allocation" },
  { id: "currency", name: "Devises", short: "Devises", icon: "currency" },
  { id: "bond", name: "Obligations", short: "Obligations", icon: "bond" },
] as const;
