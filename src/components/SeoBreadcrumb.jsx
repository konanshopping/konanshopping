
import { Helmet } from "react-helmet-async";

const SITE_URL = "https://konanshopping.com";
const SITE_ORIGIN = new URL(SITE_URL).origin;

// =========================================================
// NORMALISATION DU TEXTE
// =========================================================

function normalizeText(value) {
  if (typeof value !== "string") return "";

  return value
    .replace(/\s+/g, " ")
    .trim();
}

// =========================================================
// VALIDATION ET NORMALISATION DES URL
// =========================================================

function getSafeUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim(), SITE_URL);

    // HTTPS uniquement
    if (url.protocol !== "https:") {
      return null;
    }

    // Refuser les identifiants intégrés dans l'URL
    if (url.username || url.password) {
      return null;
    }

    // Les breadcrumbs doivent rester sur le domaine officiel
    if (url.origin !== SITE_ORIGIN) {
      return null;
    }

    // Supprimer les paramètres et ancres inutiles
    url.search = "";
    url.hash = "";

    // Normaliser les chemins
    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }

    return url.toString();
  } catch {
    return null;
  }
}

// =========================================================
// IDENTIFIANT JSON-LD SÉCURISÉ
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
// SEO BREADCRUMB
// =========================================================

export default function SeoBreadcrumb({
  items = [],
  pageUrl = null,
}) {
  // =======================================================
  // VALIDATION DES DONNÉES
  // =======================================================

  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  // =======================================================
  // NORMALISATION DES ÉLÉMENTS
  // =======================================================

  const normalizedItems = items
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        !Array.isArray(item)
    )
    .map((item) => {
      const name = normalizeText(item.name);

      if (!name) return null;

      return {
        name,
        url: getSafeUrl(item.url),
      };
    })
    .filter(Boolean);

  // =======================================================
  // SUPPRESSION DES DOUBLONS
  // =======================================================

  const uniqueItems = normalizedItems.filter(
    (item, index, array) =>
      array.findIndex(
        (current) =>
          current.name === item.name &&
          current.url === item.url
      ) === index
  );

  if (uniqueItems.length === 0) {
    return null;
  }

  // =======================================================
  // URL CANONIQUE DE LA PAGE
  // =======================================================

  const requestedPageUrl = getSafeUrl(pageUrl);

  const lastItemUrl =
    uniqueItems[uniqueItems.length - 1]?.url;

  const canonicalPageUrl =
    requestedPageUrl ||
    lastItemUrl ||
    SITE_URL + "/";

  // =======================================================
  // IDENTIFIANT UNIQUE DU BREADCRUMB
  // =======================================================

  const breadcrumbId =
    `${canonicalPageUrl}#breadcrumb`;

  // =======================================================
  // DONNÉES STRUCTURÉES SCHEMA.ORG
  // =======================================================

  const breadcrumbSchema = {
    "@context": "https://schema.org",

    "@type": "BreadcrumbList",

    "@id": breadcrumbId,

    itemListElement: uniqueItems.map(
      (item, index) => ({
        "@type": "ListItem",

        position: index + 1,

        name: item.name,

        ...(item.url
          ? {
              item: item.url,
            }
          : {}),
      })
    ),
  };

  // =======================================================
  // GÉNÉRATION JSON-LD
  // =======================================================

  const breadcrumbJson = safeJsonLd(
    breadcrumbSchema
  );

  // =======================================================
  // RENDU SEO
  // =======================================================

  return (
    <Helmet>
      <script
        type="application/ld+json"
        key={`konan-shopping-breadcrumb-${canonicalPageUrl}`}
        dangerouslySetInnerHTML={{
          __html: breadcrumbJson,
        }}
      />
    </Helmet>
  );
}
