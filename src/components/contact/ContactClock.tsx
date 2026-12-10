import { useEffect, useId, useRef, useState } from "react";
import { contactTimeMinutes } from "@/lib/contact";
import "./ContactPicker.css";

const minuteStep = 15;
const hours = Array.from({ length: 24 }, (_, hour) => hour);
const minutes = Array.from(
  { length: 60 / minuteStep },
  (_, index) => index * minuteStep,
);

function twoDigits(value: number) {
  return String(value).padStart(2, "0");
}

function clockValue(hour: number, minute: number) {
  return `${twoDigits(hour)}:${twoDigits(minute)}`;
}

function TimeOptions({
  label,
  values,
  value,
  onChange,
  focusOnOpen = false,
}: {
  label: string;
  values: readonly number[];
  value: number;
  onChange: (value: number) => void;
  focusOnOpen?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const nextIndex = values.findIndex((option) => option > value);
  const focusIndex =
    nextIndex === -1 ? values.length - 1 : Math.max(0, nextIndex - 1);
  const initialIndex = useRef(focusIndex);
  const labelId = useId();

  useEffect(() => {
    const options = list.current;
    const selected = options?.children.item(initialIndex.current);
    if (!(selected instanceof HTMLElement) || !options) return;
    options.scrollTop =
      selected.offsetTop - (options.clientHeight - selected.offsetHeight) / 2;
    if (focusOnOpen) selected.focus({ preventScroll: true });
  }, [focusOnOpen]);

  return (
    <div>
      <span id={labelId} className="contact-time__heading">
        {label}
      </span>
      <div
        ref={list}
        role="listbox"
        aria-labelledby={labelId}
        className="contact-time__options"
        onKeyDown={(event) => {
          let next: number;
          switch (event.key) {
            case "ArrowUp":
              next = Math.max(0, focusIndex - 1);
              break;
            case "ArrowDown":
              next = Math.min(values.length - 1, focusIndex + 1);
              break;
            case "Home":
              next = 0;
              break;
            case "End":
              next = values.length - 1;
              break;
            default:
              return;
          }
          event.preventDefault();
          if (values[next] !== value) onChange(values[next]);
          const option = event.currentTarget.children.item(next);
          if (option instanceof HTMLElement) option.focus();
        }}
      >
        {values.map((option, index) => (
          <button
            key={option}
            type="button"
            role="option"
            aria-selected={option === value}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(option)}
          >
            {twoDigits(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ContactClock({
  value,
  onChoose,
  onSelect,
}: {
  value: string;
  onChoose: (value: string) => void;
  onSelect: (value: string) => void;
}) {
  const [picker, setPicker] = useState(() => {
    const totalMinutes = contactTimeMinutes(value) ?? 9 * 60;
    return {
      hours: Math.floor(totalMinutes / 60),
      minutes: totalMinutes % 60,
    };
  });

  function select(hour: number, minute: number) {
    setPicker({ hours: hour, minutes: minute });
    onSelect(clockValue(hour, minute));
  }

  return (
    <>
      <div className="contact-time__columns">
        <TimeOptions
          label="Stunden"
          values={hours}
          value={picker.hours}
          onChange={(hour) => select(hour, picker.minutes)}
          focusOnOpen
        />
        <TimeOptions
          label="Minuten"
          values={minutes}
          value={picker.minutes}
          onChange={(minute) => select(picker.hours, minute)}
        />
      </div>
      <button
        type="button"
        className="contact-time__apply"
        onClick={() => onChoose(clockValue(picker.hours, picker.minutes))}
      >
        Zeit übernehmen
      </button>
    </>
  );
}
