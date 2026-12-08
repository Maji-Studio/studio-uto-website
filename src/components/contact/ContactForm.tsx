"use client";

import Script from "next/script";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
  contactBillingFields,
  contactDateOptions,
  contactDurationOptions,
  contactEmail,
  contactInputFields,
  contactMessageField,
  contactSubmitPath,
  contactTurnstileAction,
} from "@/lib/contact";
import "./ContactForm.css";

type Turnstile = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      language: string;
      size: "compact";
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

type DateMode = (typeof contactDateOptions)[number]["value"];
type TextField =
  | (typeof contactInputFields)[number]
  | (typeof contactBillingFields)[number];

function ContactField({ field }: { field: TextField }) {
  return (
    <label className="cform__field" data-field={field.name}>
      <span>
        {field.label}
        {!field.required && <small> (optional)</small>}
      </span>
      <input
        name={field.name}
        required={field.required}
        maxLength={field.limit}
        type={field.type}
        autoComplete={field.autoComplete}
      />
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
  const [startDate, setStartDate] = useState("");
  const [duration, setDuration] = useState("");
  const [showAlternative, setShowAlternative] = useState(false);
  const [alternativeStart, setAlternativeStart] = useState("");

  useEffect(() => {
    const api = (window as Window & { turnstile?: Turnstile }).turnstile;
    if (!scriptLoaded || !api || !container.current) return;
    const id = api.render(container.current, {
      sitekey: siteKey,
      action: contactTurnstileAction,
      language: "de",
      size: "compact",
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
        setDuration("");
        setShowAlternative(false);
        setAlternativeStart("");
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
      <fieldset className="cform__section" disabled={pending}>
        <legend>Wann passt es dir?</legend>
        <div className="cform__options">
          {contactDateOptions.map(({ value, label }) => (
            <label key={value}>
              <input
                type="radio"
                name="terminart"
                value={value}
                checked={dateMode === value}
                onChange={() => {
                  setDateMode(value);
                  setShowAlternative(false);
                  setAlternativeStart("");
                }}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div hidden={dateMode === "offen"}>
          <fieldset
            className="cform__details"
            disabled={dateMode === "offen"}
            aria-label="Termindaten"
          >
            <div className="cform__columns">
              <label className="cform__field">
                <span>{dateMode === "flexibel" ? "Frühestens" : "Beginn"}</span>
                <input
                  type="date"
                  name="terminVon"
                  value={startDate}
                  onChange={(event) => setStartDate(event.currentTarget.value)}
                  required
                />
              </label>
              <label className="cform__field">
                <span>
                  {dateMode === "flexibel" ? (
                    "Spätestens"
                  ) : (
                    <>
                      Bis <small>(optional)</small>
                    </>
                  )}
                </span>
                <input
                  type="date"
                  name="terminBis"
                  min={startDate || undefined}
                  required={dateMode === "flexibel"}
                />
              </label>
            </div>

            {dateMode === "konkret" && (
              <button
                className="cform__alternative"
                type="button"
                aria-expanded={showAlternative}
                onClick={() => {
                  setShowAlternative(!showAlternative);
                  setAlternativeStart("");
                }}
              >
                {showAlternative
                  ? "Alternativtermin entfernen"
                  : "Alternativtermin hinzufügen"}
              </button>
            )}

            {dateMode === "konkret" && showAlternative && (
              <div className="cform__columns">
                <label className="cform__field">
                  <span>Alternativer Beginn</span>
                  <input
                    type="date"
                    name="alternativVon"
                    value={alternativeStart}
                    onChange={(event) =>
                      setAlternativeStart(event.currentTarget.value)
                    }
                    required
                  />
                </label>
                <label className="cform__field">
                  <span>
                    Alternativ bis <small>(optional)</small>
                  </span>
                  <input
                    type="date"
                    name="alternativBis"
                    min={alternativeStart || undefined}
                  />
                </label>
              </div>
            )}

            {dateMode === "flexibel" && (
              <>
                <label className="cform__field">
                  <span>Wie lange brauchst du das Studio?</span>
                  <select
                    name="mietdauer"
                    value={duration}
                    onChange={(event) => setDuration(event.currentTarget.value)}
                    required
                  >
                    <option value="">Bitte wählen</option>
                    {contactDurationOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {duration === "mehrere-tage" && (
                  <label className="cform__field">
                    <span>Wie viele Tage am Stück?</span>
                    <input
                      type="number"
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

      <label className="cform__field">
        <span>
          {contactMessageField.label} <small>(optional)</small>
        </span>
        <textarea
          name={contactMessageField.name}
          rows={2}
          maxLength={contactMessageField.limit}
          disabled={pending}
        />
      </label>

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
        data-label="Anfrage senden"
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
