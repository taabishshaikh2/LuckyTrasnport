export function addDaysIso(dateStr, days = 45) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + Number(days || 0)))
    .toISOString()
    .slice(0, 10);
}
