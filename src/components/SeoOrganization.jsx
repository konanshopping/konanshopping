
import { Helmet } from "react-helmet-async";

// =========================================================
// CONFIGURATION OFFICIELLE
// =========================================================

const SITE_URL = "https://konanshopping.com";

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
// SEO ORGANIZATION
// =========================================================

export default function SeoOrganization() {
  const organizationSchema = {
    "@context": "https://schema.org",

    "@type": "Organization",

    "@id": ORGANIZATION_ID,

    // =====================================================
    // IDENTITÉ DE LA MARQUE
    // =====================================================

    name: "KONAN SHOPPING",

    alternateName: [
      "KONAN SHOPPING CAMEROUN",
      "KonanShopping.com",
    ],

    url: `${SITE_URL}/`,

    slogan:
      "KONAN SHOPPING, vos achats en ligne livrés partout au Cameroun.",

    description:
      "KONAN SHOPPING est une boutique en ligne camerounaise proposant une large sélection de produits avec livraison partout au Cameroun, dans les 10 régions et leurs différentes villes. Commandez en ligne et faites-vous livrer dans votre localité. Paiement à la livraison et solutions de paiement mobile disponibles.",

    // =====================================================
    // LOGO OFFICIEL
    // =====================================================

    logo: {
      "@type": "ImageObject",

      "@id": `${SITE_URL}/#logo`,

      url: `${SITE_URL}/logo.jpg`,

      contentUrl: `${SITE_URL}/logo.jpg`,

      width: 512,

      height: 512,

      caption: "KONAN SHOPPING CAMEROUN",
    },

    image: {
      "@type": "ImageObject",

      url: `${SITE_URL}/logo.jpg`,

      contentUrl: `${SITE_URL}/logo.jpg`,

      caption: "KONAN SHOPPING CAMEROUN",
    },

    // =====================================================
    // ADRESSE DU MAGASIN
    // =====================================================

    address: {
      "@type": "PostalAddress",

      streetAddress: "Odza, Carrefour Borne 10",

      addressLocality: "Yaoundé",

      addressRegion: "Centre",

      addressCountry: "CM",
    },

    // =====================================================
    // LIVRAISON PARTOUT AU CAMEROUN
    // =====================================================

    areaServed: {
      "@type": "Country",

      name: "Cameroun",

      identifier: "CM",
    },

    // =====================================================
    // ZONES GÉOGRAPHIQUES DESSERVIES
    // =====================================================

    knowsAbout: [
      "Vente en ligne au Cameroun",
      "Livraison à domicile au Cameroun",
      "Commerce électronique",
      "Paiement à la livraison",
      "Paiement mobile",
    ],

    // =====================================================
    // SERVICE CLIENT
    // =====================================================

    contactPoint: [
      {
        "@type": "ContactPoint",

        "@id": `${SITE_URL}/#contact-primary`,

        telephone: "+237691016720",

        contactType: "customer service",

        areaServed: "CM",

        availableLanguage: ["fr"],
      },

      {
        "@type": "ContactPoint",

        "@id": `${SITE_URL}/#contact-secondary`,

        telephone: "+237694641329",

        contactType: "customer service",

        areaServed: "CM",

        availableLanguage: ["fr"],
      },
    ],

    // =====================================================
    // RÉSEAUX SOCIAUX OFFICIELS
    // =====================================================

    sameAs: [
      "https://www.tiktok.com/@konanshoppingcameroun",

      "https://www.instagram.com/konan_shopping_cameroun",

      "https://www.facebook.com/profile.php?id=61556244694432",
    ],
  };

  // =======================================================
  // JSON-LD SÉCURISÉ
  // =======================================================

  const organizationJson = safeJsonLd(
    organizationSchema
  );

  // =======================================================
  // INJECTION SEO
  // =======================================================

  return (
    <Helmet>
      <script
        type="application/ld+json"
        key="konan-shopping-organization-schema"
        dangerouslySetInnerHTML={{
          __html: organizationJson,
        }}
      />
    </Helmet>
  );
}
