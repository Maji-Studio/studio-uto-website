import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./ContactDateField.css";

type DateFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onInput: (value: string) => void;
  min?: string;
  required?: boolean;
};

const swissMonth = new Intl.DateTimeFormat("de-CH", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const swissFullDate = new Intl.DateTimeFormat("de-CH", {
  dateStyle: "full",
  timeZone: "UTC",
});
const weekdays = [
  ["Mo", "Montag"],
  ["Di", "Dienstag"],
  ["Mi", "Mittwoch"],
  ["Do", "Donnerstag"],
  ["Fr", "Freitag"],
  ["Sa", "Samstag"],
  ["So", "Sonntag"],
];

function calendarDate(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

function fromIso(value: string) {
  return new Date(`${value}T00:00:00Z`);
}

function toIso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function swissInput(value: string) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
}

function parseInput(text: string) {
  const swiss = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim());
  const iso = swiss
    ? `${swiss[3]}-${swiss[2].padStart(2, "0")}-${swiss[1].padStart(2, "0")}`
    : text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000-")) return "";
  const date = fromIso(iso);
  return Number.isFinite(date.getTime()) && toIso(date) === iso ? iso : "";
}

function validationMessage(text: string, value: string, min?: string) {
  if (text && !value)
    return "Bitte gib ein gültiges Datum im Format TT.MM.JJJJ ein.";
  if (min && value && value < min)
    return `Das Datum muss am oder nach dem ${swissInput(min)} liegen.`;
  return "";
}

function mondayIndex(date: Date) {
  return (date.getUTCDay() + 6) % 7;
}

function monthShift(date: Date, months: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = calendarDate(year, month + 1, 0).getUTCDate();
  return calendarDate(year, month, Math.min(date.getUTCDate(), lastDay));
}

function moveDay(date: Date, key: string, shiftKey: boolean) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  switch (key) {
    case "ArrowLeft":
      return calendarDate(year, month, day - 1);
    case "ArrowRight":
      return calendarDate(year, month, day + 1);
    case "ArrowUp":
      return calendarDate(year, month, day - 7);
    case "ArrowDown":
      return calendarDate(year, month, day + 7);
    case "Home":
      return calendarDate(year, month, day - mondayIndex(date));
    case "End":
      return calendarDate(year, month, day + 6 - mondayIndex(date));
    case "PageUp":
      return monthShift(date, shiftKey ? -12 : -1);
    case "PageDown":
      return monthShift(date, shiftKey ? 12 : 1);
    default:
      return null;
  }
}

export default function ContactDateField({
  id,
  name,
  label,
  value,
  onInput,
  min,
  required = false,
}: DateFieldProps) {
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const activeButton = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const [draft, setDraft] = useState({ text: swissInput(value), iso: value });
  const [activeDay, setActiveDay] = useState<Date | null>(null);
  const text = draft.iso === value ? draft.text : swissInput(value);
  const open = activeDay !== null;
  const panelId = `${id}-calendar`;
  const headingId = `${panelId}-heading`;
  const hintId = `${id}-format`;
  const minimum = min || "0001-01-01";

  useEffect(() => {
    input.current?.setCustomValidity(validationMessage(text, value, min));
  }, [text, value, min]);

  useEffect(() => {
    const form = input.current?.form;
    const reset = () => {
      setDraft({ text: "", iso: "" });
      setActiveDay(null);
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !field.current?.contains(event.target)
      )
        setActiveDay(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  useEffect(() => {
    if (activeDay && focusDay.current) {
      activeButton.current?.focus();
      focusDay.current = false;
    }
  }, [activeDay]);

  function closeCalendar() {
    setActiveDay(null);
    trigger.current?.focus();
  }

  function showCalendar() {
    const today = new Date();
    const selected = value
      ? fromIso(value)
      : calendarDate(today.getFullYear(), today.getMonth(), today.getDate());
    focusDay.current = true;
    setActiveDay(toIso(selected) < minimum ? fromIso(minimum) : selected);
  }

  function updateInput(nextText: string) {
    const iso = parseInput(nextText);
    input.current?.setCustomValidity(validationMessage(nextText, iso, min));
    setDraft({ text: nextText, iso });
    onInput(iso);
  }

  function changeDay(date: Date, focus = false) {
    if (date.getUTCFullYear() > 9999) return;
    focusDay.current = focus;
    setActiveDay(
      date.getUTCFullYear() < 1 || toIso(date) < minimum
        ? fromIso(minimum)
        : date,
    );
  }

  function chooseDate(iso: string) {
    updateInput(swissInput(iso));
    closeCalendar();
  }

  function moveSelection(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
    const next = moveDay(date, event.key, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    changeDay(next, true);
  }

  const year = activeDay?.getUTCFullYear() ?? 0;
  const month = activeDay?.getUTCMonth() ?? 0;
  const firstDay = calendarDate(year, month, 1);
  const blankDays = mondayIndex(firstDay);
  const lastDay = calendarDate(year, month + 1, 0).getUTCDate();
  const previousMonth = calendarDate(year, month, 0);
  const weekCount = Math.ceil((blankDays + lastDay) / 7);

  return (
    <div
      className="contact-date"
      ref={field}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setActiveDay(null);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        closeCalendar();
      }}
    >
      <label
        className="cform__field cform__field--floating contact-date__label"
        htmlFor={id}
      >
        <input
          ref={input}
          id={id}
          type="text"
          value={text}
          placeholder="TT.MM.JJJJ"
          aria-describedby={hintId}
          onChange={(event) => updateInput(event.currentTarget.value)}
          onBlur={() => {
            if (value) setDraft({ text: swissInput(value), iso: value });
          }}
          onKeyDown={(event) => {
            if (event.altKey && event.key === "ArrowDown") {
              event.preventDefault();
              showCalendar();
            }
          }}
          maxLength={10}
          required={required}
        />
        <span>
          {label}
          {!required && <small> (optional)</small>}
        </span>
      </label>
      <span id={hintId} className="visually-hidden">
        Format TT.MM.JJJJ
      </span>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        ref={trigger}
        className="contact-date__toggle"
        aria-label={`Kalender öffnen: ${label}`}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        onClick={open ? closeCalendar : showCalendar}
      >
        <span className="contact-date__icon" aria-hidden="true" />
      </button>

      {activeDay && (
        <div
          id={panelId}
          className="contact-date__calendar"
          role="dialog"
          aria-label={`Datum auswählen: ${label}`}
        >
          <div className="contact-date__header">
            <button
              type="button"
              aria-label="Vorheriger Monat"
              disabled={
                (year === 1 && month === 0) || toIso(previousMonth) < minimum
              }
              onClick={() => changeDay(monthShift(activeDay, -1))}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <span id={headingId} aria-live="polite">
              {swissMonth.format(activeDay)}
            </span>
            <button
              type="button"
              aria-label="Nächster Monat"
              disabled={year === 9999 && month === 11}
              onClick={() => changeDay(monthShift(activeDay, 1))}
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>
          <table role="grid" aria-labelledby={headingId}>
            <thead>
              <tr>
                {weekdays.map(([short, full]) => (
                  <th scope="col" abbr={full} key={short}>
                    {short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: weekCount }, (_, week) => (
                <tr key={week}>
                  {Array.from({ length: 7 }, (_, weekday) => {
                    const day = week * 7 + weekday - blankDays + 1;
                    if (day < 1 || day > lastDay) return <td key={weekday} />;
                    const date = calendarDate(year, month, day);
                    const iso = toIso(date);
                    const active = day === activeDay.getUTCDate();
                    return (
                      <td key={weekday} aria-selected={value === iso}>
                        <button
                          type="button"
                          ref={active ? activeButton : undefined}
                          tabIndex={active ? 0 : -1}
                          aria-label={swissFullDate.format(date)}
                          onKeyDown={(event) => moveSelection(event, date)}
                          onClick={() => chooseDate(iso)}
                          disabled={iso < minimum}
                        >
                          {day}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!required && value && (
            <button
              type="button"
              className="contact-date__clear"
              onClick={() => chooseDate("")}
            >
              Datum löschen
            </button>
          )}
        </div>
      )}
    </div>
  );
}
