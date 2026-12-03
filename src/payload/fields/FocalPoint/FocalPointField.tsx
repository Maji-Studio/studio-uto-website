"use client";

import type { TextFieldClientProps } from "payload";
import {
  FieldDescription,
  FieldError,
  useConfig,
  useField,
  useFormFields,
} from "@payloadcms/ui";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import {
  CENTER,
  type FocalPoint,
  formatFocalPoint,
  isStoredFocalPoint,
  moveFocalPoint,
  parseFocalPoint,
} from "./focalPoint";
import "./FocalPointField.css";

type MediaPreview = { url: string; width: number; height: number };

type MediaDoc = {
  url?: string | null;
  width?: number | null;
  height?: number | null;
  variants?: Record<
    string,
    { url?: string | null; width?: number | null } | null | undefined
  > | null;
};

function toPreview(doc: MediaDoc | null | undefined): MediaPreview | null {
  if (!doc?.width || !doc.height) return null;
  const url = doc.variants?.md?.url ?? doc.variants?.lg?.url ?? doc.url;
  return url ? { url, width: doc.width, height: doc.height } : null;
}

/** The media document chosen in the sibling `image` field of the same row. */
function useSiblingImage(path: string, sibling: string): MediaPreview | null {
  const imagePath = path.replace(/[^.]+$/, sibling);
  const value = useFormFields(([fields]) => fields[imagePath]?.value) as
    | number
    | string
    | MediaDoc
    | null
    | undefined;
  const {
    config: { serverURL, routes },
  } = useConfig();
  const id = value && typeof value !== "object" ? value : null;
  const [fetched, setFetched] = useState<{
    id: number | string;
    preview: MediaPreview | null;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`${serverURL ?? ""}${routes.api}/media/${id}?depth=0`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((doc: MediaDoc | null) =>
        setFetched({ id, preview: toPreview(doc) }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setFetched({ id, preview: null });
      });
    return () => controller.abort();
  }, [id, serverURL, routes.api]);

  if (value && typeof value === "object") return toPreview(value);
  return id && fetched?.id === id ? fetched.preview : null;
}

/** A percentage field that may be empty while the editor types a new value. */
function AxisInput({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        min={0}
        max={100}
        inputMode="numeric"
        value={draft ?? value}
        disabled={disabled}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          if (raw !== "" && Number.isFinite(Number(raw))) onCommit(Number(raw));
        }}
        onBlur={() => setDraft(null)}
      />
      <span aria-hidden>%</span>
    </label>
  );
}

const PREVIEWS = [
  { label: "3:2", ratio: "3 / 2" },
  { label: "1:1", ratio: "1 / 1" },
];

export function FocalPointField({
  field,
  path: propPath,
  readOnly,
}: TextFieldClientProps) {
  // The path prop goes stale when rows move; the hook resolves the live one.
  const { value, setValue, showError, disabled, path } = useField<string>({
    potentiallyStalePath: propPath,
  });
  const locked = disabled || Boolean(readOnly);
  const image = useSiblingImage(path, "image");
  const surface = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const descriptionId = useId();

  const stored =
    value && isStoredFocalPoint(value) ? parseFocalPoint(value) : null;
  const unreadable = Boolean(value) && !stored;
  const point = parseFocalPoint(value) ?? CENTER;
  const position = formatFocalPoint(point);

  const set = (next: FocalPoint | null) => {
    if (locked) return;
    setValue(next ? formatFocalPoint(next) : null);
  };

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = surface.current?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    set({
      x: ((event.clientX - box.left) / box.width) * 100,
      y: ((event.clientY - box.top) / box.height) * 100,
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = moveFocalPoint(point, event.key, event.shiftKey ? 10 : 1);
    if (!next) return;
    event.preventDefault();
    set(next);
  };

  const label =
    typeof field.label === "string" ? field.label : "Bildausschnitt";

  return (
    <fieldset className="field-type focal-point">
      <legend className="field-label">{label}</legend>
      <FieldError path={path} showError={showError} />

      {image ? (
        <div className="focal-point__body">
          <div
            ref={surface}
            className="focal-point__surface"
            style={{
              aspectRatio: `${image.width} / ${image.height}`,
              maxWidth: `min(480px, ${Math.round((340 * image.width) / image.height)}px)`,
            }}
            role="group"
            tabIndex={locked ? -1 : 0}
            aria-label={`Fokuspunkt ${point.x} % von links, ${point.y} % von oben`}
            aria-describedby={descriptionId}
            onKeyDown={onKeyDown}
            onPointerDown={(event) => {
              if (locked) return;
              dragging.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              fromPointer(event);
            }}
            onPointerMove={(event) => dragging.current && fromPointer(event)}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
            <img src={image.url} alt="" draggable={false} />
            <span
              className="focal-point__marker"
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
              data-unset={stored ? undefined : ""}
              aria-hidden
            />
          </div>

          <div className="focal-point__previews" aria-hidden>
            {PREVIEWS.map(({ label, ratio }) => (
              <figure key={label}>
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                <img
                  src={image.url}
                  alt=""
                  style={{ aspectRatio: ratio, objectPosition: position }}
                />
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : (
        <p className="focal-point__empty">
          Wähle oben ein Bild, dann kannst du hier den Ausschnitt setzen.
        </p>
      )}

      <div className="focal-point__inputs">
        <AxisInput
          label="Von links"
          value={point.x}
          disabled={locked}
          onCommit={(x) => set({ ...point, x })}
        />
        <AxisInput
          label="Von oben"
          value={point.y}
          disabled={locked}
          onCommit={(y) => set({ ...point, y })}
        />
        {stored || unreadable ? (
          <button
            type="button"
            className="focal-point__reset"
            disabled={locked}
            onClick={() => set(null)}
          >
            Mitte verwenden
          </button>
        ) : null}
      </div>

      <div id={descriptionId}>
        <FieldDescription
          path={path}
          description={
            unreadable
              ? `Gespeicherter Wert «${value}» ist kein Prozentwert. Setze den Punkt neu.`
              : "Klicke ins Bild oder nutze die Pfeiltasten (mit Shift in 10er-Schritten). Dieser Punkt bleibt beim Zuschneiden im Bild."
          }
        />
      </div>
    </fieldset>
  );
}
