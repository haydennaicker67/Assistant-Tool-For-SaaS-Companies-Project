/**
 * P3 FIX: Format a value based on the metric's format field.
 * Uses South African locale (en-ZA) by default.
 */
export function formatValue(
  value: unknown, 
  format?: "currency" | "number" | "percent" | "duration",
  locale: string = "en-ZA"
): string {
  if (value === null || value === undefined) return "";
  
  const num = typeof value === "string" ? parseFloat(value) : Number(value);
  if (isNaN(num)) return String(value);

  switch (format) {
    case "currency":
      // ZAR currency: "R 1 234,56" in South African locale
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "ZAR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(num);
    
    case "percent":
      return `${num.toFixed(1)}%`;
    
    case "duration":
      // Assumes value is in milliseconds
      if (num < 1000) return `${num}ms`;
      if (num < 60000) return `${(num / 1000).toFixed(1)}s`;
      return `${(num / 60000).toFixed(1)}m`;
    
    case "number":
    default:
      return new Intl.NumberFormat(locale, {
        maximumFractionDigits: 2,
      }).format(num);
  }
}