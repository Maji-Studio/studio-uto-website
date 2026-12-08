"use client";

import Script from "next/script";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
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

export default function ContactForm({ siteKey }: { siteKey: string }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: Turnstile; id: string }>(null);
  const submitting = useRef(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [challengeFailed, setChallengeFailed] = useState(false);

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
      if (response.ok) form.reset();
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
      {contactInputFields.map((field) => (
        <p className="field" key={field.name}>
          <input
            className="field__input"
            id={`f-${field.name}`}
            name={field.name}
            placeholder=" "
            required={field.required}
            maxLength={field.limit}
            type={field.type}
            autoComplete={field.autoComplete}
          />
          <label className="field__label" htmlFor={`f-${field.name}`}>
            {field.label}{" "}
            {field.required && (
              <span className="field__req" aria-hidden="true">
                *
              </span>
            )}
          </label>
        </p>
      ))}

      <p className="field field--area">
        <textarea
          className="field__input field__textarea"
          id="f-nachricht"
          name="nachricht"
          rows={3}
          placeholder=" "
          maxLength={contactMessageField.limit}
          required
        />
        <label className="field__label" htmlFor="f-nachricht">
          Nachricht{" "}
          <span className="field__req" aria-hidden="true">
            *
          </span>
        </label>
      </p>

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
        data-label="Absenden"
        disabled={!token || pending}
      >
        {pending ? "Wird gesendet …" : "Absenden"}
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
