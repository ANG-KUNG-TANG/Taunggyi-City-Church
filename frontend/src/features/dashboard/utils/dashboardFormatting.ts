export function formatDashboardNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDashboardPercentage(
  value: number,
  locale: string,
): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  }).format(value / 100);
}

export function formatDashboardAmount(amount: string, locale: string): string {
  if (!/^-?\d+(\.\d+)?$/.test(amount)) {
    return amount;
  }

  const negative = amount.startsWith("-");
  const unsigned = negative ? amount.slice(1) : amount;

  const [integer, fraction] = unsigned.split(".");

  const formatter = new Intl.NumberFormat(locale);

  const formattedInteger = formatter.format(BigInt(integer));

  const decimalSeparator =
    formatter.formatToParts(1.1).find((part) => part.type === "decimal")
      ?.value ?? ".";

  const minusSign =
    formatter.formatToParts(-1).find((part) => part.type === "minusSign")
      ?.value ?? "-";

  const digitFormatter = new Intl.NumberFormat(locale, {
    useGrouping: false,
  });

  const formattedFraction = fraction
    ? Array.from(fraction)
        .map((digit) => digitFormatter.format(Number(digit)))
        .join("")
    : "";

  return (
    (negative ? minusSign : "") +
    formattedInteger +
    (formattedFraction ? decimalSeparator + formattedFraction : "")
  );
}
