export const weekDayNames = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

export function formatScheduleTime(hour: number): string {
  const minutes = Math.round(hour * 60);
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function parseScheduleTime(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour + minute / 60;
}
