// Elapsed time is stored against absolute instants; the manager enters bakery
// wall-clock dates regardless of the browser's own time zone.
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
const localPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const absolutePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export function absoluteTime(value: string) {
  return absolutePattern.test(value) && Number.isFinite(Date.parse(value));
}

export function charlotteInput(value: string) {
  if (!absoluteTime(value)) return value;
  const parts = formatter.formatToParts(new Date(value));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`;
}

// Round-trip each possible modern Eastern offset. Zero matches means the
// wall time does not exist; two means the fall-back hour needs a choice.
export function charlotteChoices(local: string): string[] {
  if (!localPattern.test(local)) return [];
  const normalized = local.length === 16 ? local + ":00" : local;
  return ["-04:00", "-05:00"].map(offset => normalized + offset)
    .filter(value => absoluteTime(value) && charlotteInput(value) === normalized);
}

export function charlotteDraft(local: string) {
  const options = charlotteChoices(local);
  return options.length === 1 ? options[0] : local;
}
