import { contactTimeMinutes } from "@/lib/contact";

const invalidDate = "Bitte gib ein gültiges Datum im Format TT.MM.JJJJ ein.";
const invalidTime = "Bitte gib eine gültige Uhrzeit im Format HH:MM ein.";

function parseDate(text: string): string {
  const swiss = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  const iso = swiss
    ? `${swiss[3]}-${swiss[2].padStart(2, "0")}-${swiss[1].padStart(2, "0")}`
    : text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000-")) return "";

  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === iso
    ? iso
    : "";
}

function parseTime(text: string): string {
  const match =
    /^(\d{1,2}):(\d{2})$/.exec(text) ?? /^(\d{2})(\d{2})$/.exec(text);
  if (!match) return "";

  const time = `${match[1].padStart(2, "0")}:${match[2]}`;
  return contactTimeMinutes(time) === null ? "" : time;
}

export function formatContactPicker(date: string, time = ""): string {
  if (!date) return time;
  const [year, month, day] = date.split("-");
  const swiss = `${day}.${month}.${year}`;
  return time ? `${swiss}, ${time}` : swiss;
}

export function parseContactPicker(
  text: string,
  timed: boolean,
): { date: string; time: string; error: string } {
  const input = text.trim();
  if (!input) return { date: "", time: "", error: "" };

  if (!timed) {
    const date = parseDate(input);
    return { date, time: "", error: date ? "" : invalidDate };
  }

  const match =
    /^(\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{2}-\d{2})(?:(?:\s*,\s*|\s+)(.*))?$/.exec(
      input,
    );
  if (match) {
    const date = parseDate(match[1]);
    if (!date) return { date: "", time: "", error: invalidDate };

    const clock = match[2]?.trim() ?? "";
    const time = parseTime(clock);
    return { date, time, error: clock && !time ? invalidTime : "" };
  }

  const time = parseTime(input);
  const error = /^[\d:]+$/.test(input)
    ? invalidTime
    : "Bitte gib ein gültiges Datum (TT.MM.JJJJ) oder eine Uhrzeit (HH:MM) ein.";
  return { date: "", time, error: time ? "" : error };
}
