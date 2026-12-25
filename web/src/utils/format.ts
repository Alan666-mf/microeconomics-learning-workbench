export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) {
    return value > 0 ? "∞" : value < 0 ? "-∞" : "—";
  }
  return value.toLocaleString("zh-CN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0
  });
}

export function formatTexNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) {
    return value < 0 ? "-\\infty" : "\\infty";
  }
  const normalized = Math.abs(value) < 10 ** (-digits) / 2 ? 0 : value;
  return Number(normalized.toFixed(digits)).toString();
}
