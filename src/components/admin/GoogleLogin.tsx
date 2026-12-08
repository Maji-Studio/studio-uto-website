import { getGoogleLoginConfig } from "@/payload/auth/google/config";

const copy = {
  de: {
    label: "Mit Google anmelden",
    "no-access":
      "Dieses Google-Konto hat keinen Zugriff. Verwende ein anderes Konto oder dein Passwort.",
    failed:
      "Die Google-Anmeldung wurde nicht abgeschlossen. Versuche es erneut oder verwende dein Passwort.",
  },
  en: {
    label: "Sign in with Google",
    "no-access":
      "This Google account has no access. Use another account or your password.",
    failed: "Google sign-in did not finish. Try again or use your password.",
  },
};

export function GoogleLogin({
  i18n,
  searchParams,
}: {
  i18n: { language: string };
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const config = getGoogleLoginConfig();
  if (!config) return null;

  const text = i18n.language === "en" ? copy.en : copy.de;
  const reason = searchParams?.google;
  return (
    <div className="google-login">
      {(reason === "no-access" || reason === "failed") && (
        <div className="banner banner--type-danger" role="alert">
          <span className="banner__content">{text[reason]}</span>
        </div>
      )}
      <a
        className="btn btn--size-large btn--style-secondary"
        href={config.startUrl}
      >
        <span className="btn__content">
          <span className="btn__label">{text.label}</span>
        </span>
      </a>
    </div>
  );
}
