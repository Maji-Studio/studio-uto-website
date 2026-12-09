"use client";

import Script from "next/script";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type SubmitEvent,
} from "react";
import {
  contactBillingFields,
  contactDateOptions,
  contactEmail,
  contactHairMakeupRoom,
  contactInputFields,
  contactMessageField,
  contactMinBookingDate,
  contactSingleDayDurationOptions,
  contactSingleDayRate,
  contactSubmitPath,
  contactTimeMinutes,
  contactTurnstileAction,
  contactWholeDayRate,
} from "@/lib/contact";
import ContactDateField from "./ContactDateField";
import ContactDurationField from "./ContactDurationField";
import "./ContactForm.css";

type Turnstile = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      language: string;
      size: "compact";
      theme: "dark";
      appearance: "interaction-only";
      "response-field": false;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  reset: (widget: string) => void;
  remove: (widget: string) => void;
};

const scriptUnavailable =
  "Die Sicherheitsprüfung konnte nicht geladen werden. Du kannst uns direkt per E-Mail schreiben.";
const sendUnavailable =
  "Der Versand konnte nicht bestätigt werden. Bitte versuche es erneut oder schreib uns direkt per E-Mail.";
const roomLabelLastSpace = contactHairMakeupRoom.label.lastIndexOf(" ");
const roomLabelStart = contactHairMakeupRoom.label.slice(0, roomLabelLastSpace);
const roomLabelEnd = contactHairMakeupRoom.label.slice(roomLabelLastSpace + 1);

type DateMode = (typeof contactDateOptions)[number]["value"];
type TextField =
  | (typeof contactInputFields)[number]
  | (typeof contactBillingFields)[number];
type BookingTimes = { start: string; end: string };

const emptyTimes: BookingTimes = { start: "", end: "" };
const endTimeError = "Die Endzeit muss nach der Startzeit liegen.";

function isSingleDay(start: string, end: string) {
  return start !== "" && (end === "" || end === start);
}

function sameDayMinutes(start: string, end: string, times: BookingTimes) {
  if (!isSingleDay(start, end)) return null;
  const from = contactTimeMinutes(times.start);
  const to = contactTimeMinutes(times.end);
  return from === null || to === null ? null : to - from;
}

function estimatedRate(start: string, end: string, minutes: number | null) {
  if (start && end > start) {
    const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
    return contactWholeDayRate(days);
  }
  return minutes !== null && minutes > 0 ? contactSingleDayRate(minutes) : "";
}

function ContactDateTimeField({
  time,
  ...date
}: ComponentProps<typeof ContactDateField> & {
  time?: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
  };
}) {
  const input = useRef<HTMLInputElement>(null);
  const error = time?.error;
  const timeId = `${date.id}-zeit`;
  const errorId = `${timeId}-hinweis`;

  useEffect(() => {
    input.current?.setCustomValidity(error ?? "");
  }, [error]);

  return (
    <div className={time ? "cform__date-time" : undefined}>
      <ContactDateField {...date} />
      {time && (
        <div>
          <label
            className="cform__field cform__field--floating cform__time"
            htmlFor={timeId}
          >
            <input
              ref={input}
              id={timeId}
              name={`${date.name}Zeit`}
              type="time"
              value={time.value}
              aria-label={time.label}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onInput={(event) => time.onChange(event.currentTarget.value)}
            />
            <span>
              Uhrzeit <small>(optional)</small>
            </span>
          </label>
          {error && (
            <small className="cform__time-error" id={errorId}>
              {error}
            </small>
          )}
        </div>
      )}
    </div>
  );
}

function DurationEstimate({ rate }: { rate: string }) {
  return (
    <p className="cform__duration-estimate" role="status">
      Voraussichtliche Mietdauer · {rate}
    </p>
  );
}

function ContactField({ field }: { field: TextField }) {
  const id = `contact-${field.name}`;
  return (
    <label
      className="cform__field cform__field--floating"
      data-field={field.name}
      htmlFor={id}
    >
      <input
        id={id}
        name={field.name}
        placeholder=" "
        required={field.required}
        maxLength={field.limit}
        type={field.type}
        autoComplete={field.autoComplete}
      />
      <span>
        {field.label}
        {!field.required && <small> (optional)</small>}
      </span>
    </label>
  );
}

export default function ContactForm({ siteKey }: { siteKey: string }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: Turnstile; id: string }>(null);
  const submitting = useRef(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [challengeFailed, setChallengeFailed] = useState(false);
  const [dateMode, setDateMode] = useState<DateMode>("offen");
  const [minimumDate, setMinimumDate] = useState(contactMinBookingDate);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [duration, setDuration] = useState("");
  const [singleDayDuration, setSingleDayDuration] = useState("");
  const [exactTimes, setExactTimes] = useState(emptyTimes);
  const [showAlternative, setShowAlternative] = useState(false);
  const [alternativeStart, setAlternativeStart] = useState("");
  const [alternativeEnd, setAlternativeEnd] = useState("");
  const [alternativeDuration, setAlternativeDuration] = useState("");
  const [alternativeTimes, setAlternativeTimes] = useState(emptyTimes);
  const [roomInfoOpen, setRoomInfoOpen] = useState(false);
  const exactDates = dateMode === "konkret";
  const validStart = startDate >= minimumDate ? startDate : "";
  const validAlternativeStart =
    alternativeStart >= minimumDate ? alternativeStart : "";
  const exactMinutes = sameDayMinutes(validStart, endDate, exactTimes);
  const alternativeMinutes = sameDayMinutes(
    validAlternativeStart,
    alternativeEnd,
    alternativeTimes,
  );
  const exactRate = estimatedRate(validStart, endDate, exactMinutes);
  const alternativeRate = estimatedRate(
    validAlternativeStart,
    alternativeEnd,
    alternativeMinutes,
  );

  useEffect(() => {
    function refreshMinimumDate() {
      setMinimumDate(contactMinBookingDate());
    }
    const timer = window.setInterval(refreshMinimumDate, 60_000);
    document.addEventListener("visibilitychange", refreshMinimumDate);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshMinimumDate);
    };
  }, []);

  useEffect(() => {
    if (!roomInfoOpen) return;
    function dismissRoomInfo(event: KeyboardEvent) {
      if (event.key === "Escape") setRoomInfoOpen(false);
    }
    document.addEventListener("keydown", dismissRoomInfo);
    return () => document.removeEventListener("keydown", dismissRoomInfo);
  }, [roomInfoOpen]);

  useEffect(() => {
    const api = (window as Window & { turnstile?: Turnstile }).turnstile;
    if (!scriptLoaded || !api || !container.current) return;
    const id = api.render(container.current, {
      sitekey: siteKey,
      action: contactTurnstileAction,
      language: "de",
      size: "compact",
      theme: "dark",
      appearance: "interaction-only",
      "response-field": false,
      callback: (verifiedToken) => {
        setToken(verifiedToken);
        setChallengeFailed(false);
      },
      "expired-callback": () => setToken(""),
      "error-callback": () => {
        setToken("");
        setChallengeFailed(true);
      },
    });
    widget.current = { api, id };
    return () => {
      api.remove(id);
      widget.current = null;
    };
  }, [scriptLoaded, siteKey]);

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || submitting.current) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    submitting.current = true;
    setPending(true);
    setStatus("");

    try {
      const response = await fetch(contactSubmitPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, turnstileToken: token }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      setStatus(
        typeof result.message === "string" ? result.message : sendUnavailable,
      );
      if (response.ok) {
        form.reset();
        setDateMode("offen");
        setStartDate("");
        setEndDate("");
        setDuration("");
        setSingleDayDuration("");
        setExactTimes(emptyTimes);
        setShowAlternative(false);
        setAlternativeStart("");
        setAlternativeEnd("");
        setAlternativeDuration("");
        setAlternativeTimes(emptyTimes);
        setRoomInfoOpen(false);
      }
    } catch {
      setStatus(sendUnavailable);
    } finally {
      setToken("");
      submitting.current = false;
      setPending(false);
      if (widget.current) widget.current.api.reset(widget.current.id);
    }
  }

  return (
    <form
      className="cform"
      action={contactSubmitPath}
      method="post"
      onSubmit={send}
    >
      <fieldset
        className="cform__section"
        aria-labelledby="contact-terminart-legend"
        disabled={pending}
      >
        <legend id="contact-terminart-legend">Wann passt es dir?</legend>
        <div className="cform__options">
          {contactDateOptions.map(({ value, label }) => (
            <label
              key={value}
              className="cform__option"
              htmlFor={`contact-terminart-${value}`}
            >
              <input
                type="radio"
                id={`contact-terminart-${value}`}
                name="terminart"
                value={value}
                checked={dateMode === value}
                onChange={() => {
                  setDateMode(value);
                  setShowAlternative(false);
                  setAlternativeStart("");
                  setAlternativeEnd("");
                  setAlternativeDuration("");
                  setAlternativeTimes(emptyTimes);
                }}
              />
              {label}
            </label>
          ))}
        </div>

        <div hidden={dateMode === "offen"}>
          <fieldset
            className="cform__details"
            disabled={dateMode === "offen"}
            aria-label="Termindaten"
          >
            <div
              className={`cform__columns cform__date-columns${exactDates ? " cform__date-columns--timed" : ""}`}
            >
              <ContactDateTimeField
                id="contact-termin-von"
                name="terminVon"
                label={exactDates ? "Beginn" : "Frühestens"}
                value={startDate}
                onInput={setStartDate}
                min={minimumDate}
                required
                time={
                  exactDates
                    ? {
                        label: "Uhrzeit Beginn (optional)",
                        value: exactTimes.start,
                        onChange: (start) =>
                          setExactTimes((times) => ({ ...times, start })),
                      }
                    : undefined
                }
              />
              <ContactDateTimeField
                id="contact-termin-bis"
                name="terminBis"
                label={exactDates ? "Bis" : "Spätestens"}
                value={endDate}
                onInput={setEndDate}
                min={validStart || minimumDate}
                required={!exactDates && dateMode === "flexibel"}
                time={
                  exactDates
                    ? {
                        label: "Uhrzeit Ende (optional)",
                        value: exactTimes.end,
                        onChange: (end) =>
                          setExactTimes((times) => ({ ...times, end })),
                        error:
                          exactMinutes !== null && exactMinutes <= 0
                            ? endTimeError
                            : undefined,
                      }
                    : undefined
                }
              />
            </div>

            {exactDates &&
              isSingleDay(validStart, endDate) &&
              exactMinutes === null && (
                <ContactDurationField
                  value={singleDayDuration}
                  onChange={setSingleDayDuration}
                  options={contactSingleDayDurationOptions}
                  disabled={pending}
                />
              )}
            {exactDates && exactRate && <DurationEstimate rate={exactRate} />}

            {exactDates && (
              <button
                className="cform__alternative"
                type="button"
                aria-expanded={showAlternative}
                onClick={() => {
                  setShowAlternative(!showAlternative);
                  setAlternativeStart("");
                  setAlternativeEnd("");
                  setAlternativeDuration("");
                  setAlternativeTimes(emptyTimes);
                }}
              >
                {showAlternative
                  ? "Alternativtermin entfernen"
                  : "Alternativtermin hinzufügen"}
              </button>
            )}

            {exactDates && showAlternative && (
              <>
                <div className="cform__columns cform__date-columns cform__date-columns--timed">
                  <ContactDateTimeField
                    id="contact-alternativ-von"
                    name="alternativVon"
                    label="Alternativer Beginn"
                    value={alternativeStart}
                    onInput={setAlternativeStart}
                    min={minimumDate}
                    required
                    time={{
                      label: "Uhrzeit alternativer Beginn (optional)",
                      value: alternativeTimes.start,
                      onChange: (start) =>
                        setAlternativeTimes((times) => ({ ...times, start })),
                    }}
                  />
                  <ContactDateTimeField
                    id="contact-alternativ-bis"
                    name="alternativBis"
                    label="Alternativ bis"
                    value={alternativeEnd}
                    onInput={setAlternativeEnd}
                    min={validAlternativeStart || minimumDate}
                    time={{
                      label: "Uhrzeit alternatives Ende (optional)",
                      value: alternativeTimes.end,
                      onChange: (end) =>
                        setAlternativeTimes((times) => ({ ...times, end })),
                      error:
                        alternativeMinutes !== null && alternativeMinutes <= 0
                          ? endTimeError
                          : undefined,
                    }}
                  />
                </div>
                {isSingleDay(validAlternativeStart, alternativeEnd) &&
                  alternativeMinutes === null && (
                    <ContactDurationField
                      id="contact-alternativ-mietdauer"
                      name="alternativMietdauer"
                      label="Mietdauer am Alternativtermin"
                      value={alternativeDuration}
                      onChange={setAlternativeDuration}
                      options={contactSingleDayDurationOptions}
                      disabled={pending}
                    />
                  )}
                {alternativeRate && <DurationEstimate rate={alternativeRate} />}
              </>
            )}

            {dateMode === "flexibel" && (
              <>
                <ContactDurationField
                  value={duration}
                  onChange={setDuration}
                  disabled={pending}
                />
                {duration === "mehrere-tage" && (
                  <label
                    className="cform__field cform__field--days"
                    htmlFor="contact-anzahl-tage"
                  >
                    <span>Wie viele Tage am Stück?</span>
                    <input
                      id="contact-anzahl-tage"
                      type="number"
                      inputMode="numeric"
                      name="anzahlTage"
                      min={3}
                      max={365}
                      step={1}
                      required
                    />
                  </label>
                )}
              </>
            )}
          </fieldset>
        </div>
      </fieldset>

      <fieldset className="cform__section cform__columns" disabled={pending}>
        <legend>Kontakt</legend>
        {contactInputFields.map((field) => (
          <ContactField key={field.name} field={field} />
        ))}
      </fieldset>

      <fieldset className="cform__section cform__billing" disabled={pending}>
        <legend>Rechnungsanschrift</legend>
        {contactBillingFields.map((field) => (
          <ContactField key={field.name} field={field} />
        ))}
      </fieldset>

      <label
        className="cform__field cform__field--floating"
        htmlFor="contact-nachricht"
      >
        <textarea
          id="contact-nachricht"
          name={contactMessageField.name}
          rows={4}
          placeholder=" "
          required={contactMessageField.required}
          maxLength={contactMessageField.limit}
          disabled={pending}
          onInput={({ currentTarget }) => {
            currentTarget.setCustomValidity(
              currentTarget.value && !currentTarget.value.trim()
                ? "Bitte beschreibe deine Anfrage."
                : "",
            );
          }}
        />
        <span>{contactMessageField.label}</span>
      </label>

      <div className="cform__room">
        <input
          id="contact-hair-makeup-room"
          type="checkbox"
          name={contactHairMakeupRoom.name}
          value={contactHairMakeupRoom.value}
          disabled={pending}
        />
        <div className="cform__room-text">
          <label
            className="cform__room-option"
            htmlFor="contact-hair-makeup-room"
          >
            {roomLabelStart}
          </label>{" "}
          <span className="cform__room-tail">
            <label
              className="cform__room-option"
              htmlFor="contact-hair-makeup-room"
            >
              {roomLabelEnd}
            </label>{" "}
            <span
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setRoomInfoOpen(true);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== "touch") setRoomInfoOpen(false);
              }}
            >
              <button
                className="cform__room-info"
                type="button"
                aria-label="Info zum Hair and Makeup Room"
                aria-describedby="contact-makeup-info"
                disabled={pending}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) {
                    setRoomInfoOpen(true);
                  }
                }}
                onBlur={() => setRoomInfoOpen(false)}
                onClick={(event) => {
                  event.currentTarget.focus();
                  setRoomInfoOpen(true);
                }}
              />
              <span
                className="cform__room-tooltip"
                id="contact-makeup-info"
                role="tooltip"
                hidden={!roomInfoOpen}
              >
                Unser Sitzungszimmer kann als separater Raum für Haare und
                Make-up zusätzlich zum Studio gemietet werden.
              </span>
            </span>
          </span>
        </div>
      </div>

      <div className="hp" aria-hidden="true">
        <label htmlFor="f-website">Website</label>
        <input
          id="f-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="cform__challenge" ref={container} />
      <button
        className="cform__submit"
        type="submit"
        disabled={!token || pending}
      >
        {pending ? "Wird gesendet …" : "Anfrage senden"}
      </button>
      <p className="cform__status" role="status">
        {challengeFailed
          ? scriptUnavailable
          : status || (!token && !pending ? "Sicherheitsprüfung läuft …" : "")}
      </p>
      <a className="cform__email" href={`mailto:${contactEmail}`}>
        {contactEmail}
      </a>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setScriptLoaded(true)}
        onError={() => setChallengeFailed(true)}
      />
    </form>
  );
}
