import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import ContactClock from "./ContactClock";
import {
  formatContactPicker,
  parseContactPicker,
} from "./contact-picker-value";
import "./ContactPicker.css";

type TimeInput = {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
};

type DateFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onInput: (value: string) => void;
  min: string;
  required?: boolean;
  time?: TimeInput;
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

type PickerDraft = ReturnType<typeof parseContactPicker> & { text: string };

function formattedDraft(date: string, time = ""): PickerDraft {
  return { text: formatContactPicker(date, time), date, time, error: "" };
}

function validationMessage(
  draft: PickerDraft,
  min: string,
  required: boolean,
  time: TimeInput | undefined,
) {
  if (draft.error) return draft.error;
  if (draft.date && draft.date < min)
    return `Das Datum muss am oder nach dem ${formatContactPicker(min)} liegen.`;
  if (required && draft.text && !draft.date) return "Bitte gib ein Datum an.";
  if (time?.required && draft.date && !draft.time)
    return "Bitte gib auch die Uhrzeit an.";
  return time?.error ?? "";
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
  min: minimum,
  required = false,
  time,
}: DateFieldProps) {
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const activeButton = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const clockValue = time?.value ?? "";
  const [draft, setDraft] = useState(() => formattedDraft(value, clockValue));
  const [calendarDay, setCalendarDay] = useState<Date | null>(null);
  const [clockOpen, setClockOpen] = useState(false);
  const [pendingTime, setPendingTime] = useState<string | null>(null);
  const activeDay =
    calendarDay && toIso(calendarDay) < minimum
      ? fromIso(minimum)
      : calendarDay;
  const current =
    draft.date === value && draft.time === clockValue
      ? draft
      : formattedDraft(value, clockValue);
  const error = validationMessage(current, minimum, required, time);
  const open = activeDay !== null;
  const panelId = `${id}-picker`;
  const headingId = `${panelId}-heading`;
  const hintId = `${id}-format`;
  const errorId = `${id}-hinweis`;
  const format = time ? "TT.MM.JJJJ, HH:MM" : "TT.MM.JJJJ";

  function updateInput(nextText: string) {
    const next = { text: nextText, ...parseContactPicker(nextText, !!time) };
    input.current?.setCustomValidity(
      validationMessage(next, minimum, required, time),
    );
    setDraft(next);
    onInput(next.date);
    time?.onChange(next.time);
  }

  function dismissPicker(confirmTime = false) {
    if (confirmTime && pendingTime !== null) {
      updateInput(formatContactPicker(value, pendingTime));
    }
    setCalendarDay(null);
    setPendingTime(null);
  }

  useEffect(() => {
    input.current?.setCustomValidity(error);
  }, [error]);

  useEffect(() => {
    const form = input.current?.form;
    const reset = () => {
      setDraft(formattedDraft(""));
      setCalendarDay(null);
      setPendingTime(null);
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  const confirmOutside = useEffectEvent(() => dismissPicker(true));

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !field.current?.contains(event.target)
      )
        confirmOutside();
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  useEffect(() => {
    if (activeDay && !clockOpen && focusDay.current) {
      activeButton.current?.focus();
      focusDay.current = false;
    }
  }, [activeDay, clockOpen]);

  function closeCalendar(confirmTime = false) {
    dismissPicker(confirmTime);
    trigger.current?.focus();
  }

  function showCalendar() {
    setClockOpen(false);
    focusDay.current = true;
    setCalendarDay(fromIso(value >= minimum ? value : minimum));
  }

  function showPicker() {
    showCalendar();
    if (time?.required && value >= minimum && !clockValue) setClockOpen(true);
  }

  function changeDay(date: Date, focus = false) {
    if (date.getUTCFullYear() > 9999) return;
    focusDay.current = focus;
    setCalendarDay(
      date.getUTCFullYear() < 1 || toIso(date) < minimum
        ? fromIso(minimum)
        : date,
    );
  }

  function chooseDate(iso: string) {
    updateInput(formatContactPicker(iso, clockValue));
    if (time) {
      setCalendarDay(fromIso(iso));
      setClockOpen(true);
      return;
    }
    closeCalendar();
  }

  function chooseTime(clock: string) {
    updateInput(formatContactPicker(value, clock));
    if (required && !value) {
      setPendingTime(null);
      showCalendar();
    } else {
      closeCalendar();
    }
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
      className="contact-picker"
      ref={field}
      onBlur={(event) => {
        if (
          open &&
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          dismissPicker(true);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        closeCalendar();
      }}
    >
      <label
        className="cform__field cform__field--floating contact-picker__label"
        htmlFor={id}
      >
        <input
          ref={input}
          id={id}
          type="text"
          value={
            pendingTime === null
              ? current.text
              : formatContactPicker(value, pendingTime)
          }
          placeholder={format}
          aria-invalid={time?.error ? true : undefined}
          aria-describedby={time?.error ? `${hintId} ${errorId}` : hintId}
          onChange={(event) => {
            if (open) dismissPicker();
            updateInput(event.currentTarget.value);
          }}
          onBlur={() => {
            if (!current.error) setDraft(formattedDraft(value, clockValue));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && pendingTime !== null) {
              event.preventDefault();
              chooseTime(pendingTime);
              return;
            }
            if (event.altKey && event.key === "ArrowDown") {
              event.preventDefault();
              showPicker();
            }
          }}
          maxLength={time ? 18 : 10}
          required={required}
        />
        <span>
          {label}
          {!required && <small> (optional)</small>}
        </span>
      </label>
      <span id={hintId} className="visually-hidden">
        Format {format}.
        {time && !required && " Eine Uhrzeit ohne Datum gilt am Starttag."}
      </span>
      <input type="hidden" name={name} value={value} />
      {time && <input type="hidden" name={`${name}Zeit`} value={clockValue} />}
      <button
        type="button"
        ref={trigger}
        className="contact-picker__toggle"
        aria-label={
          time
            ? `Datum und Uhrzeit auswählen: ${label}`
            : `Kalender öffnen: ${label}`
        }
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        onClick={open ? () => closeCalendar(true) : showPicker}
      >
        <svg
          className="contact-picker__icon"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <rect x="2.25" y="3.5" width="11.5" height="10.5" rx="1.5" />
          <path d="M2.25 7h11.5M5 2v3M11 2v3" />
        </svg>
      </button>

      {activeDay && (
        <div
          id={panelId}
          className="contact-picker__panel"
          role="dialog"
          aria-label={`${time ? "Datum und Uhrzeit" : "Datum"} auswählen: ${label}`}
        >
          {time && (
            <div
              className="contact-picker__steps"
              role="group"
              aria-label="Auswahl"
            >
              <button
                type="button"
                aria-pressed={!clockOpen}
                onClick={showCalendar}
              >
                Datum
              </button>
              <button
                type="button"
                aria-pressed={clockOpen}
                onClick={() => setClockOpen(true)}
              >
                Uhrzeit
              </button>
            </div>
          )}
          {clockOpen && time ? (
            <>
              {!required && !value && (
                <p className="contact-picker__hint">
                  Eine Uhrzeit ohne Datum gilt am Starttag.
                </p>
              )}
              <ContactClock
                value={pendingTime ?? clockValue}
                onSelect={setPendingTime}
                onChoose={chooseTime}
              />
              {!time.required && value && (
                <button
                  type="button"
                  className="contact-picker__clear"
                  onClick={() => chooseTime("")}
                >
                  Ohne Uhrzeit übernehmen
                </button>
              )}
            </>
          ) : (
            <div className="contact-date__calendar">
              <div className="contact-date__header">
                <button
                  type="button"
                  aria-label="Vorheriger Monat"
                  disabled={
                    (year === 1 && month === 0) ||
                    toIso(previousMonth) < minimum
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
                        if (day < 1 || day > lastDay)
                          return <td key={weekday} />;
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
            </div>
          )}
          {!required && current.text && (
            <button
              type="button"
              className="contact-picker__clear"
              onClick={() => {
                updateInput("");
                closeCalendar();
              }}
            >
              {time ? "Angabe löschen" : "Datum löschen"}
            </button>
          )}
        </div>
      )}
      {time?.error && (
        <small className="cform__time-error" id={errorId}>
          {time.error}
        </small>
      )}
    </div>
  );
}
