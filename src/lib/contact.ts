export const contactEmail = "contact@studio-uto.ch";
export const contactSubmitPath = "/kontakt/senden/";
export const contactTurnstileAction = "contact";
export const contactMessageField = {
  name: "nachricht",
  label: "Nachricht",
  limit: 4000,
  required: true,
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
    name: "firma",
    label: "Firma",
    limit: 160,
    required: false,
    type: "text",
    autoComplete: "organization",
  },
  {
    name: "adresse",
    label: "Adresse",
    limit: 200,
    required: false,
    type: "text",
    autoComplete: "street-address",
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
    label: "Telefon",
    limit: 60,
    required: false,
    type: "tel",
    autoComplete: "tel",
  },
] as const;

export const contactFields = [...contactInputFields, contactMessageField];
