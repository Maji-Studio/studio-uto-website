import Logo from "@/components/home/Logo";
import SiteHeader from "@/components/home/SiteHeader";
import Facts from "@/components/home/studio/Facts";
import SiteFooter from "@/components/site/SiteFooter";
import { getSiteSettings } from "@/lib/content";
import { contactEmail } from "@/lib/contact";
import type { SiteSettings, StudioSection } from "@/lib/content/types";
import { pageMetadata } from "@/lib/metadata";

export const generateMetadata = () =>
  pageMetadata({
    path: "/impressum/",
    title: "Impressum und Datenschutz",
    description:
      "Impressum, Datenschutz und AGB von Studio Uto, betrieben von der Genossenschaft Atelier Uto, Flüelastrasse 16, 8048 Zürich.",
  });

// The legal facts live here rather than in the CMS: they change only with the
// commercial register (Zefix, UID CHE-239.894.083) or with what the site does
// with visitor data, and both need a code review anyway.
function legalSections({ address }: SiteSettings): StudioSection[] {
  // The address the contact form sends to, so both name the same inbox.
  const mail = {
    label: "Email",
    detail: contactEmail,
    href: `mailto:${contactEmail}`,
  };

  return [
    {
      id: "impressum",
      title: "Impressum",
      blocks: [
        {
          label: "Betreiberin",
          lines: ["Genossenschaft Atelier Uto", address.street, address.city],
        },
        {
          label: "Vertreten durch",
          lines: ["Matthias Kappeler, Präsident der Verwaltung"],
        },
        {
          label: "Handelsregister",
          lines: ["Handelsregister des Kantons Zürich", "UID CHE-239.894.083"],
        },
        { label: "Kontakt", links: [mail] },
      ],
    },
    {
      id: "haftung",
      title: "Haftung",
      blocks: [
        {
          text: [
            "Wir prüfen die Inhalte dieser Website sorgfältig, übernehmen aber keine Gewähr für ihre Richtigkeit, Vollständigkeit und Aktualität. Verbindlich sind die Angaben in der Offerte.",
            "Für die Inhalte verlinkter Websites sind deren Betreiber verantwortlich.",
          ],
        },
        {
          label: "Urheberrecht",
          text: [
            "Texte, Bilder und Gestaltung dieser Website gehören der Genossenschaft Atelier Uto oder den genannten Urheber:innen. Die Bilder unter Impressionen stammen von den jeweils genannten Fotograf:innen und Kunstschaffenden. Wer sie verwenden will, braucht ihre Zustimmung.",
          ],
        },
      ],
    },
    {
      id: "datenschutz",
      title: "Datenschutz",
      blocks: [
        {
          label: "Verantwortlich",
          text: [
            `Für die Bearbeitung deiner Personendaten ist die Genossenschaft Atelier Uto verantwortlich. Fragen zum Datenschutz beantworten wir unter ${contactEmail}.`,
          ],
        },
        {
          label: "Website-Besuch",
          text: [
            "Damit die Website ausgeliefert werden kann, verarbeitet unser Server technisch nötige Daten wie IP-Adresse, Zeitpunkt und aufgerufene Seite. Die Website läuft auf einem Server von DigitalOcean in Frankfurt am Main, Deutschland.",
          ],
        },
        {
          label: "Cookies und Tracking",
          text: [
            "Wir setzen keine Analyse- oder Tracking-Tools ein. Einstellungen für die Darstellung bleiben bis zum Schliessen des Tabs gespeichert. Der Equipment-Katalog merkt sich deine Auswahl und die Mengen auf diesem Gerät, auch über das Schliessen des Tabs hinaus. Du kannst die Auswahl im Katalog oder über die Website-Daten deines Browsers löschen. Für die Anmeldung im Redaktionsbereich verwenden wir Cookies.",
          ],
        },
        {
          label: "Kontaktformular",
          text: [
            "Was du ins Kontaktformular schreibst, schickt unser Server als E-Mail an uns. Die E-Mail läuft über Google Workspace, wo auch unser Postfach liegt. Auf der Website speichern wir die Angaben nicht. Wir nutzen sie nur, um deine Anfrage zu beantworten und die Buchung abzuwickeln.",
            "Zum Schutz vor Missbrauch zählt der Server die Formularversuche pro IP-Adresse innerhalb von zehn Minuten. Abgelaufene Zähler werden bei der nächsten Prüfung einer Formularanfrage aus dem Arbeitsspeicher gelöscht.",
          ],
        },
        {
          label: "Sicherheitsprüfung",
          text: [
            "Auf der Kontaktseite prüft Cloudflare Turnstile, ob ein Mensch das Formular abschickt. Dafür lädt dein Browser ein Script von Cloudflare, das technische Daten wie IP-Adresse und Browsermerkmale an Cloudflare überträgt. Dafür gelten die Datenschutzbestimmungen von Cloudflare.",
          ],
        },
        {
          label: "Externe Dienste",
          text: [
            "Beim Öffnen des Equipment-Katalogs ruft dein Browser die aktuelle Liste direkt von Google Sheets ab. Google erhält dabei unter anderem deine IP-Adresse. Links zu Instagram, Google Maps und den Websites der Beteiligten führen zu anderen Anbietern. Sobald du sie öffnest, gelten deren Datenschutzbestimmungen.",
          ],
        },
        {
          label: "Deine Rechte",
          text: [
            "Du kannst Auskunft über deine Daten verlangen und sie berichtigen oder löschen lassen. Schreib uns dafür eine E-Mail.",
          ],
          links: [mail],
        },
      ],
    },
    {
      id: "agb",
      title: "AGB",
      blocks: [
        {
          text: [
            "Für die Miete des Studios gelten unsere Allgemeinen Geschäftsbedingungen.",
          ],
          links: [
            {
              label: "AGB",
              detail: "AGB herunterladen (PDF)",
              href: "/agb-studio-uto.pdf",
            },
          ],
        },
      ],
    },
  ];
}

export default async function ImpressumPage() {
  const settings = await getSiteSettings();

  return (
    <main id="content" className="page impressum">
      <Logo />

      <SiteHeader settings={settings} path="/impressum/" />

      {/* Same numbered fact sheet as /information/. */}
      <Facts sections={legalSections(settings)} />

      <SiteFooter name={settings.name} />
    </main>
  );
}
