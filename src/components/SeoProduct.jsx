
import { Helmet } from "react-helmet-async";

export default function SeoProduct({
  product,
  productUrl,
  productImage,
  averageRating,
}) {
  if (!product) return null;

  // =========================================================
  // CONFIGURATION
  // =========================================================

  const BASE_URL = "https://konanshopping.com";
  const DEFAULT_IMAGE = `${BASE_URL}/logo.jpg`;

  // =========================================================
  // DONNÉES DU PRODUIT
  // =========================================================

  const productName =
    typeof product.name === "string" && product.name.trim()
      ? product.name.trim()
      : "Produit KONAN SHOPPING";

  const productDescription =
    typeof product.description === "string" &&
    product.description.trim()
      ? product.description.trim()
      : `${productName} disponible sur KONAN SHOPPING, votre boutique en ligne au Cameroun.`;

  // =========================================================
  // NORMALISATION DES URL
  // =========================================================

  const getAbsoluteUrl = (value, fallback) => {
    if (typeof value !== "string" || !value.trim()) {
      return fallback;
    }

    try {
      const absoluteUrl = new URL(value.trim(), BASE_URL);

      if (
        absoluteUrl.protocol !== "https:" &&
        absoluteUrl.protocol !== "http:"
      ) {
        return fallback;
      }

      return absoluteUrl.href;
    } catch {
      return fallback;
    }
  };

  // URL de l'image : une image externe reste possible.
  const image = getAbsoluteUrl(
    productImage || product.image,
    DEFAULT_IMAGE
  );

  // URL canonique : elle doit rester sur le domaine officiel.
  const candidateUrl = getAbsoluteUrl(
    productUrl ||
      (product._id
        ? `${BASE_URL}/product/${product._id}`
        : BASE_URL),
    BASE_URL
  );

  const url = (() => {
    try {
      const parsed = new URL(candidateUrl);

      if (parsed.origin !== BASE_URL) {
        return product._id
          ? `${BASE_URL}/product/${encodeURIComponent(
              String(product._id)
            )}`
          : BASE_URL;
      }

      return parsed.href;
    } catch {
      return BASE_URL;
    }
  })();

  // =========================================================
  // PRIX
  // =========================================================

  const price = Number(product.price);

  const validPrice =
    Number.isFinite(price) && price >= 0;

  // =========================================================
  // AVIS ET NOTES
  // =========================================================

  const reviews = Array.isArray(product.reviews)
    ? product.reviews
    : [];

  // Seules les notes comprises entre 1 et 5 sont retenues.
  const validReviews = reviews.filter((review) => {
    const reviewRating = Number(review?.rating);

    return (
      Number.isFinite(reviewRating) &&
      reviewRating >= 1 &&
      reviewRating <= 5
    );
  });

  const calculatedRating =
    validReviews.length > 0
      ? validReviews.reduce(
          (total, review) =>
            total + Number(review.rating),
          0
        ) / validReviews.length
      : 0;

  const suppliedRating = Number(averageRating);

  const rating =
    Number.isFinite(suppliedRating) &&
    suppliedRating >= 1 &&
    suppliedRating <= 5
      ? suppliedRating
      : calculatedRating;

  const hasValidRating =
    validReviews.length > 0 &&
    Number.isFinite(rating) &&
    rating >= 1 &&
    rating <= 5;

  // =========================================================
  // STRUCTURED DATA — PRODUCT
  // =========================================================

  const productSchema = {
    "@context": "https://schema.org",

    "@type": "Product",

    "@id": `${url}#product`,

    name: productName,

    url,

    description: productDescription,

    image: [image],

    ...(product._id
      ? {
          sku: String(product._id),
        }
      : {}),

    ...(typeof product.category === "string" &&
    product.category.trim()
      ? {
          category: product.category.trim(),
        }
      : {}),

    brand:
      typeof product.brand === "string" &&
      product.brand.trim()
        ? {
            "@type": "Brand",
            name: product.brand.trim(),
          }
        : {
            "@type": "Brand",
            name: "KONAN SHOPPING",
          },

    // =======================================================
    // OFFRE
    // =======================================================

    ...(validPrice
      ? {
          offers: {
            "@type": "Offer",

            "@id": `${url}#offer`,

            url,

            price: price.toString(),

            priceCurrency: "XAF",

            // DISPONIBILITÉ ORIGINALE CONSERVÉE
            availability:
              "https://schema.org/InStock",

            itemCondition:
              "https://schema.org/NewCondition",

            seller: {
              "@id": `${BASE_URL}/#organization`,
            },
          },
        }
      : {}),

    // =======================================================
    // NOTE ET AVIS
    // =======================================================

    ...(hasValidRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",

            ratingValue: Number(rating).toFixed(1),

            bestRating: "5",

            worstRating: "1",

            reviewCount: validReviews.length,
          },
        }
      : {}),
  };

  // =========================================================
  // SÉCURISATION DU JSON-LD
  // =========================================================

  const safeProductSchema = JSON.stringify(productSchema)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  // =========================================================
  // AFFICHAGE SEO
  // =========================================================

  return (
    <Helmet>
      {/* TITLE SEO */}

      <title>
        {productName} | KONAN SHOPPING Cameroun
      </title>

      {/* META DESCRIPTION */}

      <meta
        name="description"
        content={productDescription}
      />

      {/* INDEXATION */}

      <meta
        name="robots"
        content="index, follow, max-image-preview:large"
      />

      {/* CANONICAL */}

      <link
        rel="canonical"
        href={url}
      />

      {/* OPEN GRAPH */}

      <meta
        property="og:type"
        content="product"
      />

      <meta
        property="og:locale"
        content="fr_CM"
      />

      <meta
        property="og:title"
        content={`${productName} | KONAN SHOPPING`}
      />

      <meta
        property="og:description"
        content={productDescription}
      />

      <meta
        property="og:url"
        content={url}
      />

      <meta
        property="og:image"
        content={image}
      />

      <meta
        property="og:image:secure_url"
        content={image}
      />

      <meta
        property="og:image:alt"
        content={productName}
      />

      <meta
        property="og:site_name"
        content="KONAN SHOPPING"
      />

      {/* OPEN GRAPH — PRIX */}

      {validPrice && (
        <>
          <meta
            property="product:price:amount"
            content={price.toString()}
          />

          <meta
            property="product:price:currency"
            content="XAF"
          />
        </>
      )}

      {/* TWITTER / X */}

      <meta
        name="twitter:card"
        content="summary_large_image"
      />

      <meta
        name="twitter:title"
        content={`${productName} | KONAN SHOPPING`}
      />

      <meta
        name="twitter:description"
        content={productDescription}
      />

      <meta
        name="twitter:image"
        content={image}
      />

      <meta
        name="twitter:image:alt"
        content={productName}
      />

      {/* SCHEMA.ORG PRODUCT */}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeProductSchema,
        }}
      />
    </Helmet>
  );
}
