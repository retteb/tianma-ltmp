export function formatDayOfYear(day: number, year: number): string {
  if (!Number.isInteger(day) || !Number.isInteger(year)) throw new Error("年内日序和年份必须为整数");
  const date = new Date(Date.UTC(year, 0, day));
  if (date.getUTCFullYear() !== year || day < 1) throw new Error("年内日序超出该年份范围");
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}
