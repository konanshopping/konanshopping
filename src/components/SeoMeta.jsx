
import { Helmet } from "react-helmet-async";

// =========================================================
// CONFIGURATION SEO
// =========================================================

const SITE_URL = "https://konanshopping.com";
const SITE_ORIGIN = new URL(SITE_URL).origin;

const SITE_NAME = "KONAN SHOPPING";
const DEFAULT_IMAGE = `${SITE_URL}/logo.jpg`;

const DEFAULT_TITLE =
  `${SITE_NAME} | Boutique en ligne au Cameroun`;

const DEFAULT_DESCRIPTION =
  "KONAN SHOPPING est une boutique en ligne au Cameroun proposant une large sélection de produits, avec livraison dans plusieurs villes et paiement à la livraison.";

// =========================================================
// VALIDATION DES URL
// =========================================================

/**
 * Convertit une URL en URL absolue HTTP ou HTTPS.
 * Refuse les protocoles dangereux et les identifiants intégrés.
 */
function getSafeAbsoluteUrl(value, fallback, sameOrigin = false) {
  if (typeof value !== "string" || !value.trim()) {
    return fallback;
  }

  try {
    const url = new URL(value.trim(), SITE_URL);

    if (!["http:", "https:"].includes(url.protocol)) {
      return fallback;
    }

    if (url.username || url.password) {
      return fallback;
    }

    // Les URL canoniques doivent rester sur le domaine officiel.
    if (sameOrigin && url.origin !== SITE_ORIGIN) {
      return fallback;
    }

    return url.href;
  } catch {
    return fallback;
  }
}

// =========================================================
// NORMALISATION DU CANONICAL
// =========================================================

function getCanonicalUrl(value) {
  const safeUrl = getSafeAbsoluteUrl(
    value,
    SITE_URL,
    true
  );

  try {
    const url = new URL(safeUrl);

    // Évite les doublons liés aux paramètres de suivi.
    url.search = "";
    url.hash = "";

    // Normalisation du slash final, sauf pour la racine.
    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }

    return url.href;
  } catch {
    return SITE_URL;
  }
}

// =========================================================
// NORMALISATION DU TEXTE
// =========================================================

function normalizeText(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value
    .replace(/\s+/g, " ")
    .trim();

  return normalized || fallback;
}

// =========================================================
// COMPOSANT SEO
// =========================================================

export default function SeoMeta({
  title,
  description,
  image,
  url,
  keywords = "",
  type = "website",
  noIndex = false,
}) {
  // =======================================================
  // TITLE
  // =======================================================

  const finalTitle = normalizeText(
    title,
    DEFAULT_TITLE
  );

  // =======================================================
  // DESCRIPTION
  // =======================================================

  const finalDescription = normalizeText(
    description,
    DEFAULT_DESCRIPTION
  );

  // =======================================================
  // URL CANONIQUE
  // =======================================================

  const finalUrl = getCanonicalUrl(url);

  // =======================================================
  // IMAGE SEO
  // =======================================================

  const finalImageUrl = getSafeAbsoluteUrl(
    image,
    DEFAULT_IMAGE,
    false
  );

  // =======================================================
  // KEYWORDS
  // =======================================================

  const finalKeywords =
    typeof keywords === "string"
      ? keywords
          .split(",")
          .map((keyword) => keyword.trim())
          .filter(Boolean)
          .join(", ")
      : "";

  // =======================================================
  // ROBOTS
  // =======================================================

  const finalNoIndex = noIndex === true;

  const robotsContent = finalNoIndex
    ? "noindex, nofollow"
    : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

  // =======================================================
  // OPEN GRAPH TYPE
  // =======================================================

  const ogType =
    type === "product"
      ? "product"
      : "website";

  // =======================================================
  // RENDU SEO
  // =======================================================

  return (
    <Helmet>
      {/* HTML / LANGUE */}

      <html lang="fr-CM" />

      {/* TITLE */}

      <title>{finalTitle}</title>

      {/* DESCRIPTION */}

      <meta
        name="description"
        content={finalDescription}
      />

      {/* ROBOTS */}

      <meta
        name="robots"
        content={robotsContent}
      />

      <meta
        name="googlebot"
        content={robotsContent}
      />

      {/* KEYWORDS */}

      {finalKeywords && (
        <meta
          name="keywords"
          content={finalKeywords}
        />
      )}

      {/* CANONICAL */}

      <link
        rel="canonical"
        href={finalUrl}
      />

      {/* OPEN GRAPH */}

      <meta
        property="og:locale"
        content="fr_CM"
      />

      <meta
        property="og:type"
        content={ogType}
      />

      <meta
        property="og:site_name"
        content={SITE_NAME}
      />

      <meta
        property="og:title"
        content={finalTitle}
      />

      <meta
        property="og:description"
        content={finalDescription}
      />

      <meta
        property="og:url"
        content={finalUrl}
      />

      <meta
        property="og:image"
        content={finalImageUrl}
      />

      <meta
        property="og:image:alt"
        content={finalTitle}
      />

      {/* TWITTER / X */}

      <meta
        name="twitter:card"
        content="summary_large_image"
      />

      <meta
        name="twitter:title"
        content={finalTitle}
      />

      <meta
        name="twitter:description"
        content={finalDescription}
      />

      <meta
        name="twitter:image"
        content={finalImageUrl}
      />

      <meta
        name="twitter:image:alt"
        content={finalTitle}
      />

      {/* MOBILE / BRANDING */}

      <meta
        name="theme-color"
        content="#2563EB"
      />

      {/* REFERRER */}

      <meta
        name="referrer"
        content="strict-origin-when-cross-origin"
      />
    </Helmet>
  );
}
