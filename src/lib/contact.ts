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

export const contactDurationOptions = [
  { value: "halber-tag", label: "Ein halber Tag", days: 1 },
  { value: "ein-tag", label: "1 Tag", days: 1 },
  { value: "zwei-tage", label: "2 Tage am Stück", days: 2 },
  { value: "mehrere-tage", label: "Mehr als 2 Tage", days: null },
] as const;
