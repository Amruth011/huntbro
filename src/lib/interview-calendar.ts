export type InterviewCalendarEvent = { id: string; title: string; start: string; description?: string; allDay?: boolean; durationMinutes?: number };

function dates(event: InterviewCalendarEvent) {
  const start = new Date(event.allDay ? `${event.start.slice(0, 10)}T00:00:00Z` : event.start);
  if (!Number.isFinite(start.getTime())) throw new Error("Choose a valid interview date");
  const end = new Date(start.getTime() + (event.allDay ? 86400000 : (event.durationMinutes ?? 60) * 60000));
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return { start: event.allDay ? stamp(start).slice(0, 8) : stamp(start), end: event.allDay ? stamp(end).slice(0, 8) : stamp(end) };
}
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
// RFC 5545 lines are folded at 75 UTF-8 bytes, not 75 characters.
function fold(line: string) {
  let result = "", bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (bytes + size > 75) { result += "\r\n "; bytes = 1; }
    result += char; bytes += size;
  }
  return result;
}
export function interviewIcs(event: InterviewCalendarEvent, now = new Date()) {
  const d = dates(event);
  const dateKind = event.allDay ? ";VALUE=DATE" : "";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HuntBro//Interview Calendar//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${escape(event.id)}@huntbro`, `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`, `DTSTART${dateKind}:${d.start}`, `DTEND${dateKind}:${d.end}`, `SUMMARY:${escape(event.title)}`, `DESCRIPTION:${escape(event.description ?? "")}`, "END:VEVENT", "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
export function googleInterviewUrl(event: InterviewCalendarEvent) {
  const d = dates(event);
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: event.title, dates: `${d.start}/${d.end}`, details: event.description ?? "" });
}