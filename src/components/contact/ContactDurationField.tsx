import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { contactDurationOptions } from "@/lib/contact";
import "./ContactDurationField.css";

export default function ContactDurationField({
  value,
  onChange,
  disabled,
  id = "contact-mietdauer",
  name = "mietdauer",
  label = "Wie lange brauchst du das Studio?",
  options = contactDurationOptions,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  label?: string;
  options?: readonly { value: string; label: string }[];
}) {
  const labelId = `${id}-label`;
  const listId = `${id}-optionen`;
  const errorId = `${id}-hinweis`;
  const choices = [{ value: "", label: "Bitte wählen" }, ...options];
  const lastIndex = choices.length - 1;
  const controlRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const search = useRef({ text: "", time: 0 });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showError, setShowError] = useState(false);
  const selectedIndex = Math.max(
    0,
    choices.findIndex((option) => option.value === value),
  );
  const open = activeIndex !== null && !disabled;

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !controlRef.current?.contains(event.target)
      ) {
        setActiveIndex(null);
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      document
        .getElementById(`${listId}-${activeIndex}`)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [open, activeIndex, listId]);

  function choose(index: number) {
    const next = choices[index].value;
    onChange(next);
    if (next) setShowError(false);
    setActiveIndex(null);
  }

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex(
          activeIndex === null
            ? selectedIndex
            : Math.max(0, Math.min(lastIndex, activeIndex + step)),
        );
        return;
      }
      case "Home":
      case "End":
        event.preventDefault();
        setActiveIndex(event.key === "Home" ? 0 : lastIndex);
        return;
      case "Escape":
        if (activeIndex !== null) {
          event.preventDefault();
          setActiveIndex(null);
        }
        return;
      case "Enter":
      case " ":
        if (activeIndex !== null) {
          event.preventDefault();
          choose(activeIndex);
        }
        return;
      case "Tab":
        if (activeIndex !== null) choose(activeIndex);
        return;
    }

    if (
      event.key.length !== 1 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const time = Date.now();
    const character = event.key.toLowerCase();
    const text =
      time - search.current.time < 600
        ? search.current.text + character
        : character;
    search.current = { text, time };
    const repeated = [...text].every((letter) => letter === character);
    const query = repeated ? character : text;
    const start = repeated ? (activeIndex ?? selectedIndex) + 1 : 0;
    for (let offset = 0; offset < choices.length; offset++) {
      const index = (start + offset) % choices.length;
      if (choices[index].label.toLowerCase().startsWith(query)) {
        setActiveIndex(index);
        return;
      }
    }
  }

  return (
    <div className="cform__field cform-duration">
      <label id={labelId} htmlFor={id}>
        {label}
      </label>
      <div className="cform-duration__control" ref={controlRef}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          className="cform-duration__trigger"
          aria-labelledby={labelId}
          aria-controls={listId}
          aria-expanded={open}
          aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
          aria-required="true"
          aria-invalid={showError && !value ? true : undefined}
          aria-describedby={showError && !value ? errorId : undefined}
          disabled={disabled}
          onClick={(event) => {
            event.currentTarget.focus();
            setActiveIndex(open ? null : selectedIndex);
          }}
          onKeyDown={handleKeys}
          onBlur={(event) => {
            if (
              event.relatedTarget &&
              !controlRef.current?.contains(event.relatedTarget)
            ) {
              setActiveIndex(null);
            }
          }}
        >
          {choices[selectedIndex].label}
        </button>
        <ul
          className="cform-duration__options"
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          hidden={!open}
        >
          {choices.map((option, index) => (
            <li
              id={`${listId}-${index}`}
              key={option.value}
              role="option"
              aria-selected={index === selectedIndex}
              data-active={index === activeIndex ? "" : undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                choose(index);
                triggerRef.current?.focus();
              }}
            >
              {option.label}
            </li>
          ))}
        </ul>
        <select
          className="cform-duration__value"
          name={name}
          required
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onInvalid={(event) => {
            event.preventDefault();
            setShowError(true);
            triggerRef.current?.focus();
          }}
        >
          {choices.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      {showError && !value && (
        <span className="cform-duration__error" id={errorId} role="alert">
          Bitte wähle eine Mietdauer.
        </span>
      )}
    </div>
  );
}
