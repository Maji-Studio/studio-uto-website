# 7. Email through the Google Workspace SMTP relay

Status: Accepted. Supersedes the production part of [ADR 0006](0006-email-resend-mailpit.md); Mailpit stays for local work and tests.

Date: 2026-12-08

## Context

ADR 0006 sent production mail through Resend, from a sender on the site's own domain. Resend was only ever verified for `studiouto.maji.studio`. The public site moves to `studio-uto.ch`, where the studio's mailboxes already run on Google Workspace (MX `smtp.google.com`, SPF `include:_spf.google.com`, DKIM on `google._domainkey`). Enquiries and password resets should come from a studio-uto.ch address that people can reply to, without a second mail provider to pay for, verify and watch.

## Decision

**Production sends through `smtp-relay.gmail.com:587` as `contact@studio-uto.ch`.** `src/payload/email.ts` now builds only the Nodemailer adapter. In production it requires `SMTP_HOST` and STARTTLS (`requireTLS`), and defaults the port to 587. `@payloadcms/email-resend` and `RESEND_API_KEY` are gone.

**Google authorises the server by its IP address.** The SMTP relay rule in Google Admin accepts mail only from the VPS address, only for senders in the Workspace domains, and only over TLS. There is no SMTP password to store or rotate.

**The mail settings are literals in `.env.tpl`.** `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM_ADDRESS` and `EMAIL_FROM_NAME` hold no secret, so they are plain values instead of 1Password references.

**The contact form needs `SMTP_HOST`.** `getContactConfig` offers the form only when Turnstile and SMTP are both configured. Otherwise the page shows the direct address.

## Consequences

- Existing SPF and DKIM for studio-uto.ch already cover relayed mail. No DNS change is needed for the relay. A DMARC record (`p=none` to start) is still missing.
- The VPS must reach `smtp-relay.gmail.com` on TCP 587. Some providers, DigitalOcean among them, block outbound SMTP ports on new accounts (see ADR 0006). If 587 stays closed, this decision fails and needs a provider that sends over HTTPS.
- If the VPS gets a new IP address, mail stops until the relay rule in Google Admin is updated.
- The server's `shared/.env` must hold `SMTP_HOST` before this code deploys, because production refuses to start without it. Releases from before the switch read the same file and fall back to SMTP without TLS, which Google refuses, so mail fails between the refresh and the deploy and after a rollback to such a release.
- The SMTP connection times out after a few seconds, before the contact form's 15 s browser deadline, so a stalled relay produces an error instead of a late delivery that the visitor retries.
- The test send in `setup-infra.sh` (and the README) proves the relay from the VPS without the app. A TCP check alone does not show that Google accepts the sender.
- Google Workspace relay limits apply (per user and per day). A small studio stays far below them, but booking reminders should be checked against them later.
- Mail no longer depends on the site's hostname, so the switch from `studiouto.maji.studio` to `studio-uto.ch` does not touch mail.
