import {
  contactBillingFields,
  contactDurationOptions,
  contactEmail,
  contactHairMakeupRoom,
  contactInputFields,
  contactMessageField,
  contactMinBookingDate,
  contactSingleDayDurationOptions,
  contactSingleDayRate,
  contactTimeMinutes,
  contactWholeDayRate,
} from "./contact";

type Fields = Record<string, unknown>;

const swissDate = new Intl.DateTimeFormat("de-CH", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const dayInMilliseconds = 24 * 60 * 60 * 1000;

function parseDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)
    ? date
    : null;
}

function isEmpty(value: unknown) {
  return value === undefined || value === null || value === "";
}

function parsePeriod(from: unknown, to: unknown, earliestDate: Date) {
  const start = parseDate(from);
  const end = isEmpty(to) ? start : parseDate(to);
  if (!start || !end || start < earliestDate || end < start) return null;

  const startDate = swissDate.format(start);
  const endDate = swissDate.format(end);
  const days = (end.getTime() - start.getTime()) / dayInMilliseconds + 1;
  return {
    days,
    startDate,
    endDate,
    label: days === 1 ? startDate : `${startDate} bis ${endDate}`,
  };
}

function exactPeriodLabel(
  {
    from,
    to,
    fromTime,
    toTime,
    duration,
  }: {
    from: unknown;
    to: unknown;
    fromTime: unknown;
    toTime: unknown;
    duration: unknown;
  },
  earliestDate: Date,
) {
  const period = parsePeriod(from, to, earliestDate);
  if (!period) return null;

  const startMinutes = contactTimeMinutes(fromTime);
  const endMinutes = contactTimeMinutes(toTime);
  if (
    (!isEmpty(fromTime) && startMinutes === null) ||
    (!isEmpty(toTime) && endMinutes === null)
  ) {
    return null;
  }

  const startTime = startMinutes === null ? "" : String(fromTime);
  const endTime = endMinutes === null ? "" : String(toTime);
  if (period.days !== 1) {
    const start = startTime
      ? `${period.startDate}, ${startTime}`
      : period.startDate;
    const end = endTime ? `${period.endDate}, ${endTime}` : period.endDate;
    return `${start} bis ${end} · ${contactWholeDayRate(period.days)}`;
  }

  if (startMinutes !== null && endMinutes !== null) {
    const minutes = endMinutes - startMinutes;
    if (minutes <= 0) return null;
    return `${period.startDate}, ${startTime} bis ${endTime} · ${contactSingleDayRate(minutes)}`;
  }

  const choice = contactSingleDayDurationOptions.find(
    ({ value }) => value === duration,
  );
  if (!choice) return null;

  const time = startTime
    ? ` ab ${startTime}`
    : endTime
      ? ` bis ${endTime}`
      : "";
  return `${period.startDate}${time} · ${choice.label}`;
}

function summarizeBooking(body: Fields) {
  if (body.terminart === "offen" || body.terminart === undefined) {
    return ["Terminwunsch: Noch offen"];
  }

  const earliestDate = new Date(`${contactMinBookingDate()}T00:00:00.000Z`);

  if (body.terminart === "konkret") {
    const requested = exactPeriodLabel(
      {
        from: body.terminVon,
        to: body.terminBis,
        fromTime: body.terminVonZeit,
        toTime: body.terminBisZeit,
        duration: body.mietdauer,
      },
      earliestDate,
    );
    if (!requested) return null;

    const lines = [`Terminwunsch: ${requested}`];
    if (
      [
        body.alternativVon,
        body.alternativBis,
        body.alternativVonZeit,
        body.alternativBisZeit,
      ].some((value) => !isEmpty(value))
    ) {
      const alternative = exactPeriodLabel(
        {
          from: body.alternativVon,
          to: body.alternativBis,
          fromTime: body.alternativVonZeit,
          toTime: body.alternativBisZeit,
          duration: body.alternativMietdauer,
        },
        earliestDate,
      );
      if (!alternative) return null;
      lines.push(`Alternativtermin: ${alternative}`);
    }
    return lines;
  }

  if (body.terminart !== "flexibel" || isEmpty(body.terminBis)) return null;
  const period = parsePeriod(body.terminVon, body.terminBis, earliestDate);
  if (!period) return null;

  const duration = contactDurationOptions.find(
    ({ value }) => value === body.mietdauer,
  );
  if (!duration) return null;

  const extraDays = body.anzahlTage;
  const days =
    duration.days ??
    (typeof extraDays === "string" && /^[0-9]{1,3}$/.test(extraDays)
      ? Number(extraDays)
      : 0);
  if (
    days > period.days ||
    (duration.days === null && (days < 3 || days > 365))
  )
    return null;

  const durationLabel =
    duration.days === null ? `${days} Tage am Stück` : duration.label;
  return [`Flexibler Zeitraum: ${period.label}`, `Dauer: ${durationLabel}`];
}

export function prepareContactEmail(body: Fields) {
  const values: Record<string, string> = {};
  for (const field of [
    ...contactInputFields,
    ...contactBillingFields,
    contactMessageField,
  ]) {
    const raw = body[field.name] ?? "";
    if (typeof raw !== "string" || raw.length > field.limit) return null;
    const value = raw.trim();
    if (field.required && !value) return null;
    if (field.name !== contactMessageField.name && /[\r\n]/.test(value))
      return null;
    values[field.name] = value;
  }

  // Reply-To must be a bare mailbox, with no display name or address-list syntax.
  const replyTo = values.email;
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(
      replyTo,
    )
  ) {
    return null;
  }

  const booking = summarizeBooking(body);
  if (!booking) return null;

  const extraRoom = body[contactHairMakeupRoom.name];
  if (!isEmpty(extraRoom) && extraRoom !== contactHairMakeupRoom.value)
    return null;
  if (extraRoom === contactHairMakeupRoom.value)
    booking.push("Zusatzraum: Hair and Makeup Room");

  const contact = contactInputFields
    .filter(({ name }) => values[name])
    .map(({ name, label }) => `${label}: ${values[name]}`);
  const billingAddress = [
    "Rechnungsanschrift",
    values.firma,
    values.name,
    `${values.strasse} ${values.hausnummer}`,
    `${values.plz} ${values.ort}`,
  ].filter(Boolean);
  const sections = [
    booking.join("\n"),
    contact.join("\n"),
    billingAddress.join("\n"),
    `Nachricht:\n${values[contactMessageField.name]}`,
  ];

  return {
    to: contactEmail,
    replyTo,
    subject: "[Studio Uto] Website-Anfrage",
    text: sections.join("\n\n"),
  };
}
