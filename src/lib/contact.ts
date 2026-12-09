export const contactEmail = "contact@studio-uto.ch";
export const contactSubmitPath = "/kontakt/senden/";
export const contactTurnstileAction = "contact";
export const contactMessageField = {
  name: "nachricht",
  label: "Nachricht",
  limit: 4000,
  required: true,
} as const;
export const contactHairMakeupRoom = {
  name: "hairMakeupRoom",
  label: "Zusätzlichen Hair and Makeup Room dazumieten",
  value: "ja",
} as const;

export const contactInputFields = [
  {
    name: "name",
    label: "Name",
    limit: 120,
    required: true,
    type: "text",
    autoComplete: "name",
  },
  {
    name: "email",
    label: "E-Mail",
    limit: 254,
    required: true,
    type: "email",
    autoComplete: "email",
  },
  {
    name: "telefon",
    label: "Handynummer",
    limit: 60,
    required: false,
    type: "tel",
    autoComplete: "tel",
  },
] as const;

export const contactBillingFields = [
  {
    name: "firma",
    label: "Firma/Produktion",
    limit: 160,
    required: false,
    type: "text",
    autoComplete: "billing organization",
  },
  {
    name: "strasse",
    label: "Strasse",
    limit: 160,
    required: true,
    type: "text",
    autoComplete: "off",
  },
  {
    name: "hausnummer",
    label: "Hausnummer",
    limit: 24,
    required: true,
    type: "text",
    autoComplete: "off",
  },
  {
    name: "plz",
    label: "Postleitzahl",
    limit: 20,
    required: true,
    type: "text",
    autoComplete: "billing postal-code",
  },
  {
    name: "ort",
    label: "Stadt",
    limit: 120,
    required: true,
    type: "text",
    autoComplete: "billing address-level2",
  },
] as const;

export const contactDateOptions = [
  { value: "konkret", label: "Konkreter Termin" },
  { value: "flexibel", label: "Flexibler Zeitraum" },
  { value: "offen", label: "Noch offen" },
] as const;

const studioCalendar = new Intl.DateTimeFormat("de-CH", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function contactMinBookingDate(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    studioCalendar.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  const tomorrow = new Date(0);
  tomorrow.setUTCFullYear(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day) + 1,
  );
  return tomorrow.toISOString().slice(0, 10);
}

export const contactSingleDayDurationOptions = [
  { value: "halber-tag", label: "Halber Tag" },
  { value: "ein-tag", label: "Ganzer Tag" },
] as const;

export function contactTimeMinutes(value: unknown): number | null {
  if (
    typeof value !== "string" ||
    value.length !== 5 ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    return null;
  }
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function contactSingleDayRate(minutes: number): string {
  const [halfDay, fullDay] = contactSingleDayDurationOptions;
  if (minutes <= 4 * 60) return halfDay.label;
  if (minutes <= 10 * 60) return fullDay.label;
  return `${fullDay.label} plus Zusatzstunden`;
}

export function contactWholeDayRate(days: number): string {
  return days === 1 ? "1 ganzer Miettag" : `${days} ganze Miettage`;
}

export const contactDurationOptions = [
  { value: "halber-tag", label: "Ein halber Tag", days: 1 },
  { value: "ein-tag", label: "1 Tag", days: 1 },
  { value: "zwei-tage", label: "2 Tage am Stück", days: 2 },
  { value: "mehrere-tage", label: "Mehr als 2 Tage", days: null },
] as const;
