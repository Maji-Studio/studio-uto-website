import Logo from "@/components/home/Logo";
import SiteHeader from "@/components/home/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import { getSiteSettings } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

import terms from "./terms.json";
import "./page.css";

const downloadLabel = "AGB herunterladen (PDF)";

export const generateMetadata = () =>
  pageMetadata({
    path: "/agb/",
    title: "Allgemeine Geschäftsbedingungen (AGB)",
    description:
      "Die Allgemeinen Geschäftsbedingungen für die Miete von Studio Uto in Zürich.",
  });

export default async function TermsPage() {
  const settings = await getSiteSettings();

  return (
    <main id="content" className="page">
      <Logo />
      <SiteHeader settings={settings} path="/agb/" />

      <article className="terms" aria-labelledby="terms-title">
        <h1 id="terms-title">{terms.title}</h1>
        <a
          className="chip terms__download"
          href="/agb-studio-uto.pdf"
          data-label={downloadLabel}
          download
        >
          {downloadLabel}
        </a>

        <div className="terms__body">
          <details className="terms__contents">
            <summary>Inhaltsverzeichnis</summary>
            <ul>
              {terms.sections.map(({ id, heading }) => (
                <li key={id}>
                  <a href={`#${id}`}>{heading}</a>
                </li>
              ))}
            </ul>
          </details>

          {terms.sections.map(({ id, heading, blocks }) => (
            <section className="terms__section" key={id} aria-labelledby={id}>
              <h2 id={id}>{heading}</h2>
              {blocks.map((block) =>
                block.items ? (
                  <ul key={block.items[0]}>
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={block.text}>{block.text}</p>
                ),
              )}
            </section>
          ))}
        </div>
      </article>

      <SiteFooter name={settings.name} />
    </main>
  );
}
