const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00+08:00`);
}

export function addDays(value: string, count: number): string {
  const date = parseDateOnly(value);
  date.setTime(date.getTime() + count * DAY_MS);
  return toDateOnly(date);
}

export function toDateOnly(date: Date): string {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

export function startOfWeek(value: string): string {
  const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
  return addDays(value, -((weekday + 6) % 7));
}

export function formatDateRange(weekStart: string): string {
  const end = addDays(weekStart, 6);
  return `${weekStart.replaceAll("-", ".")} — ${end.slice(5).replace("-", ".")}`;
}

export function formatDayNumber(value: string): string {
  return value.slice(8, 10);
}

export function formatMonthDay(value: string): string {
  return `${Number(value.slice(5, 7))} 月 ${Number(value.slice(8, 10))} 日`;
}

export function formatTaskDue(value: string | null): string {
  if (!value) return "无截止时间";
  const date = new Date(value);
  const formatter = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return formatter.format(date).replaceAll("/", "/");
}

export function dueTime(value: string | null): string | null {
  return value?.match(/T(\d{2}:\d{2})/)?.[1] ?? null;
}

export function dueDateOnly(value: string | null): string | null {
  return value?.slice(0, 10) ?? null;
}

export function relativeCreatedLabel(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(",", "");
}
