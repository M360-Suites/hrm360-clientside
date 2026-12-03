/** Parses "HH:MM:SS", "HH:MM", "7h 30m" or an hours/ms number into milliseconds. */
export const parseDurationToMs = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    // Treat small numbers as hours, large ones as milliseconds.
    return value < 48 ? value * 3_600_000 : value;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  const clock = text.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (clock) {
    return (
      (Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] || 0)) *
      1000
    );
  }
  const h = text.match(/(\d+(?:\.\d+)?)\s*h/i);
  const m = text.match(/(\d+)\s*m/i);
  if (h || m) {
    return (Number(h?.[1] || 0) * 3600 + Number(m?.[1] || 0) * 60) * 1000;
  }
  return null;
};
