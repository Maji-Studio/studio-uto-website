import Logo from "@/components/home/Logo";
import SiteHeader from "@/components/home/SiteHeader";
import { getSiteSettings } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import {
  equipmentCatalogDocumentHref,
  equipmentCatalogHref,
} from "@/lib/routes";

import "./page.css";

export const generateMetadata = () =>
  pageMetadata({
    path: equipmentCatalogHref,
    title: "Equipment",
    description: "Verleihkatalog für Foto- und Videoequipment von Studio Uto.",
  });

export default async function EquipmentPage() {
  const settings = await getSiteSettings();

  return (
    <main id="content" className="page equipment-page">
      <Logo />
      <SiteHeader settings={settings} path={equipmentCatalogHref} />

      <iframe
        className="equipment-page__catalog"
        title="Equipment-Katalog"
        src={equipmentCatalogDocumentHref}
        allow="clipboard-write"
      />
    </main>
  );
}
