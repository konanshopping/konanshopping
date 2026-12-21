
import { Helmet } from "react-helmet-async";

// =========================================================
// CONFIGURATION DU SITE
// =========================================================

const SITE_URL = "https://konanshopping.com";

const WEBSITE_ID = `${SITE_URL}/#website`;

const ORGANIZATION_ID = `${SITE_URL}/#organization`;

// =========================================================
// SÉCURISATION JSON-LD
// =========================================================

function safeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// =========================================================
// SEO WEBSITE
// =========================================================

export default function SeoWebsite() {
  const currentYear = new Date().getFullYear();

  // =======================================================
  // DONNÉES STRUCTURÉES DU SITE
  // =======================================================

  const websiteSchema = {
    "@context": "https://schema.org",

    "@type": "WebSite",

    "@id": WEBSITE_ID,

    // =====================================================
    // IDENTITÉ DU SITE
    // =====================================================

    name: "KONAN SHOPPING",

    alternateName: [
      "KONAN SHOPPING CAMEROUN",
      "KonanShopping.com",
    ],

    url: `${SITE_URL}/`,

    description:
      "KONAN SHOPPING est une boutique en ligne camerounaise proposant une large sélection de produits avec livraison partout au Cameroun, dans les 10 régions et leurs différentes villes. Commandez en ligne et profitez de solutions de paiement adaptées, notamment le paiement à la livraison.",

    inLanguage: "fr-CM",

    // =====================================================
    // IDENTITÉ DE L'ENTREPRISE ÉDITRICE
    // =====================================================

    publisher: {
      "@id": ORGANIZATION_ID,
    },

    copyrightHolder: {
      "@id": ORGANIZATION_ID,
    },

    copyrightYear: currentYear,

    // =====================================================
    // ACCESSIBILITÉ
    // =====================================================

    isAccessibleForFree: true,
  };

  // =======================================================
  // JSON-LD SÉCURISÉ
  // =======================================================

  const websiteJson = safeJsonLd(websiteSchema);

  // =======================================================
  // RENDU SEO
  // =======================================================

  return (
    <Helmet>
      <script
        type="application/ld+json"
        key="konan-shopping-website-schema"
        dangerouslySetInnerHTML={{
          __html: websiteJson,
        }}
      />
    </Helmet>
  );
}
