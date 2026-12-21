import {
  useParams,
  Link,
} from "react-router-dom";

import {
  useEffect,
  useState,
  useRef,
} from "react";

import axios from "axios";

import {
  useNavigate,
} from "react-router-dom";

import {

  FaHeart,

  FaShoppingCart,

  FaBolt,

  FaStar,

  FaTruck,

  FaShieldAlt,

  FaGem,

  FaCommentDots,

  FaArrowLeft,

  FaThumbsUp,

  FaThumbsDown,

  FaUserCircle,

  FaCheckCircle,

  FaReply,
  FaImage,

  FaChevronUp,

  FaTimes,
  FaSearchMinus,
  FaSearchPlus,

  FaChevronDown

} from "react-icons/fa";

import { FaClock } from "react-icons/fa";

import { FaTrophy } from "react-icons/fa";

import SeoProduct from "../components/SeoProduct";


import SeoBreadcrumb from "../components/SeoBreadcrumb";


const API_BASE_URL = "https://konanshopping.com";
const API_TIMEOUT = 15000;

// Conversion indicative de l'affichage uniquement. Les montants métier restent en XAF.
const COUNTRY_CURRENCY = {
  CM:"XAF", FR:"EUR", BE:"EUR", DE:"EUR", ES:"EUR", IT:"EUR", PT:"EUR", NL:"EUR", AT:"EUR", IE:"EUR", FI:"EUR", GR:"EUR", LU:"EUR", CY:"EUR", MT:"EUR",
  US:"USD", CA:"CAD", GB:"GBP", CH:"CHF", AU:"AUD", NZ:"NZD", JP:"JPY", CN:"CNY", IN:"INR", NG:"NGN", GH:"GHS", ZA:"ZAR", KE:"KES", UG:"UGX", TZ:"TZS", RW:"RWF",
  SN:"XOF", CI:"XOF", BF:"XOF", ML:"XOF", NE:"XOF", TG:"XOF", BJ:"XOF", GA:"XAF", CG:"XAF", TD:"XAF", CF:"XAF", GQ:"XAF", AO:"AOA", MA:"MAD", DZ:"DZD", TN:"TND", EG:"EGP", AE:"AED", SA:"SAR", TR:"TRY", BR:"BRL", MX:"MXN"
};
const XAF_PER_EUR = 655.957;
const formatVisitorPrice = (amount, currency, eurRates) => {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0 || !currency || currency === "XAF") return "";
  const rate = currency === "EUR" ? 1 : eurRates?.[currency];
  if (!Number.isFinite(rate) || rate <= 0) return "";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: ["JPY","KRW","XOF"].includes(currency) ? 0 : 2 }).format((value / XAF_PER_EUR) * rate);
  } catch { return ""; }
};

const MAX_PRODUCT_ID_LENGTH = 24;

// Validation locale d'un ObjectId MongoDB (24 caractères hexadécimaux).
// Évite de dépendre d'une fonction non importée dans le frontend.
const isValidObjectId = (value) =>
  typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);
const MAX_REVIEW_NAME_LENGTH = 100;
const MAX_REVIEW_COMMENT_LENGTH = 2000;
const MAX_REPLY_LENGTH = 1000;
const MAX_REVIEW_IMAGES = 5;
const MAX_REVIEW_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_REVIEW_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Nettoyage défensif des textes saisis côté interface.
// Le backend doit refaire ces validations : cette fonction ne remplace pas la sécurité serveur.
const sanitizeText = (value, maxLength = 2000) => {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .trim()
    .slice(0, Math.max(0, Number(maxLength) || 2000));
};

// Ne montre pas au visiteur les détails techniques ou les réponses brutes du serveur.
const safeServerMessage = (error, fallback = "Une erreur est survenue. Réessayez.") => {
  const status = Number(error?.response?.status);
  if (status === 401 || status === 403) return "Veuillez vous reconnecter ou vérifier vos autorisations.";
  if (status === 413) return "Les fichiers envoyés sont trop volumineux.";
  if (status === 429) return "Trop de tentatives. Veuillez patienter avant de réessayer.";
  if (!error?.response) return "Impossible de contacter le serveur. Vérifiez votre connexion.";
  return fallback;
};

const safeParse = (value, fallback) => {
  if (typeof value !== "string" || !value.trim()) return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

// Authentification par cookie HttpOnly
// Le frontend ne lit plus le JWT.
// Le navigateur envoie automatiquement le cookie de session.
// Le backend reste responsable de la vérification de l'authentification.

axios.defaults.withCredentials = true;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    if (!config) return config;

    config.withCredentials = true;
    config.headers = config.headers || {};
    config.headers.Accept = "application/json";

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 || error?.response?.status === 403) {
      error.userMessage = "Accès refusé ou session expirée.";
    } else if (error?.code === "ECONNABORTED") {
      error.userMessage = "Le serveur met trop de temps à répondre.";
    } else if (!error?.response) {
      error.userMessage = "Impossible de contacter le serveur.";
    }

    return Promise.reject(error);
  }
);

const validateImageFiles = (files) => {
  const selected = Array.from(files || []);
  if (selected.length > MAX_REVIEW_IMAGES) {
    return {
      ok: false,
      message: `Vous pouvez sélectionner au maximum ${MAX_REVIEW_IMAGES} photos.`,
      files: [],
    };
  }

  for (const file of selected) {
    if (!ALLOWED_REVIEW_IMAGE_TYPES.has(file?.type)) {
      return {
        ok: false,
        message: "Format d'image non autorisé. Utilisez JPG, PNG ou WEBP.",
        files: [],
      };
    }
    if (file.size > MAX_REVIEW_IMAGE_SIZE) {
      return {
        ok: false,
        message: "Chaque image doit faire au maximum 5 Mo.",
        files: [],
      };
    }
  }

  return { ok: true, message: "", files: selected };
};

const normalizeProductId = (value) => {
  const id = typeof value === "string" ? value.trim() : "";
  return id.length <= MAX_PRODUCT_ID_LENGTH && isValidObjectId(id) ? id : "";
};

// Normalisation défensive des données produit reçues de l'API.
// Elle ne crée ni ne supprime aucun avis : elle évite seulement les erreurs
// d'affichage si le serveur renvoie un champ reviews qui n'est pas un tableau.
const normalizeProductReviews = (value) => Array.isArray(value) ? value : [];

const normalizeProductPayload = (value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return { ...value, reviews: normalizeProductReviews(value.reviews) };
};

// Événements GA4 : aucune donnée personnelle n'est envoyée à Google.
const trackProductGA4 = (eventName, product, quantity = 1) => {
  if (typeof window === "undefined" || typeof window.gtag !== "function" || !product) return;
  const price = Number(product.price);
  const safePrice = Number.isFinite(price) && price >= 0 ? price : 0;
  const safeQuantity = Math.max(1, Math.min(99, Number(quantity) || 1));
  window.gtag("event", eventName, {
    currency: "XAF",
    value: Number((safePrice * safeQuantity).toFixed(2)),
    items: [{
      item_id: String(product._id || ""),
      item_name: String(product.name || product.title || "Produit").slice(0, 150),
      item_category: String(product.category || "").slice(0, 100),
      price: safePrice,
      quantity: safeQuantity,
    }],
  });
};

function ProductDetails() {

const navigate = useNavigate();

// Notifications professionnelles locales : aucune modification des API métier.
const [notification, setNotification] = useState(null);
const notificationTimer = useRef(null);
const lastGA4ViewedProductId = useRef("");

// Détection pays + taux de change : utilisés exclusivement pour le rendu visuel.
const [visitorCurrency, setVisitorCurrency] = useState("XAF");
const [visitorRates, setVisitorRates] = useState(null);
const [currencyReady, setCurrencyReady] = useState(false);

useEffect(() => {
  const controller = new AbortController();
  const loadVisitorCurrency = async () => {
    try {
      const geoResponse = await fetch("https://ipapi.co/json/", { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!geoResponse.ok) throw new Error("Géolocalisation indisponible");
      const geo = await geoResponse.json();
      const country = String(geo?.country_code || "").toUpperCase();
      const currency = COUNTRY_CURRENCY[country] || "XAF";
      if (currency === "XAF" || currency === "XOF") {
        if (!controller.signal.aborted) { setVisitorCurrency(currency); setCurrencyReady(true); }
        return;
      }
      const ratesResponse = await fetch("https://api.frankfurter.app/latest?from=EUR", { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!ratesResponse.ok) throw new Error("Taux de change indisponibles");
      const ratesData = await ratesResponse.json();
      if (!controller.signal.aborted && Number.isFinite(ratesData?.rates?.[currency])) {
        setVisitorRates(ratesData.rates);
        setVisitorCurrency(currency);
      }
    } catch (error) {
      if (error?.name !== "AbortError") console.warn("Conversion locale indisponible : affichage conservé en FCFA.");
    } finally {
      if (!controller.signal.aborted) setCurrencyReady(true);
    }
  };
  loadVisitorCurrency();
  return () => controller.abort();
}, []);

const getVisitorPriceLabel = (amount) => {
  if (!currencyReady || visitorCurrency === "XAF") return "";
  return formatVisitorPrice(amount, visitorCurrency, visitorRates);
};

const notify = (message, type = "success") => {
  if (notificationTimer.current) window.clearTimeout(notificationTimer.current);
  setNotification({
    id: Date.now(),
    message: String(message || "Une opération est terminée."),
    type: ["success", "error", "warning", "info"].includes(type) ? type : "info",
  });
  notificationTimer.current = window.setTimeout(() => {
    setNotification(null);
    notificationTimer.current = null;
  }, 3600);
};

useEffect(() => () => {
  if (notificationTimer.current) window.clearTimeout(notificationTimer.current);
}, []);


   const [mobile, setMobile] = useState(
  () => typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(max-width: 768px)").matches
    : typeof window !== "undefined" && window.innerWidth <= 768
);

useEffect(() => {
  const handleViewportChange = () => {
    const width =
      window.visualViewport?.width ||
      document.documentElement?.clientWidth ||
      window.innerWidth;

    setMobile(width <= 768);
  };

  handleViewportChange();

  window.addEventListener("resize", handleViewportChange, { passive: true });
  window.addEventListener("orientationchange", handleViewportChange, { passive: true });
  window.visualViewport?.addEventListener("resize", handleViewportChange, { passive: true });

  return () => {
    window.removeEventListener("resize", handleViewportChange);
    window.removeEventListener("orientationchange", handleViewportChange);
    window.visualViewport?.removeEventListener("resize", handleViewportChange);
  };
}, []);

const getTimeAgo = (date) => {
  const seconds = Math.floor(
    (new Date() - new Date(date)) / 1000
  );

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);

  if (minutes < 1)
    return "à l'instant";

  if (minutes < 60)
    return `il y a ${minutes} min`;

  if (hours < 24)
    return `il y a ${hours} h`;

  if (days < 7)
    return `il y a ${days} jour${days > 1 ? "s" : ""}`;

  return `il y a ${weeks} semaine${weeks > 1 ? "s" : ""}`;
};

// =========================
// IDENTITÉ CLIENT ET CLÉS PANIER PARTAGÉES
// =========================
const readStoredProductUser = () => {
  try {
    const stored = safeParse(localStorage.getItem("user"), null);
    return stored && typeof stored === "object" && isValidObjectId(String(stored._id || ""))
      ? stored
      : null;
  } catch {
    return null;
  }
};

const getStableGuestId = () => {
  try {
    let guestId = localStorage.getItem("guestId");
    if (!guestId || !/^guest_[a-zA-Z0-9_-]{8,100}$/.test(guestId)) {
      guestId = `guest_${window.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
      localStorage.setItem("guestId", guestId);
    }
    return guestId;
  } catch {
    return `guest_session_${Date.now()}`;
  }
};

const getClientStorageId = () => readStoredProductUser()?._id || getStableGuestId();
const getCartStorageKey = () => `cart_${getClientStorageId()}`;
const getFavoritesStorageKey = () => `favorites_${getClientStorageId()}`;

const normalizeProductCart = (items) => {
  const merged = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== "object" || !isValidObjectId(String(item._id || ""))) continue;
    const id = String(item._id);
    const previous = merged.get(id);
    const quantity = Math.min(99, Math.max(1, Math.floor(Number(item.quantity) || 1)));
    merged.set(id, {
      ...(previous || {}),
      ...item,
      _id: id,
      quantity: Math.min(99, (Number(previous?.quantity) || 0) + quantity),
    });
  }
  return [...merged.values()];
};

// Synchronise le panier ProductDetails avec App, Boutique et Checkout.
// Le panier reste stocké localement : aucune donnée sensible ni validation
// de commande/paiement n'est déplacée côté client.
const saveAndSyncProductCart = (cart) => {
  const safeCart = normalizeProductCart(cart);
  const clientId = getClientStorageId();

  try {
    localStorage.setItem(`cart_${clientId}`, JSON.stringify(safeCart));
    localStorage.setItem(`checkoutCart_${clientId}`, JSON.stringify(safeCart));
    const totalQuantity = safeCart.reduce((total, item) => total + item.quantity, 0);
    localStorage.setItem("cartCount", String(totalQuantity));
  } catch (error) {
    console.warn("Sauvegarde locale du panier indisponible :", error);
  }

  window.dispatchEvent(new Event("cartUpdated"));
};

const { id } = useParams();

const [product, setProduct] =
  useState(null);

const [similarProducts,
setSimilarProducts] =
  useState([]);

// Chargement indépendant des recommandations similaires.
const [similarProductsLoading, setSimilarProductsLoading] = useState(true);

 const reviews = normalizeProductReviews(product?.reviews);

const totalReviews = reviews.length;

const fiveStars = reviews.filter(
(r) => r.rating === 5
).length;

const fourStars = reviews.filter(
(r) => r.rating === 4
).length;

const threeStars = reviews.filter(
(r) => r.rating === 3
).length;

const twoStars = reviews.filter(
(r) => r.rating === 2
).length;

const oneStar = reviews.filter(
(r) => r.rating === 1
).length;

const [reviewName,
setReviewName] =
  useState(() => String(readStoredProductUser()?.name || "").trim());

const [reviewComment,
setReviewComment] =
  useState("");

// Verrou anti-double-clic et état du bouton de publication.
const [reviewSubmitting, setReviewSubmitting] = useState(false);
const [reviewPublished, setReviewPublished] = useState(false);
const reviewSubmitLock = useRef(false);

  const [replyText,
setReplyText] =
useState("");

const [replyName, setReplyName] = useState(() =>
  String(readStoredProductUser()?.name || "").trim()
);

const [reviewRating,
setReviewRating] =
  useState(5);

  const [reviewImages,
setReviewImages] =
useState([]);

const [selectedImage,
setSelectedImage] =
useState(null);

const [openReply, setOpenReply] =
  useState(null);

// Verrou local anti-double-clic : la protection définitive des réactions
// reste assurée par le backend et son identité visiteur/client.
const reactionLocks = useRef(new Set());
const [reactionLoading, setReactionLoading] = useState({});

const toggleReviewReaction = async (reviewId, reaction) => {
  const safeReviewId = String(reviewId || "");
  const safeProductId = normalizeProductId(product?._id);
  if (!safeProductId || !safeReviewId || !["like", "dislike"].includes(reaction)) return;
  if (reactionLocks.current.has(safeReviewId)) return;

  reactionLocks.current.add(safeReviewId);
  setReactionLoading((current) => ({ ...current, [safeReviewId]: true }));

  try {
    const response = await api.put(
      `/api/product/${encodeURIComponent(safeProductId)}/review/${encodeURIComponent(safeReviewId)}/${reaction}`
    );

    setProduct((current) => current ? ({
      ...current,
      reviews: (current.reviews || []).map((item) =>
        String(item._id) === safeReviewId
          ? {
              ...item,
              likes: Array(Math.max(0, Number(response?.data?.likes) || 0)).fill("liked"),
              dislikes: Array(Math.max(0, Number(response?.data?.dislikes) || 0)).fill("disliked"),
            }
          : item
      ),
    }) : current);
  } catch (err) {
    if (import.meta.env?.DEV) {
      console.warn(
        "ProductDetails: action sur avis échouée.",
        err?.userMessage || err?.message || "Erreur réseau"
      );
    }
  } finally {
    reactionLocks.current.delete(safeReviewId);
    setReactionLoading((current) => {
      const next = { ...current };
      delete next[safeReviewId];
      return next;
    });
  }
};

  const [clickSound] = useState(
  () => new Audio("/sounds/click.mp3")
);

const playClick = () => {
  clickSound.currentTime = 0;
  clickSound.volume = 0.5;
  clickSound.play().catch(() => {});
};

const openProduct = (_id) => {
  playClick();

  navigate(`/product/${_id}`);

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};

const [showAllReviews, setShowAllReviews] = useState(false);
const [showReviewsSection, setShowReviewsSection] = useState(false);
const [imageZoom, setImageZoom] = useState(1);
const [showFullDescription, setShowFullDescription] = useState(false);

// Visionneuse adaptée à iOS : fermeture clavier/Echap et blocage du scroll arrière-plan.
useEffect(() => {
  if (!selectedImage) return undefined;

  const previousBodyOverflow = document.body.style.overflow;
  const previousBodyPosition = document.body.style.position;
  const previousBodyWidth = document.body.style.width;
  const scrollY = window.scrollY || window.pageYOffset || 0;

  document.body.style.overflow = "hidden";
  document.body.style.position = "fixed";
  document.body.style.width = "100%";
  document.body.style.top = `-${scrollY}px`;

  const handleViewerKeyDown = (event) => {
    if (event.key === "Escape") {
      setImageZoom(1);
      setSelectedImage(null);
    }
  };

  window.addEventListener("keydown", handleViewerKeyDown);

  return () => {
    document.body.style.overflow = previousBodyOverflow;
    document.body.style.position = previousBodyPosition;
    document.body.style.width = previousBodyWidth;
    document.body.style.top = "";
    window.removeEventListener("keydown", handleViewerKeyDown);
    window.scrollTo(0, scrollY);
  };
}, [selectedImage]);

// Affichage uniquement : ne modifie jamais le vrai prix utilisé par le panier/commande.
const getDisplayReferencePrice = (currentPrice) => {
  const price = Number(currentPrice) || 0;
  if (!price) return null;

  const reference = Math.ceil((price * 1.25) / 500) * 500;
  return reference > price ? reference : price + 500;
};


const getProduct = async () => {
  const safeId = normalizeProductId(id);
  setProduct(null);
  setSimilarProducts([]);
  setSimilarProductsLoading(true);

  if (!safeId) {
    setSimilarProductsLoading(false);
    return;
  }

  try {
    const res = await api.get(`/api/product/${encodeURIComponent(safeId)}`);
    if (!res?.data || typeof res.data !== "object") {
      throw new Error("Réponse produit invalide.");
    }

    const normalizedProduct = normalizeProductPayload(res?.data);
    if (!normalizedProduct) throw new Error("Réponse produit invalide.");
    setProduct(normalizedProduct);

    try {
      const response = await api.get("/api/products");
      const productList = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.products)
        ? response.data.products
        : [];

      const similar = productList
        .filter((item) => item && typeof item === "object" && item.category === normalizedProduct.category && String(item._id) !== String(normalizedProduct._id))
        .map((item) => normalizeProductPayload(item))
        .filter(Boolean);
      const shuffledSimilar = [...similar].sort(() => Math.random() - 0.5);
      setSimilarProducts(shuffledSimilar);
    } catch (similarError) {
      if (import.meta.env?.DEV) {
        console.warn(
          "ProductDetails: échec du chargement des produits similaires.",
          similarError?.userMessage || similarError?.message || "Erreur réseau"
        );
      }
      setSimilarProducts([]);
    } finally {
      setSimilarProductsLoading(false);
    }
  } catch (error) {
    if (import.meta.env?.DEV) {
      console.warn(
        "ProductDetails: échec du chargement du produit.",
        error?.userMessage || error?.message || "Erreur réseau"
      );
    }
    setSimilarProductsLoading(false);
  }
};

// =========================
// LOAD PRODUCT
// =========================

useEffect(() => {

  getProduct();

}, [id]);

// GA4 : une seule vue produit par identifiant pendant le montage de cette fiche.
useEffect(() => {
  const productId = String(product?._id || "");
  if (!productId || lastGA4ViewedProductId.current === productId) return;
  lastGA4ViewedProductId.current = productId;
  trackProductGA4("view_item", product, 1);
}, [product]);

useEffect(() => {
  lastGA4ViewedProductId.current = "";
}, [id]);

useEffect(() => {
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}, [id]);

// =========================
// LOADING
// =========================

if (!product)
  return (
    <>
      <style>{`
        @keyframes ksSkeletonShimmer {
          0% { background-position: 180% 0; }
          100% { background-position: -180% 0; }
        }
        .ks-product-skeleton {
          background: linear-gradient(90deg, #eef0f3 25%, #f8fafc 38%, #eef0f3 62%);
          background-size: 400% 100%;
          animation: ksSkeletonShimmer 1.35s ease-in-out infinite;
          border-radius: 10px;
        }
        @media (prefers-reduced-motion: reduce) {
          .ks-product-skeleton { animation: none; }
        }
      `}</style>
      <main aria-label="Chargement de la fiche produit" aria-busy="true" style={{ width: "100%", maxWidth: "1240px", boxSizing: "border-box", margin: "0 auto", padding: mobile ? "18px 12px 36px" : "32px 22px 50px" }}>
        <div className="ks-product-skeleton" style={{ width: "110px", height: "14px", marginBottom: "22px" }} />
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "minmax(0, 1.05fr) minmax(0, .95fr)", gap: mobile ? "18px" : "34px", alignItems: "start" }}>
          <div className="ks-product-skeleton" style={{ width: "100%", aspectRatio: mobile ? "1 / 1" : "1 / .88", borderRadius: "18px" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", paddingTop: mobile ? "0" : "8px" }}>
            <div className="ks-product-skeleton" style={{ width: "32%", height: "13px" }} />
            <div className="ks-product-skeleton" style={{ width: "88%", height: mobile ? "25px" : "32px" }} />
            <div className="ks-product-skeleton" style={{ width: "58%", height: "18px" }} />
            <div className="ks-product-skeleton" style={{ width: "42%", height: "30px", marginTop: "8px" }} />
            <div style={{ display: "grid", gap: "9px", marginTop: "8px" }}>{[1, 2, 3].map((line) => <div key={line} className="ks-product-skeleton" style={{ width: line === 3 ? "62%" : "100%", height: "12px" }} />)}</div>
            <div style={{ display: "flex", gap: "10px", marginTop: "12px" }}><div className="ks-product-skeleton" style={{ height: "48px", flex: 1, borderRadius: "12px" }} /><div className="ks-product-skeleton" style={{ height: "48px", width: "54px", borderRadius: "12px" }} /></div>
          </div>
        </div>
        <section style={{ marginTop: mobile ? "30px" : "46px" }}>
          <div className="ks-product-skeleton" style={{ width: "190px", height: "22px", marginBottom: "16px" }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: mobile ? "10px" : "16px" }}>
            {[1, 2, 3, 4].map((card) => <div key={card} style={{ background: "#fff", border: "1px solid #edf0f4", borderRadius: "16px", padding: "12px" }}><div className="ks-product-skeleton" style={{ width: "100%", aspectRatio: "1 / .82", marginBottom: "12px" }} /><div className="ks-product-skeleton" style={{ width: "88%", height: "13px", marginBottom: "9px" }} /><div className="ks-product-skeleton" style={{ width: "48%", height: "15px" }} /></div>)}
          </div>
        </section>
        <p style={{ textAlign: "center", color: "#64748b", fontSize: "12px", fontWeight: 600, marginTop: "22px" }}>Chargement de votre produit…</p>
      </main>
    </>
  );

    const productUrl = `https://konanshopping.com/product/${encodeURIComponent(String(product._id || ""))}`;

// Identité locale utilisée uniquement pour afficher les actions de réponse.
// Les autorisations réelles doivent toujours rester vérifiées par le backend.
const user = readStoredProductUser();

const productImage =
  product?.image ||
  (Array.isArray(product?.images) ? product.images[0] : "") ||
  "/logo.jpg";

// Seules les notes réelles et valides sont utilisées pour le SEO.
// Aucun avis n'est créé artificiellement lorsqu'un produit n'en possède pas.
const validProductReviews = Array.isArray(product?.reviews)
  ? product.reviews.filter((review) => {
      const value = Number(review?.rating);
      return Number.isFinite(value) && value >= 1 && value <= 5;
    })
  : [];

const pageAverageRating =
  validProductReviews.length > 0
    ? (
        validProductReviews.reduce(
          (total, review) => total + Number(review.rating),
          0
        ) / validProductReviews.length
      ).toFixed(1)
    : 0;
const fullProductDescription = getProductDescription(product);
const descriptionLimit = mobile ? 175 : 300;
const displayedProductDescription =
  showFullDescription || fullProductDescription.length <= descriptionLimit
    ? fullProductDescription
    : `${fullProductDescription.slice(0, descriptionLimit).trim()}…`;

const displayReferencePrice = getDisplayReferencePrice(product.price);


// =========================
// ADD TO CART
// =========================

const addToCart = () => {

  const storedCart = safeParse(
    localStorage.getItem(getCartStorageKey()),
    []
  );

  const cart = normalizeProductCart(storedCart);

  const existing =
    cart.find(
      (item) =>
        item._id === product._id
    );

  if (existing) {

    // Force une addition numérique même si une ancienne version du panier
    // a enregistré quantity sous forme de chaîne de caractères.
    const currentQuantity = Number(existing.quantity);
    existing.quantity = Math.min(
      99,
      (Number.isFinite(currentQuantity) && currentQuantity > 0
        ? currentQuantity
        : 0) + 1
    );

  }

  else {

    cart.push({

      ...product,

      quantity: 1,

    });

  }

  saveAndSyncProductCart(cart);
  trackProductGA4("add_to_cart", product, 1);

  notify("Produit ajouté au panier avec succès.", "success");

};

// =========================
// FAVORITES
// =========================

const addToFavorites = () => {

  let favorites = safeParse(
    localStorage.getItem(getFavoritesStorageKey()),
    []
  );

  if (!Array.isArray(favorites)) {
    favorites = [];
  }

  const exists =
    favorites.find(
      (item) =>
        item._id === product._id
    );

  if (exists) {

    favorites =
      favorites.filter(
        (item) =>
          item._id !== product._id
      );

  }

  else {

    favorites.push(product);

  }

  localStorage.setItem(

    getFavoritesStorageKey(),

    JSON.stringify(favorites)

  );

  window.dispatchEvent(
    new Event(
      "favoritesUpdated"
    )
  );

};

// =========================
// REVIEW
// =========================

const submitReview =
async () => {

  const safeProductId = normalizeProductId(id);
  // Le nom du client connecté peut arriver après le premier rendu.
  // On privilégie le profil chargé sans modifier les appels API ni l'authentification.
  const reviewNameSource = user?.name || reviewName;
  const safeReviewName = sanitizeText(
    reviewNameSource,
    MAX_REVIEW_NAME_LENGTH
  );
  const safeReviewComment = sanitizeText(
    reviewComment,
    MAX_REVIEW_COMMENT_LENGTH
  );
  const numericRating = Number(reviewRating);

  if (
    !safeProductId ||
    !safeReviewName ||
    !safeReviewComment ||
    !Number.isInteger(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    notify("Veuillez remplir correctement tous les champs.", "warning");
    return;
  }

  const imageValidation = validateImageFiles(reviewImages);

  if (!imageValidation.ok) {
    notify(imageValidation.message, "warning");
    return;
  }

  if (reviewSubmitLock.current || reviewPublished) return;
  reviewSubmitLock.current = true;
  setReviewSubmitting(true);
  let reviewWasPublished = false;

  // Retour haptique bref sur les appareils compatibles.
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([28, 18, 38]);
    }
  } catch (_) {
    // La vibration est facultative et ne bloque jamais la publication.
  }

  try {

    // FORM DATA

    const formData = new FormData();

    formData.append(
      "name",
      safeReviewName
    );

    formData.append(
      "rating",
      String(numericRating)
    );

    formData.append(
      "comment",
      safeReviewComment
    );

    imageValidation.files.forEach(
      (image) => {
        formData.append(
          "images",
          image
        );
      }
    );

    const reviewResponse = await api.post(
      `/api/product/${encodeURIComponent(safeProductId)}/review`,
      formData
    );

    // Mise à jour locale immédiate : aucune navigation ni rechargement de page.
    if (reviewResponse?.data && typeof reviewResponse.data === "object") {
      setProduct(normalizeProductPayload(reviewResponse.data) || product);
    }

    notify("Votre avis a été publié avec succès.", "success");
    reviewWasPublished = true;
    setReviewPublished(true);

    // RESET FORM

    setReviewName(user ? String(user.name || reviewNameSource || "") : "");
    setReviewComment("");
    setReviewRating(5);
    setReviewImages([]);

    // Le produit est déjà actualisé avec la réponse du serveur ci-dessus.

  }

  catch (err) {
    if (import.meta.env?.DEV) {
      console.warn(
        "ProductDetails: échec de publication de l'avis.",
        err?.userMessage || err?.message || "Erreur réseau"
      );
    }

    notify(
      safeServerMessage(err, err?.userMessage || "Erreur lors de la publication de l’avis."),
      "error"
    );
  } finally {
    setReviewSubmitting(false);
    if (!reviewWasPublished) reviewSubmitLock.current = false;
  }

};

// =====================================================
// 🛍️ KONAN SHOPPING CAMEROUN
// DESCRIPTION PREMIUM ET PROFESSIONNELLE PAR CATÉGORIE
// =====================================================

function getProductDescription(product) {

  // ==========================================
  // INFORMATIONS PRINCIPALES
  // ==========================================

  const name =
    product?.name?.trim() ||
    "Ce produit";

  const category =
    product?.category?.trim() ||
    "";

  const price =
    Number(
      product?.promoPrice ??
      product?.price ??
      product?.originalPrice ??
      0
    ) || 0;

  const formattedPrice =
    price > 0
      ? new Intl.NumberFormat(
          "fr-FR"
        ).format(price)
      : null;


  // ==========================================
  // 💰 PRIX
  // ==========================================

  const priceText = formattedPrice
    ? `Disponible au prix de ${formattedPrice} FCFA.`
    : "Prix disponible sur demande.";


  // ==========================================
  // 🚚 LIVRAISON KONAN SHOPPING
  // ==========================================

  const deliveryText =
    `Commandez dès maintenant sur Konan Shopping Cameroun et profitez d'une expérience d'achat simple, rapide et sécurisée. Notre équipe vous accompagne tout au long de votre commande afin de vous garantir un excellent service et une livraison adaptée à vos besoins.`;


  // ==========================================
  // 📞 CONFIRMATION TAILLE VÊTEMENTS
  // ==========================================

  const sizeText =
    `Disponible en différentes tailles selon le modèle et les disponibilités. Afin de vous garantir la taille la plus adaptée, notre équipe vous contactera directement après votre commande pour confirmer votre taille avant la préparation et la livraison de votre article.`;


  // ==========================================
  // 👟 CONFIRMATION POINTURE CHAUSSURES
  // ==========================================

  const shoeSizeText =
    `Disponible en différentes pointures selon les modèles et les disponibilités. Après votre commande, notre équipe vous contactera directement afin de confirmer votre pointure avant la préparation de votre commande. Cette étape nous permet de vous livrer la pointure la plus adaptée et d'améliorer votre expérience d'achat.`;


  // ==========================================
  // 👕 DESCRIPTION PREMIUM VÊTEMENTS
  // ==========================================

  const clothingText = (type) =>
    `Découvrez ${name}, un(e) ${type} soigneusement sélectionné(e) par Konan Shopping Cameroun pour répondre aux exigences de style, de confort et de qualité de nos clients.

Pensé(e) pour s'intégrer facilement à votre quotidien, ce modèle vous permet de compléter votre garde-robe avec une pièce tendance, pratique et agréable à porter. Sa conception et son style en font un excellent choix pour différentes occasions, selon le modèle sélectionné.

${sizeText}

${priceText}

${deliveryText}`;


  // ==========================================
  // 👟 DESCRIPTION PREMIUM CHAUSSURES
  // ==========================================

  const shoeText = (type) =>
    `Découvrez ${name}, un(e) ${type} soigneusement sélectionné(e) par Konan Shopping Cameroun pour son style, son confort et son excellent potentiel d'utilisation au quotidien.

Ce modèle est idéal pour celles et ceux qui recherchent une chaussure capable d'apporter une touche moderne à leur look tout en restant confortable et pratique. Que ce soit pour vos sorties, votre quotidien ou pour compléter une tenue particulière, ${name} constitue un choix élégant et tendance.

${shoeSizeText}

${priceText}

${deliveryText}`;


  // ==========================================
  // 📝 DESCRIPTION PAR CATÉGORIE
  // ==========================================

  const descriptions = {


    // ==========================================
    // 👕 VÊTEMENTS & MODE
    // ==========================================

    "T-shirts":
      clothingText("T-shirt"),

    "Chemises":
      clothingText("chemise"),

    "Blouses":
      clothingText("blouse"),

    "Polos":
      clothingText("polo"),

    "Débardeurs":
      clothingText("débardeur"),

    "Pulls":
      clothingText("pull"),

    "Gilets":
      clothingText("gilet"),

    "Sweats":
      clothingText("sweat"),

    "Hoodies":
      clothingText("hoodie"),

    "Vestes":
      clothingText("veste"),

    "Blousons":
      clothingText("blouson"),

    "Manteaux":
      clothingText("manteau"),

    "Costumes":
      clothingText("costume"),

    "Blazers":
      clothingText("blazer"),

    "Robes":
      clothingText("robe"),

    "Jupes":
      clothingText("jupe"),

    "Pantalons":
      clothingText("pantalon"),

    "Jeans":
      clothingText("jean"),

    "Leggings":
      clothingText("legging"),

    "Shorts":
      clothingText("short"),

    "Combinaisons":
      clothingText("combinaison"),

    "Pyjamas":
      clothingText("pyjama"),

    "Sous-vêtements":
      clothingText("article de sous-vêtement"),

    "Lingerie":
      clothingText("article de lingerie"),

    "Chaussettes":
      `Découvrez ${name}, un article soigneusement sélectionné pour apporter confort et praticité à votre quotidien.

Grâce à son utilisation simple et agréable, ce produit constitue un excellent complément à votre garde-robe et à vos tenues.

${priceText}

${deliveryText}`,

    "Maillots de bain":
      clothingText("maillot de bain"),

    "Vêtements de sport":
      clothingText("vêtement de sport"),

    "Tenues de yoga":
      clothingText("tenue de yoga"),

    "Mode homme":
      `Découvrez ${name}, un article de mode pour homme sélectionné avec soin par Konan Shopping Cameroun.

Alliant style, confort et praticité, ce produit est idéal pour accompagner votre quotidien et vous aider à composer un look qui correspond à vos envies.

${sizeText}

${priceText}

${deliveryText}`,

    "Mode femme":
      `Découvrez ${name}, un article de mode pour femme soigneusement sélectionné pour celles qui souhaitent associer élégance, confort et tendance.

Son style polyvalent permet de l'intégrer facilement à différentes tenues et de l'adapter à votre quotidien selon vos envies.

${sizeText}

${priceText}

${deliveryText}`,

    "Mode enfant":
      `Découvrez ${name}, un article spécialement sélectionné pour accompagner les enfants avec confort et style.

Notre objectif est de proposer des articles pratiques et adaptés au quotidien, tout en tenant compte des besoins liés au confort et à la taille.

${sizeText}

${priceText}

${deliveryText}`,

    "Mode bébé":
      `Découvrez ${name}, un article soigneusement sélectionné pour le confort et le bien-être des bébés.

Pratique et adapté au quotidien, il constitue un excellent choix pour accompagner votre enfant avec confort.

${sizeText}

${priceText}

${deliveryText}`,


    // ==========================================
    // 👟 CHAUSSURES
    // ==========================================

    "Chaussures":
      shoeText("chaussure"),

    "Baskets":
      shoeText("basket"),

    "Chaussures de ville":
      shoeText("chaussure de ville"),

    "Bottes":
      shoeText("botte"),

    "Bottines":
      shoeText("bottine"),

    "Sandales":
      shoeText("sandale"),

    "Mocassins":
      shoeText("mocassin"),

    "Escarpins":
      shoeText("escarpin"),

    "Ballerines":
      shoeText("ballerine"),

    "Claquettes":
      shoeText("claquette"),


    // ==========================================
    // 👜 SACS & VOYAGES
    // ==========================================

    "Sacs à main":
      `Découvrez ${name}, un sac à main soigneusement sélectionné pour associer élégance, praticité et confort d'utilisation.

Idéal pour transporter vos essentiels tout en apportant une touche raffinée à votre style, ce modèle peut accompagner vos sorties, vos déplacements et votre quotidien selon vos besoins.

${priceText}

${deliveryText}`,

    "Sacs à dos":
      `Découvrez ${name}, un sac à dos pratique et polyvalent conçu pour accompagner vos déplacements au quotidien.

Il constitue une solution idéale pour transporter et organiser vos effets personnels à l'école, au travail, lors de vos sorties ou pendant vos déplacements.

${priceText}

${deliveryText}`,

    "Sacs de voyage":
      `Découvrez ${name}, un sac de voyage pratique et spacieux, sélectionné pour vous accompagner lors de vos déplacements.

Il offre une solution adaptée pour transporter vos effets personnels et préparer vos voyages avec davantage de simplicité.

${priceText}

${deliveryText}`,

    "Valises":
      `Découvrez ${name}, une valise sélectionnée pour faciliter l'organisation et le transport de vos affaires pendant vos déplacements.

Pratique et adaptée aux besoins du voyage, elle constitue un excellent choix pour préparer vos effets personnels avec plus de sérénité.

${priceText}

${deliveryText}`,

    "Portefeuilles":
      `Découvrez ${name}, un portefeuille pratique et élégant permettant d'organiser vos cartes, votre argent et vos documents essentiels.

Un accessoire idéal pour accompagner votre quotidien tout en apportant une touche de style à vos essentiels.

${priceText}

${deliveryText}`,


    // ==========================================
    // ⌚ ACCESSOIRES DE MODE
    // ==========================================

    "Ceintures":
      `Découvrez ${name}, une ceinture soigneusement sélectionnée pour compléter vos tenues avec élégance.

Pratique et polyvalente, elle vous permet d'ajouter une finition soignée à votre look tout en répondant aux besoins du quotidien.

${priceText}

${deliveryText}`,

    "Montres":
      `Découvrez ${name}, une montre sélectionnée pour son élégance et son style.

Plus qu'un simple accessoire, elle constitue un élément capable de compléter votre tenue et d'apporter une touche moderne à votre apparence.

${priceText}

${deliveryText}`,

    "Bijoux":
      `Découvrez ${name}, un bijou soigneusement sélectionné pour apporter une touche d'élégance et de personnalité à votre style.

Idéal pour compléter une tenue ou pour offrir, cet article vous permet de mettre en valeur votre look selon vos envies.

${priceText}

${deliveryText}`,

    "Lunettes":
      `Découvrez ${name}, un accessoire tendance sélectionné pour compléter votre style.

Son design et son utilisation permettent d'apporter une touche moderne à votre apparence et de s'intégrer facilement à différentes tenues.

${priceText}

${deliveryText}`,

    "Casquettes":
      `Découvrez ${name}, une casquette tendance et pratique, idéale pour compléter votre style au quotidien.

Elle constitue un excellent accessoire pour apporter une touche moderne et décontractée à vos tenues.

${priceText}

${deliveryText}`,

    "Chapeaux":
      `Découvrez ${name}, un chapeau soigneusement sélectionné pour compléter votre tenue avec élégance.

Son style permet d'apporter une touche distinctive à votre apparence et de créer un look plus personnel.

${priceText}

${deliveryText}`,

    "Écharpes":
      `Découvrez ${name}, une écharpe pratique et élégante, idéale pour compléter votre tenue avec style.

Elle peut accompagner différentes tenues et apporter davantage de confort selon vos besoins.

${priceText}

${deliveryText}`,

    "Foulards":
      `Découvrez ${name}, un foulard élégant et polyvalent qui vous permet d'ajouter une touche personnelle à votre style.

Un accessoire pratique pour varier vos tenues et exprimer votre élégance selon vos envies.

${priceText}

${deliveryText}`,

    "Gants":
      `Découvrez ${name}, une paire de gants sélectionnée pour associer confort et praticité.

Un accessoire utile et élégant pour compléter votre tenue et accompagner votre quotidien.

${priceText}

${deliveryText}`,

    "Accessoires":
      `Découvrez ${name}, un accessoire soigneusement sélectionné par Konan Shopping Cameroun.

Pratique et utile, il est conçu pour répondre à vos besoins et compléter votre équipement ou votre quotidien.

${priceText}

${deliveryText}`,

    "Accessoires de mode":
      `Découvrez ${name}, un accessoire de mode soigneusement sélectionné pour compléter votre style.

Il vous permet d'apporter une touche personnelle et élégante à votre look tout en restant pratique au quotidien.

${priceText}

${deliveryText}`,


    // ==========================================
    // ✨ COLLECTIONS
    // ==========================================

    "Luxe":
      `Découvrez ${name}, un article de notre collection Luxe, sélectionné pour les clients à la recherche d'un produit au style élégant et premium.

Cette sélection met en avant des articles capables d'apporter une touche distinctive à votre quotidien et à votre style.

${priceText}

${deliveryText}`,

    "Nouveautés":
      `Découvrez ${name}, l'une des nouveautés disponibles sur Konan Shopping Cameroun.

Notre sélection de nouveautés vous permet de découvrir régulièrement des articles tendance et soigneusement choisis pour répondre à vos besoins.

${priceText}

${deliveryText}`,

    "Promotions":
      `Profitez de ${name}, actuellement proposé dans le cadre de nos offres promotionnelles.

C'est une excellente occasion de commander un article soigneusement sélectionné à un prix avantageux, tout en bénéficiant du service Konan Shopping Cameroun.

${priceText}

${deliveryText}`
  };


  // ==========================================
  // 🔎 RECHERCHE DE LA CATÉGORIE
  // ==========================================

  const categoryKey =
    Object.keys(descriptions).find(
      (key) =>
        key
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
        ===
        category
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
    );


  // ==========================================
  // 🌟 DESCRIPTION PAR DÉFAUT
  // ==========================================

  return (
    descriptions[categoryKey] ||

    `Découvrez ${name}, un produit soigneusement sélectionné par Konan Shopping Cameroun pour répondre aux besoins de nos clients.

Nous mettons un point d'honneur à proposer des articles pratiques, tendance et accessibles, afin de vous offrir une expérience d'achat simple et agréable.

${priceText}

${deliveryText}`
  );
}


return (

<>

<style>{`
  @keyframes ksNotificationIn { from { opacity: 0; transform: translate3d(0,-12px,0) scale(.98); } to { opacity: 1; transform: translate3d(0,0,0) scale(1); } }
  @keyframes ksNotificationProgress { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  .ks-professional-notification { position: fixed; z-index: 10050; top: max(16px, env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right)); width: min(420px, calc(100vw - 32px)); display: flex; align-items: flex-start; gap: 12px; padding: 15px 16px 17px; border: 1px solid rgba(148,163,184,.22); border-radius: 16px; background: rgba(255,255,255,.97); box-shadow: 0 18px 55px rgba(15,23,42,.18), 0 3px 10px rgba(15,23,42,.06); color: #172033; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); animation: ksNotificationIn .24s cubic-bezier(.2,.8,.2,1) both; overflow: hidden; }
  .ks-professional-notification__icon { width: 34px; height: 34px; flex: 0 0 34px; display: grid; place-items: center; border-radius: 11px; font-size: 17px; font-weight: 900; }
  .ks-professional-notification__close { border: 0; background: transparent; color: #64748b; padding: 2px 4px; margin: -2px -4px 0 auto; cursor: pointer; font-size: 19px; line-height: 1; }
  .ks-professional-notification__progress { position: absolute; left: 0; bottom: 0; height: 3px; width: 100%; transform-origin: left; animation: ksNotificationProgress 3.6s linear forwards; }
  @media (max-width: 600px) { .ks-professional-notification { top: max(10px, env(safe-area-inset-top)); right: 10px; width: calc(100vw - 20px); padding: 13px 14px 15px; border-radius: 14px; } }
  @media (prefers-reduced-motion: reduce) { .ks-professional-notification, .ks-professional-notification__progress { animation: none; } }
`}</style>

{notification && (
  <div key={notification.id} className="ks-professional-notification" role={notification.type === "error" ? "alert" : "status"} aria-live={notification.type === "error" ? "assertive" : "polite"}>
    <div className="ks-professional-notification__icon" style={{ background: notification.type === "success" ? "#ecfdf5" : notification.type === "error" ? "#fef2f2" : notification.type === "warning" ? "#fffbeb" : "#eff6ff", color: notification.type === "success" ? "#059669" : notification.type === "error" ? "#dc2626" : notification.type === "warning" ? "#d97706" : "#2563eb" }}>
      {notification.type === "success" ? "✓" : notification.type === "error" ? "!" : notification.type === "warning" ? "⚠" : "i"}
    </div>
    <div style={{ minWidth: 0, flex: 1 }}>
      <div style={{ fontSize: "13px", fontWeight: 850, marginBottom: "3px", color: "#111827" }}>{notification.type === "success" ? "Opération réussie" : notification.type === "error" ? "Une erreur est survenue" : notification.type === "warning" ? "Vérification nécessaire" : "Information"}</div>
      <div style={{ fontSize: "13px", lineHeight: 1.5, color: "#475569", overflowWrap: "anywhere" }}>{notification.message}</div>
    </div>
    <button type="button" className="ks-professional-notification__close" aria-label="Fermer la notification" onClick={() => { if (notificationTimer.current) window.clearTimeout(notificationTimer.current); notificationTimer.current = null; setNotification(null); }}>×</button>
    <div className="ks-professional-notification__progress" style={{ background: notification.type === "success" ? "#10b981" : notification.type === "error" ? "#ef4444" : notification.type === "warning" ? "#f59e0b" : "#3b82f6" }} />
  </div>
)}

<SeoProduct
  product={{
    ...product,
    // La description réellement affichée sur la fiche est aussi fournie
    // aux métadonnées si le produit ne possède pas de description propre.
    description:
      typeof product.description === "string" && product.description.trim()
        ? product.description
        : fullProductDescription,
  }}
  productUrl={productUrl}
  productImage={productImage}
  averageRating={pageAverageRating}
/>

 <SeoBreadcrumb
      pageUrl={productUrl}
      items={[
        {
          name: "Accueil",
          url: "https://konanshopping.com/",
        },
        {
          name: "Boutique",
          url: "https://konanshopping.com/boutique",
        },
        ...(product.category
          ? [
              {
                name: product.category,
                url: "https://konanshopping.com/boutique",
              },
            ]
          : []),
        {
          name: product.name,
          url: productUrl,
        },
      ]}
    />

<div
  className="ks-product-details-root"
  style={{
    minHeight: "100vh",
    minHeight: "100svh",

    background:
      "linear-gradient(135deg,#f8fafc,color-mix(in srgb, var(--season-primary, #2563eb) 8%, white))",

    padding: mobile
      ? "max(8px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left))"
      : "clamp(18px, 2.2vw, 32px)",

    width: "100%",
    maxWidth: "1600px",
    margin: "0 auto",
    overflowX: "clip",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  }}
>

{/* BACK */}

<button
  onClick={() => navigate(-1)}
  style={{
    border: "none",
    background: "transparent",
    color: "var(--season-primary, #2563eb)",
    fontWeight: "700",
    fontSize: mobile ? "15px" : "14px",
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
    marginBottom: mobile ? "8px" : "0",
  }}
>
  ← Retour
</button>

{/* PRODUCT CARD */}

<div
  style={{
    marginTop: "18px",

    background: "#fff",

    borderRadius: mobile ? "20px" : "24px",

    padding: mobile ? "12px" : "22px",

    display: "grid",

    gridTemplateColumns:
      mobile
        ? "1fr"
        : "1fr 1fr",

    gap: mobile ? "16px" : "24px",

    width: "100%",

    boxSizing: "border-box",

    overflow: "hidden",

    boxShadow:
      "0 10px 30px rgba(0,0,0,0.05)",
  }}
>

{/* IMAGE */}

<div
  style={{
    width: "100%",
    height: mobile
      ? "min(92vw, 560px)"
      : "clamp(320px, 42vw, 620px)",
    aspectRatio: "1 / 1",
    minHeight: 0,

    overflow: "hidden",
    borderRadius: mobile ? "18px" : "22px",

    background: "#ffffff",

    position: "relative",

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    boxSizing: "border-box",

    WebkitOverflowScrolling: "touch",
  }}
>

<img
  src={typeof product.image === "string" && product.image ? product.image : "/logo.jpg"}
  alt={product.name || "Produit Konan Shopping"}
  fetchPriority="high"
  decoding="async"

  onClick={() => {
    playClick();
    setImageZoom(1);
    setSelectedImage(product.image);
  }}

  style={{
    display: "block",

    width: "100%",
    height: "100%",

    maxWidth: "100%",
    maxHeight: "100%",

    objectFit: "cover",

    padding: 0,
    margin: 0,

    boxSizing: "border-box",

    transition: "transform 0.4s ease",
    cursor: "zoom-in",

    WebkitTapHighlightColor: "transparent",
    WebkitUserSelect: "none",
    userSelect: "none",

    touchAction: "manipulation",
  }}

  onMouseEnter={(e) => {
    if (!mobile) {
      e.currentTarget.style.transform =
        "scale(1.05)";
    }
  }}

  onMouseLeave={(e) => {
    e.currentTarget.style.transform =
      "scale(1)";
  }}
/>

</div>

{/* CONTENT */}

<div
  style={{
    width: "100%",
    minWidth: 0,
    overflow: "hidden",
    boxSizing: "border-box",
  }}
>

<p
  style={{
    display: "flex",
    alignItems: "center",
    gap: "6px",

    color: "#6b7280",

    fontSize: mobile ? "14px" : "13px",

    marginBottom: "10px",

    fontWeight: "600",

    flexWrap: "wrap",
  }}
>
<FaGem /> {product.category}
</p>

<h1
  style={{
    fontSize: mobile ? "clamp(22px, 7vw, 30px)" : "clamp(30px, 3vw, 38px)",

    marginBottom: "16px",

    color: "#111827",

    fontWeight: "900",

    lineHeight: "1.2",

    wordBreak: "break-word",
  }}
>
  {product.name}
</h1>

<div
  style={{
    display: "flex",

    alignItems: mobile ? "flex-start" : "center",

    justifyContent: "space-between",

    flexDirection: mobile ? "column" : "row",

    gap: mobile ? "15px" : "12px",

    marginBottom: "20px",

    width: "100%",
  }}
>

{/* LEFT */}

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "12px",

    flexWrap: "wrap",
  }}
>

{/* STARS */}

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "4px",

    background:
      "linear-gradient(135deg,#fff7ed,#fffbeb)",

    padding: mobile ? "7px 10px" : "8px 12px",

    borderRadius: "999px",

    border:
      "1px solid rgba(245,158,11,0.15)",

    boxShadow:
      "0 4px 12px rgba(245,158,11,0.08)",
  }}
>

{[...Array(5)].map((_, index) => {

const averageRating =

product.reviews?.length > 0

? (

product.reviews.reduce(

(total, review) =>

total + review.rating,

0

) /

product.reviews.length

)

: 0;

return (

<FaStar
  key={index}

  style={{
    fontSize: mobile ? "14px" : "13px",

    color:
      index <
      Math.round(
        averageRating
      )

        ? "#f59e0b"

        : "#d1d5db",

    filter:
      index <
      Math.round(
        averageRating
      )

        ? "drop-shadow(0 2px 6px rgba(245,158,11,0.35))"

        : "none",
  }}
/>

);

})}

</div>

{/* NOTE */}

<div>

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "6px",
  }}
>

<span
  style={{
    fontSize: mobile ? "18px" : "16px",

    fontWeight: "900",

    color: "#111827",
  }}
>

{

product.reviews?.length > 0

? (

product.reviews.reduce(

(total, review) =>

total + review.rating,

0

) /

product.reviews.length

).toFixed(1)

: "0.0"

}

</span>

<span
  style={{
    color: "#6b7280",

    fontSize: "12px",

    fontWeight: "600",
  }}
>
/ 5
</span>

</div>

<p
  style={{
    margin: 0,

    marginTop: "2px",

    color: "#6b7280",

    fontSize: "11px",

    fontWeight: "500",
  }}
>
Basé sur {product.reviews?.length || 0} avis
</p>

</div>

</div>

</div>

<div
  style={{
    marginBottom: mobile ? "20px" : "24px",
    width: "100%",
    boxSizing: "border-box",
  }}
>
  <div
    style={{
      display: "flex",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: mobile ? "8px" : "12px",
    }}
  >
    <h2
      style={{
        margin: 0,
        color: "#111827",
        fontSize: mobile ? "clamp(26px, 8vw, 34px)" : "clamp(34px, 3.2vw, 42px)",
        fontWeight: "900",
        lineHeight: "1",
        letterSpacing: "-1px",
        wordBreak: "break-word",
      }}
    >
      {product.price} FCFA
    </h2>

    {getVisitorPriceLabel(product.price) && (
      <span style={{ color: "#0f766e", fontSize: mobile ? "13px" : "15px", fontWeight: "800" }}>
        ≈ {getVisitorPriceLabel(product.price)}
      </span>
    )}

    {displayReferencePrice &&
      displayReferencePrice > Number(product.price) && (
        <span
          style={{
            color: "#9ca3af",
            fontSize: mobile ? "13px" : "15px",
            fontWeight: "700",
            textDecoration: "line-through",
            whiteSpace: "nowrap",
          }}
        >
          {displayReferencePrice} FCFA
        </span>
      )}
  </div>

  <div
    style={{
      marginTop: "7px",
      color: "#6b7280",
      fontSize: mobile ? "12px" : "13px",
      fontWeight: "600",
      lineHeight: "1.4",
    }}
  >
    Prix affiché en FCFA
  </div>
</div>
<div
  style={{
    marginBottom: mobile ? "20px" : "24px",
    padding: mobile ? "15px" : "18px",
    borderRadius: mobile ? "17px" : "20px",
    background: "#ffffff",
    border: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",
    boxShadow: "0 8px 22px rgba(15,23,42,.045)",
    width: "100%",
    boxSizing: "border-box",
  }}
>
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "10px",
      marginBottom: "8px",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        color: "#111827",
        fontSize: mobile ? "15px" : "16px",
        fontWeight: "900",
      }}
    >
      <FaGem style={{ color: "var(--season-secondary, #3b82f6)", fontSize: "14px" }} />
      Description
    </div>

    <span
      style={{
        color: "#9ca3af",
        fontSize: mobile ? "10px" : "11px",
        fontWeight: "700",
      }}
    >
      {showFullDescription ? "Détails complets" : "Aperçu"}
    </span>
  </div>

  <p
    style={{
      color: "#4b5563",
      lineHeight: "1.75",
      margin: 0,
      fontSize: mobile ? "14px" : "14px",
      wordBreak: "break-word",
      whiteSpace: "pre-line",
    }}
  >
    {displayedProductDescription}
  </p>

  {fullProductDescription.length > descriptionLimit && (
    <button
      type="button"
      onClick={() => {
        playClick();
        setShowFullDescription((value) => !value);
      }}
      aria-expanded={showFullDescription}
      style={{
        marginTop: "12px",
        padding: "8px 0",
        border: "none",
        background: "transparent",
        color: "var(--season-primary, #2563eb)",
        fontSize: mobile ? "13px" : "13px",
        fontWeight: "900",
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {showFullDescription ? (
        <>
          Voir moins
          <FaChevronUp />
        </>
      ) : (
        <>
          Voir plus
          <FaChevronDown />
        </>
      )}
    </button>
  )}
</div>

{/* FEATURES */}

<div
  style={{
    display: "flex",

    flexWrap: "wrap",

    gap: mobile ? "8px" : "10px",

    marginBottom: "22px",

    width: "100%",
  }}
>

</div>

{/* BUTTONS */}

<div
  style={{
    display: "flex",

    flexDirection: mobile ? "column" : "row",

    gap: "12px",

    alignItems: "stretch",

    width: "100%",
  }}
>

{/* ADD TO CART */}

<button
  type="button"
  onClick={addToCart}

  onMouseEnter={(e) => {
    if (!mobile) {
      e.currentTarget.style.transform =
        "translateY(-3px)";
    }
  }}

  onMouseLeave={(e) => {
    e.currentTarget.style.transform =
      "translateY(0px)";
  }}

  style={{
    flex: 1,

    width: "100%",

    border: "none",

    background:
      "linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",

    color: "white",

    padding: mobile ? "16px" : "16px",

    borderRadius: "16px",

    fontWeight: "800",

    fontSize: mobile ? "15px" : "14px",

    cursor: "pointer",

    transition: "0.3s",

    boxShadow:
      "0 10px 25px color-mix(in srgb, var(--season-primary, #2563eb) 20%, transparent)",
  }}
>
<div
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  }}
>
  <FaShoppingCart />
  Ajouter au panier
</div>
</button>

{/* BUY NOW */}

<button

onClick={() => {

 const storedCart = safeParse(
  localStorage.getItem(getCartStorageKey()),
  []
);

 const cart = Array.isArray(storedCart)
  ? storedCart
  : [];

// CHECK EXIST

const existing =
cart.find(
(item)=>
item._id === product._id
);

if(existing){

existing.quantity += 1;

}

else{

cart.push({

...product,

quantity: 1,

});

}

// SAVE CART + SYNCHRONIZE WITH THE OTHER PAGES

saveAndSyncProductCart(cart);
trackProductGA4("add_to_cart", product, 1);

// REDIRECT

navigate("/checkout");

}}

onMouseEnter={(e) => {

if (!mobile) {

  e.currentTarget.style.transform =
    "translateY(-3px)";

}

}}

onMouseLeave={(e) => {

  e.currentTarget.style.transform =
    "translateY(0px)";

}}

style={{
  flex: 1,

  width: "100%",

  border: "none",

  background:
    "#111827",

  color: "white",

  padding: mobile ? "16px" : "16px",

  borderRadius: "16px",

  fontWeight: "800",

  fontSize: mobile ? "15px" : "14px",

  cursor: "pointer",

  transition: "0.3s",

  boxShadow:
    "0 10px 25px rgba(0,0,0,0.12)",
}}
>
<div
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  }}
>
  <FaBolt />
  Acheter maintenant
</div>
</button>

</div>

</div>

</div>

{/* AVIS PREMIUM — ACCORDÉON */}
<div
  style={{
    marginTop: "24px",
    background: "linear-gradient(135deg,#ffffff,#f8fafc)",
    borderRadius: mobile ? "18px" : "22px",
    border: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 10%, transparent)",
    boxShadow: "0 12px 30px rgba(15,23,42,0.05)",
    width: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
  }}
>
  <button
    type="button"
    onClick={() => {
      playClick();
      setShowReviewsSection((value) => !value);
    }}
    aria-expanded={showReviewsSection}
    style={{
      width: "100%",
      border: "none",
      background: "transparent",
      padding: mobile ? "14px 13px" : "18px 20px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "12px",
      cursor: "pointer",
      WebkitTapHighlightColor: "transparent",
      textAlign: "left",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
      <div
        style={{
          width: mobile ? "40px" : "44px",
          height: mobile ? "40px" : "44px",
          borderRadius: "14px",
          background: "linear-gradient(135deg,#fff7ed,#fffbeb)",
          border: "1px solid rgba(245,158,11,.16)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <FaStar style={{ color: "#f59e0b" }} />
      </div>

      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <strong style={{ color: "#111827", fontSize: mobile ? "16px" : "18px", fontWeight: "900" }}>
            Avis clients
          </strong>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "4px 8px",
              borderRadius: "999px",
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              color: "var(--season-primary, #2563eb)",
              fontSize: "10px",
              fontWeight: "800",
            }}
          >
            <FaCommentDots /> {product?.reviews?.length || 0}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "7px", marginTop: "4px", flexWrap: "wrap" }}>
          <span style={{ color: "#111827", fontSize: mobile ? "13px" : "14px", fontWeight: "900" }}>
            {product?.reviews?.length > 0
              ? (
                  product.reviews.reduce((total, review) => total + review.rating, 0) /
                  product.reviews.length
                ).toFixed(1)
              : "0.0"} / 5
          </span>

          <span style={{ color: "#f59e0b", display: "inline-flex", gap: "2px" }}>
            {[...Array(5)].map((_, i) => (
              <FaStar
                key={i}
                style={{
                  fontSize: "11px",
                  color: "#f59e0b",
                  opacity:
                    i < Math.round(Number(pageAverageRating) || 0) ? 1 : 0.25,
                }}
              />
            ))}
          </span>

          <span style={{ color: "#6b7280", fontSize: "10px", fontWeight: "600" }}>
            {showReviewsSection ? "Masquer les avis" : "Afficher les avis"}
          </span>
        </div>
      </div>
    </div>

    <span
      style={{
        width: mobile ? "34px" : "38px",
        height: mobile ? "34px" : "38px",
        borderRadius: "12px",
        background: "color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",
        color: "var(--season-primary, #2563eb)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {showReviewsSection ? <FaChevronUp /> : <FaChevronDown />}
    </span>
  </button>

  {showReviewsSection && (
    <div
      style={{
        padding: mobile ? "0 12px 14px" : "0 20px 20px",
        animation: "ksReviewsOpen .28s ease",
        minWidth: 0,
      }}
    >


{/* HEADER */}

<div
  style={{
    display: "flex",

    justifyContent: "space-between",

    alignItems: mobile ? "flex-start" : "center",

    flexDirection: mobile ? "column" : "row",

    gap: "12px",

    marginBottom: "18px",
  }}
>

<div
  style={{
    width: "100%",
    minWidth: 0,
  }}
>

<h3
  style={{
    margin: 0,

    color: "#111827",

    fontSize: mobile ? "18px" : "16px",

    fontWeight: "900",

    display: "flex",

    alignItems: "center",

    gap: "8px",

    flexWrap: "wrap",
  }}
>
<FaStar
  style={{
    color: "#f59e0b",
  }}
/>

Avis clients
</h3>

<p
  style={{
    marginTop: "6px",

    color: "#6b7280",

    fontSize: mobile ? "13px" : "12px",

    fontWeight: "500",

    lineHeight: "1.6",

    wordBreak: "break-word",
  }}
>
⭐ {
product?.reviews?.length > 0
? (
product.reviews.reduce(
(total, review) =>
total + review.rating,
0
) /
product.reviews.length
).toFixed(1)
: "0.0"
} / 5 • {product?.reviews?.length || 0} avis vérifiés •
Votre avis compte pour la communauté Konan Shopping Cameroun.
</p>

</div>

</div>

{/* FORM */}

<div
  style={{
    display: "flex",

    flexDirection: "column",

    gap: "12px",

    width: "100%",
  }}
>

<input
  type="text"

  placeholder="Votre nom"
  maxLength={MAX_REVIEW_NAME_LENGTH}
  autoComplete="name"

  value={user ? String(user.name || reviewName || "") : reviewName}

  onChange={(e)=>
    !user && setReviewName(e.target.value)
  }

  readOnly={!!user}
  disabled={!!user}
  title={user ? "Votre nom provient de votre compte Konan Shopping" : "Saisissez votre nom"}
  style={{
    ...inputStyle,
    ...(user ? { background: "#f1f5f9", color: "#64748b", cursor: "not-allowed", opacity: 1 } : {}),
  }}
/>

<textarea
  placeholder="Votre commentaire..."
  maxLength={MAX_REVIEW_COMMENT_LENGTH}

  value={reviewComment}

  onChange={(e)=>
    setReviewComment(
      e.target.value
    )
  }

  style={{
    ...inputStyle,

    height: mobile ? "90px" : "70px",

    resize: "none",

    lineHeight: "1.6",
  }}
/>

<div
  style={{
    marginTop: "6px",
  }}
>

<label
  style={{
    display: "inline-flex",

    alignItems: "center",

    gap: "8px",

    background: "#f9fafb",

    border: "1px dashed color-mix(in srgb, var(--season-primary, #2563eb) 30%, white)",

    padding: mobile ? "12px 16px" : "10px 14px",

    borderRadius: "12px",

    cursor: "pointer",

    fontSize: mobile ? "13px" : "12px",

    fontWeight: "700",

    color: "var(--season-primary, #2563eb)",

    maxWidth: "100%",

    boxSizing: "border-box",

    flexWrap: "wrap",
  }}
>

<FaImage
  style={{
    fontSize: "15px",
  }}
/>

Ajouter des photos

<input
  type="file"

  multiple

  accept="image/*"

  onChange={(e) => {
    const result = validateImageFiles(
      e.target.files
    );

    if (!result.ok) {
      e.target.value = "";
      setReviewImages([]);
      notify(result.message, "warning");
      return;
    }

    setReviewImages(result.files);
  }}

  hidden
/>

</label>

{reviewImages.length > 0 && (

<p
  style={{
    color: "#16a34a",

    fontWeight: "700",

    marginTop: "10px",

    fontSize: mobile ? "13px" : "14px",
  }}
>
{reviewImages.length} photo(s) sélectionnée(s)
</p>

)}

</div>

<select
  value={reviewRating}

  onChange={(e)=>
    setReviewRating(
      e.target.value
    )
  }

 style={{
  ...inputStyle,
  cursor: "pointer",
  fontWeight: "700",
  height: mobile ? "54px" : "48px",
  minHeight: mobile ? "54px" : "48px",
  lineHeight: mobile ? "54px" : "48px",
  padding: "0 16px",
  fontSize: mobile ? "18px" : "15px",
  display: "flex",
  alignItems: "center",
}}
>

<option value={5}>
⭐⭐⭐⭐⭐ Excellent
</option>

<option value={4}>
⭐⭐⭐⭐ Très bon
</option>

<option value={3}>
⭐⭐⭐ Correct
</option>

<option value={2}>
⭐⭐ Moyen
</option>

<option value={1}>
⭐ Mauvais
</option>

</select>

{/* BUTTON */}

<button
  type="button"
  onClick={submitReview}
  disabled={reviewSubmitting || reviewPublished}
  onMouseEnter={(e) => {
    if (!mobile && !reviewSubmitting && !reviewPublished) {
      e.currentTarget.style.transform = "translateY(-2px)";
    }
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0px)";
  }}
  style={{
    marginTop: "8px",
    width: "100%",
    border: "none",
    background: (reviewSubmitting || reviewPublished)
      ? "#9CA3AF"
      : "linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",
    color: "white",
    padding: mobile ? "15px" : "12px",
    borderRadius: "14px",
    cursor: (reviewSubmitting || reviewPublished) ? "not-allowed" : "pointer",
    fontWeight: "800",
    fontSize: mobile ? "15px" : "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    transition: "0.3s ease",
    opacity: (reviewSubmitting || reviewPublished) ? 0.88 : 1,
    boxShadow: (reviewSubmitting || reviewPublished)
      ? "none"
      : "0 10px 20px color-mix(in srgb, var(--season-primary, #2563eb) 16%, transparent)",
  }}
>
  <FaStar />
  {reviewSubmitting ? "Publication en cours..." : reviewPublished ? "Avis publié" : "Publier l'avis"}
</button>

</div>

{/* LISTE AVIS */}

<div
  style={{
    marginTop: "22px",
  }}
>

{product.reviews &&
product.reviews.length > 0 ? (

[...(product.reviews || [])]

.sort((a, b) => {

if (
(b.likes?.length || 0) !==
(a.likes?.length || 0)
)
return (
(b.likes?.length || 0) -
(a.likes?.length || 0)
);

if (
a.verifiedPurchase &&
!b.verifiedPurchase
)
return -1;

if (
!a.verifiedPurchase &&
b.verifiedPurchase
)
return 1;

if (b.rating !== a.rating)
return b.rating - a.rating;

return (
new Date(b.createdAt) -
new Date(a.createdAt)
);

})

.slice(0, showAllReviews ? product.reviews.length : 2)
.map((review, index) => (

<div
  key={index}
  style={{
    marginTop: "12px",
    background: "#fff",
    padding: mobile ? "12px" : "14px",
    borderRadius: "16px",
    border: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",
    boxShadow: "0 6px 16px rgba(0,0,0,.05)",
    width: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
  }}
>

{/* HEADER */}

<div
  style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: mobile ? "8px" : "12px",
  }}
>

<div
  style={{
    display: "flex",
    gap: mobile ? "8px" : "12px",
    flex: 1,
    minWidth: 0,
  }}
>

<div
  style={{
    width: mobile ? "34px" : "38px",
    height: mobile ? "34px" : "38px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#fff",
    flexShrink: 0,
  }}
>
  {review.avatar ? (
    <img
      src={review.avatar}
      alt={`Photo de profil de ${review.name || "client"}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
      onError={(event) => { event.currentTarget.style.display = "none"; }}
    />
  ) : (
    <FaUserCircle size={mobile ? 18 : 22}/>
  )}
</div>

<div
  style={{
    flex:1,
    minWidth:0,
  }}
>

<div
  style={{
    display:"flex",
    alignItems:"center",
    gap:"6px",
    flexWrap:"wrap",
  }}
>

<strong
  style={{
    fontSize: mobile ? "14px" : "13px",
    fontWeight:"800",
    color:"#111827",
  }}
>
  {review.name}
</strong>

{review.accountVerified && (
  <span
    title="Compte membre vérifié"
    aria-label="Compte membre vérifié"
    role="img"
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "17px",
      height: "17px",
      flex: "0 0 17px",
      verticalAlign: "middle",
      lineHeight: 0,
    }}
  >
    <svg
      viewBox="0 0 24 24"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 1.3 14.2 2.5 16.7 2.3 18 4.5 20.2 5.8 20 8.3 21.2 10.5 20 12.7 20.2 15.2 18 16.5 16.7 18.7 14.2 18.5 12 19.7 9.8 18.5 7.3 18.7 6 16.5 3.8 15.2 4 12.7 2.8 10.5 4 8.3 3.8 5.8 6 4.5 7.3 2.3 9.8 2.5Z"
        fill="#1877F2"
      />
      <path
        d="m7.8 10.8 2.7 2.7 5.8-5.9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
)}

{review.verifiedPurchase && (

<div
  style={{
    background:"linear-gradient(135deg,#dcfce7,#bbf7d0)",
    color:"#166534",
    padding:"3px 8px",
    borderRadius:"999px",
    fontSize:"9px",
    fontWeight:"800",
    display:"flex",
    alignItems:"center",
    gap:"4px",
  }}
>

<FaCheckCircle/>

Vérifié

</div>

)}

</div>

{index===0 &&
(review.likes?.length||0)>0 && (

<div
  style={{
    marginTop:"3px",
    display:"flex",
    alignItems:"center",
    gap:"5px",
    fontSize:"10px",
    fontWeight:"800",
    color:"#f59e0b",
  }}
>

<FaTrophy/>

Avis le plus utile

</div>

)}

<div
  style={{
    display:"flex",
    alignItems:"center",
    gap:"6px",
    marginTop:"4px",
    flexWrap:"wrap",
  }}
>

<div
  style={{
    display:"flex",
    gap:"2px",
    color:"#f59e0b",
  }}
>

{[...Array(5)].map((_,i)=>(

<FaStar
  key={i}
  style={{
    fontSize: mobile ? "12px":"13px",
    opacity:i<review.rating?1:.25,
  }}
/>

))}

</div>

<span
  style={{
    background:"#f9fafb",
    border:"1px solid #e5e7eb",
    padding:"3px 8px",
    borderRadius:"999px",
    fontWeight:"700",
    fontSize:"11px",
  }}
>

{review.rating}.0

</span>

</div>

</div>

</div>

</div>

{/* COMMENT */}

<p
  onClick={() =>
    setOpenReply(
      openReply === review._id
        ? null
        : review._id
    )
  }
  style={{
    marginTop: "8px",
    marginBottom: 0,
    color: "#4b5563",
    fontSize: mobile ? "13px" : "13px",
    lineHeight: "1.5",
    cursor: "pointer",
    wordBreak: "break-word",
  }}
>
  {review.comment}
</p>

{/* IMAGES */}

{review.images &&
review.images.length > 0 && (

<div
  style={{
    display:"grid",
    gridTemplateColumns:
      mobile
        ? "repeat(4,1fr)"
        : "repeat(auto-fill,70px)",
    gap:"6px",
    marginTop:"10px",
  }}
>

{review.images.map((img,index)=>(

<img
  key={index}
  src={img}
  alt=""
  loading="lazy"
  decoding="async"
  onClick={() => {
      playClick();
      setImageZoom(1);
      setSelectedImage(img);
    }}
  style={{
    width:"100%",
    aspectRatio:"1",
    objectFit:"cover",
    borderRadius:"8px",
    cursor:"pointer",
    border:"1px solid #e5e7eb",
    boxShadow:"0 3px 8px rgba(0,0,0,.05)",
    transition:".25s",
  }}
  onMouseEnter={(e)=>{
    if(!mobile){
      e.currentTarget.style.transform="scale(1.05)";
    }
  }}
  onMouseLeave={(e)=>{
    e.currentTarget.style.transform="scale(1)";
  }}
/>

))}

</div>

)}

{/* ACTIONS */}

<div
  style={{
    display:"flex",
    alignItems:"center",
    justifyContent:"space-between",
    gap:"8px",
    marginTop:"10px",
    flexWrap:"wrap",
  }}
>

<div
  style={{
    display:"flex",
    gap:"6px",
    flexWrap:"wrap",
  }}
>

{/* LIKE */}

<button
type="button"
onClick={() => toggleReviewReaction(review._id, "like")}
disabled={Boolean(reactionLoading[String(review._id)])}

style={{
border:"none",
background:"color-mix(in srgb, var(--season-primary, #2563eb) 9%, white)",
color:"#2563eb",
padding: mobile ? "6px 10px" : "8px 12px",
borderRadius:"10px",
cursor:"pointer",
fontWeight:"700",
display:"flex",
alignItems:"center",
gap:"5px",
fontSize: mobile ? "11px" : "12px",
boxShadow:"0 2px 8px color-mix(in srgb, var(--season-primary, #2563eb) 10%, transparent)",
}}
>

<FaThumbsUp/>

{review.likes?.length||0}

</button>

{/* DISLIKE */}

<button
type="button"
onClick={() => toggleReviewReaction(review._id, "dislike")}
disabled={Boolean(reactionLoading[String(review._id)])}

style={{
border:"none",
background:"#fef2f2",
color:"#ef4444",
padding: mobile ? "6px 10px" : "8px 12px",
borderRadius:"10px",
cursor:"pointer",
fontWeight:"700",
display:"flex",
alignItems:"center",
gap:"5px",
fontSize: mobile ? "11px" : "12px",
boxShadow:"0 2px 8px rgba(239,68,68,.10)",
}}
>

<FaThumbsDown/>

{review.dislikes?.length||0}

</button>

{/* Réponse ouverte aux membres connectés et aux visiteurs */}

<button
type="button"
onClick={()=>
setOpenReply(
openReply===review._id
? null
: review._id
)
}

style={{
border:"none",
background:"color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",
color:"var(--season-primary, #2563eb)",
padding: mobile ? "6px 10px" : "8px 12px",
borderRadius:"10px",
cursor:"pointer",
fontWeight:"700",
display:"flex",
alignItems:"center",
gap:"5px",
fontSize: mobile ? "11px" : "12px",
}}
>

<FaReply/>

{review.replies?.length||0}

</button>

</div>

</div>

{/* REPLY */}

{openReply === review._id && (

<div
style={{
marginTop:"12px",
width:"100%",
}}
>

{!user?._id && (
  <input
    type="text"
    value={replyName}
    onChange={(event) => setReplyName(event.target.value)}
    maxLength={MAX_REVIEW_NAME_LENGTH}
    placeholder="Votre nom"
    autoComplete="name"
    style={{
      width: "100%", boxSizing: "border-box", marginBottom: "8px",
      padding: "11px 12px", borderRadius: "10px", border: "1px solid #e5e7eb",
      background: "#fff", color: "#111827", fontSize: "13px", outline: "none",
    }}
  />
)}

<textarea
placeholder="Répondre..."
maxLength={MAX_REPLY_LENGTH}

value={replyText}

onChange={(e)=>
setReplyText(
e.target.value
)
}

style={{
width:"100%",
boxSizing:"border-box",
padding: mobile ? "12px" : "12px",
borderRadius:"12px",
border:"1px solid #e5e7eb",
fontSize: mobile ? "13px" : "12px",
outline:"none",
resize:"none",
height: mobile ? "75px" : "65px",
background:"#f9fafb",
lineHeight:"1.5",
color: "#111827",
}}
/>

<button

onClick={async()=>{

const safeReply = sanitizeText(
  replyText,
  MAX_REPLY_LENGTH
);

if(!safeReply){

return notify("Écrivez une réponse.", "warning");

}

try{

  const safeReplyName = sanitizeText(replyName, MAX_REVIEW_NAME_LENGTH);
  if (!user?._id && !safeReplyName) {
    return notify("Saisissez votre nom pour répondre.", "warning");
  }

  const replyResponse = await api.post(
    `/api/product/${encodeURIComponent(product._id)}/review/${encodeURIComponent(review._id)}/reply`,
    {
      name: safeReplyName,
      comment: safeReply,
    }
  );

  const createdReply = replyResponse?.data?.reply;
  if (createdReply) {
    setProduct((current) => current ? ({
      ...current,
      reviews: (current.reviews || []).map((item) =>
        String(item._id) === String(review._id)
          ? { ...item, replies: [...(item.replies || []), createdReply] }
          : item
      ),
    }) : current);
  }

setReplyText("");
if (!user?._id) setReplyName("");

notify("Votre réponse a été envoyée.", "success");

}

catch(err){

if (import.meta.env?.DEV) {
  console.warn(
    "ProductDetails: réponse à l'avis échouée.",
    err?.userMessage || err?.message || "Erreur réseau"
  );
}

notify(
  safeServerMessage(err, err?.userMessage || "Erreur lors de l'envoi."),
  "error"
);

}

}}

style={{
marginTop:"10px",
width:"100%",
border:"none",
background:"linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",
color:"white",
padding: mobile ? "12px" : "14px",
borderRadius:"12px",
cursor:"pointer",
fontWeight:"700",
fontSize: mobile ? "13px" : "14px",
display:"flex",
alignItems:"center",
justifyContent:"center",
gap:"8px",
}}
>

<FaReply/>

Répondre

</button>

</div>

)}

{/* LISTE DES RÉPONSES */}

{openReply === review._id &&
review.replies?.map((reply,index)=>(

<div
key={index}
style={{
marginTop:"10px",
marginLeft: mobile ? "0" : "20px",
padding: mobile ? "10px" : "14px",
background:"#f8fafc",
border:"1px solid color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",
borderRadius:"12px",
boxSizing:"border-box",
}}
>

<strong
style={{
display:"flex",
alignItems:"center",
gap:"6px",
fontSize: mobile ? "12px" : "13px",
color:"#111827",
fontWeight:"700",
wordBreak:"break-word",
}}
>

{reply.avatar ? (
  <img
    src={reply.avatar}
    alt={`Photo de profil de ${reply.name || "client"}`}
    loading="lazy"
    referrerPolicy="no-referrer"
    style={{ width: 26, height: 26, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
    onError={(event) => { event.currentTarget.style.display = "none"; }}
  />
) : (
  <FaUserCircle style={{ color: "var(--season-secondary, #3b82f6)" }} />
)}

{reply.name}
{reply.accountVerified && (
  <span
    title="Compte membre vérifié"
    aria-label="Compte membre vérifié"
    role="img"
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "17px",
      height: "17px",
      flex: "0 0 17px",
      verticalAlign: "middle",
      lineHeight: 0,
    }}
  >
    <svg
      viewBox="0 0 24 24"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 1.3 14.2 2.5 16.7 2.3 18 4.5 20.2 5.8 20 8.3 21.2 10.5 20 12.7 20.2 15.2 18 16.5 16.7 18.7 14.2 18.5 12 19.7 9.8 18.5 7.3 18.7 6 16.5 3.8 15.2 4 12.7 2.8 10.5 4 8.3 3.8 5.8 6 4.5 7.3 2.3 9.8 2.5Z"
        fill="#1877F2"
      />
      <path
        d="m7.8 10.8 2.7 2.7 5.8-5.9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
)}

</strong>

<p
style={{
marginTop:"6px",
marginBottom:0,
fontSize: mobile ? "12px" : "13px",
lineHeight:"1.5",
color:"#4b5563",
wordBreak:"break-word",
}}
>

{reply.comment}

</p>

</div>

))}

{/* FOOTER */}

<div
style={{
marginTop:"10px",
display:"flex",
justifyContent:"space-between",
alignItems:"center",
flexWrap:"wrap",
gap:"8px",
}}
>

<span
style={{
display:"flex",
alignItems:"center",
gap:"5px",
fontSize: mobile ? "11px" : "12px",
color:"#9ca3af",
fontWeight:"600",
}}
>

<FaClock/>

{getTimeAgo(review.createdAt)}

</span>

<span
style={{
display:"flex",
alignItems:"center",
gap:"4px",
background:"#fff7ed",
border:"1px solid #fde68a",
padding: mobile ? "4px 8px" : "5px 10px",
borderRadius:"999px",
fontSize: mobile ? "10px" : "11px",
fontWeight:"700",
color:"#f59e0b",
}}
>

<FaStar/>

{review.rating}/5

</span>

</div>

</div>


))

) : (

<div
style={{
marginTop:"18px",
padding: mobile ? "20px" : "26px",
background:"#fff",
borderRadius:"16px",
border:"1px dashed #d1d5db",
textAlign:"center",
boxShadow:"0 6px 16px rgba(0,0,0,.04)",
}}
>

<FaCommentDots
style={{
fontSize: mobile ? "34px" : "40px",
color:"var(--season-secondary, #3b82f6)",
marginBottom:"10px",
}}
/>

<h4
style={{
margin:0,
fontSize: mobile ? "16px" : "18px",
fontWeight:"800",
color:"#111827",
}}
>

Aucun avis

</h4>

<p
style={{
marginTop:"6px",
marginBottom:0,
fontSize: mobile ? "13px" : "14px",
lineHeight:"1.5",
color:"#6b7280",
}}
>

Soyez le premier à donner votre avis ⭐

</p>

</div>

)}

{product.reviews.length > 2 && (
  <div
    style={{
      marginTop: "18px",
      textAlign: "center",
    }}
  >
    <button
      onClick={() => setShowAllReviews(!showAllReviews)}
      style={{
        background: "transparent",
        border: "none",
        color: "var(--season-primary, #2563eb)",
        fontWeight: "800",
        fontSize: "17px",
        cursor: "pointer",
      }}
    >
      {showAllReviews
        ? "Voir moins d'avis ▲"
        : `Voir plus de ${product.reviews.length - 2} avis ▼`}
    </button>
  </div>
)}

</div>


    </div>
  )}
</div>

<style>{`
  @keyframes ksReviewsOpen {
    from { opacity: 0; transform: translateY(-8px); }
    to { opacity: 1; transform: translateY(0); }
  }
`}</style>

{/* PRODUITS SIMILAIRES */}

<style>{`
  @keyframes ksSimilarShimmer {
    0% { background-position: 180% 0; }
    100% { background-position: -180% 0; }
  }
  .ks-similar-shimmer {
    background: linear-gradient(90deg, #eef0f3 25%, #f8fafc 38%, #eef0f3 62%);
    background-size: 400% 100%;
    animation: ksSimilarShimmer 1.3s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) { .ks-similar-shimmer { animation: none; } }
`}</style>

<div
  style={{
    marginTop: mobile ? "30px" : "40px",
  }}
>

<h2
  style={{
    fontSize: mobile ? "22px" : "30px",

    marginBottom: mobile ? "18px" : "22px",

    color: "#111827",

    fontWeight: "900",

    display: "flex",

    alignItems: "center",

    gap: "10px",

    flexWrap: "wrap",
  }}
>
<FaGem
  style={{
    color: "var(--season-secondary, #3b82f6)",
  }}
/>

Produits similaires
</h2>

<div
  style={{
    display: "grid",

    gridTemplateColumns:
      mobile
        ? "repeat(2,minmax(0,1fr))"
        : "repeat(auto-fit,minmax(min(220px, 100%),1fr))",

    gap: mobile ? "12px" : "18px",

    width: "100%",
  }}
>

{similarProductsLoading ? (
  Array.from({ length: mobile ? 4 : 5 }, (_, index) => (
    <div key={`similar-skeleton-${index}`} aria-hidden="true" style={{ background: "#fff", border: "1px solid #edf0f4", borderRadius: mobile ? "14px" : "16px", padding: mobile ? "9px" : "12px", overflow: "hidden", boxShadow: "0 6px 18px rgba(0,0,0,0.04)" }}>
      <div className="ks-similar-shimmer" style={{ width: "100%", height: mobile ? "150px" : "220px", borderRadius: "10px" }} />
      <div className="ks-similar-shimmer" style={{ width: "88%", height: "13px", marginTop: "13px", borderRadius: "6px" }} />
      <div className="ks-similar-shimmer" style={{ width: "55%", height: "12px", marginTop: "9px", borderRadius: "6px" }} />
      <div className="ks-similar-shimmer" style={{ width: "68%", height: "17px", marginTop: "12px", borderRadius: "6px" }} />
    </div>
  ))
) : similarProducts.length > 0 ? similarProducts.map((item) => (

<div
  key={item._id}

  onMouseEnter={(e) => {

    if (!mobile) {

      e.currentTarget.style.transform =
        "translateY(-5px)";

      e.currentTarget.style.boxShadow =
        "0 18px 35px rgba(0,0,0,0.08)";

    }

  }}

  onMouseLeave={(e) => {

    if (!mobile) {

      e.currentTarget.style.transform =
        "translateY(0px)";

      e.currentTarget.style.boxShadow =
        "0 6px 18px rgba(0,0,0,0.05)";

    }

  }}

  style={{
    background: "white",

    borderRadius: mobile ? "14px" : "16px",

    overflow: "hidden",

    transition: "0.3s",

    width: "100%",

    boxSizing: "border-box",

    boxShadow:
      "0 6px 18px rgba(0,0,0,0.05)",
  }}
>

{/* IMAGE */}

<div
  onClick={() => openProduct(item._id)}
  style={{
    textDecoration: "none",
    cursor: "pointer",
  }}
>

<div
  style={{
    width: "100%",

    height: mobile ? "150px" : "220px",

    overflow: "hidden",

    background: "#f3f4f6",
  }}
>

<img
  src={item.image}

  alt=""

  loading="lazy"

  decoding="async"

  style={{
    width: "100%",

    height: "100%",

    objectFit: "cover",

    display: "block",

    transition: "0.3s",
  }}
/>

</div>

</div>

{/* CONTENT */}

<div
  style={{
    padding: mobile ? "12px" : "14px",

    width: "100%",

    boxSizing: "border-box",
  }}
>

<h3
  style={{
    color: "#111827",

    fontSize: mobile ? "14px" : "16px",

    marginBottom: "6px",

    fontWeight: "700",

    lineHeight: "1.35",

    minHeight: mobile ? "38px" : "44px",

    overflow: "hidden",

    display: "-webkit-box",

    WebkitLineClamp: 2,

    WebkitBoxOrient: "vertical",
  }}
>
  {item.name}
</h3>

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "4px",

    marginBottom: "10px",

    flexWrap: "wrap",

    fontSize: mobile ? "10px" : "11px",

    fontWeight: "700",
  }}
>

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "2px",

    color: "#f59e0b",
  }}
>

{[...Array(5)].map(
(_, index) => {

const averageRating =

item.reviews?.length > 0

? (

item.reviews.reduce(

(total, review)=>

total + review.rating,

0

) /

item.reviews.length

)

: 0;

return (

<FaStar
key={index}

style={{
fontSize: mobile ? "9px" : "10px",

color:
index <
Math.round(
averageRating
)

? "#f59e0b"

: "#d1d5db",

filter:
index <
Math.round(
averageRating
)

? "drop-shadow(0 1px 3px rgba(245,158,11,0.25))"

: "none",
}}
/>

);

}
)}

</div>

<span
style={{
color: "#111827",

fontWeight: "800",

marginLeft: "3px",
}}
>

{

item.reviews?.length > 0

? (

item.reviews.reduce(

(total, review)=>

total + review.rating,

0

) /

item.reviews.length

).toFixed(1)

: "0.0"

}

</span>

<span
style={{
color: "#9ca3af",

fontSize: mobile ? "9px" : "10px",

fontWeight: "600",
}}
>

({item.reviews?.length || 0})

</span>

</div>

<h2
style={{
color: "#111827",

fontSize: mobile ? "18px" : "20px",

fontWeight: "900",

marginBottom: "14px",

wordBreak: "break-word",
}}
>
{item.price} FCFA
</h2>
{getVisitorPriceLabel(item.price) && (
  <div style={{ color: "#0f766e", fontSize: "12px", fontWeight: "700", marginTop: "-8px", marginBottom: "10px" }}>≈ {getVisitorPriceLabel(item.price)}</div>
)}

<button

onClick={() => {

const storedCart = safeParse(
  localStorage.getItem(getCartStorageKey()),
  []
);

const cart = Array.isArray(storedCart)
  ? storedCart
  : [];

const existing =
cart.find(
(p) =>
p._id === item._id
);

if (existing) {

existing.quantity += 1;

}

else {

cart.push({

...item,

quantity: 1,

});

}

saveAndSyncProductCart(cart);
trackProductGA4("add_to_cart", item, 1);

notify("Produit ajouté au panier avec succès.", "success");

}}

style={{
width: "100%",

border: "none",

background:
"linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",

color: "white",

padding: mobile ? "12px" : "13px",

borderRadius: "14px",

cursor: "pointer",

fontWeight: "800",

fontSize: mobile ? "12px" : "13px",

display: "flex",

alignItems: "center",

justifyContent: "center",

gap: "8px",

transition: "0.3s ease",

boxShadow:
"0 12px 24px color-mix(in srgb, var(--season-primary, #2563eb) 18%, transparent)",

letterSpacing: "0.3px",
}}

onMouseEnter={(e) => {

if(!mobile){

e.currentTarget.style.transform =
"translateY(-3px)";

e.currentTarget.style.boxShadow =
"0 18px 30px color-mix(in srgb, var(--season-primary, #2563eb) 28%, transparent)";

}

}}

onMouseLeave={(e) => {

if(!mobile){

e.currentTarget.style.transform =
"translateY(0px)";

e.currentTarget.style.boxShadow =
"0 12px 24px color-mix(in srgb, var(--season-primary, #2563eb) 18%, transparent)";

}

}}
>

<FaShoppingCart />

Ajouter

</button>

</div>

</div>

)) : (
  <div style={{ gridColumn: "1 / -1", padding: "22px 14px", textAlign: "center", color: "#6b7280", background: "#f9fafb", borderRadius: "14px", fontSize: "13px", fontWeight: 600 }}>
    Aucun produit similaire disponible pour le moment.
  </div>
)}

</div>

</div>

</div>

{/* IMAGE MODAL — VISIONNEUSE PROFESSIONNELLE */}
{selectedImage && (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Aperçu de l'image"
    onClick={() => {
      setImageZoom(1);
      setSelectedImage(null);
    }}
    style={{
      position: "fixed",
      inset: 0,
      width: "100%",
      height: "100vh",
      height: "100dvh",
      minHeight: "100svh",
      zIndex: 999999,
      background: "radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--season-primary, #2563eb) 14%, transparent), transparent 34%), rgba(3,7,18,.91)",
      backdropFilter: "blur(18px)",
      WebkitBackdropFilter: "blur(14px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "max(14px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))",
      boxSizing: "border-box",
      animation: "ksViewerFade .22s ease",
      WebkitTapHighlightColor: "transparent",
    }}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "max(8px, env(safe-area-inset-top))",
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          zIndex: 3,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "8px 11px",
            borderRadius: "999px",
            background: "rgba(255,255,255,.10)",
            border: "1px solid rgba(255,255,255,.14)",
            color: "#fff",
            fontSize: "11px",
            fontWeight: "800",
          }}
        >
          <FaImage /> Aperçu
        </div>

        <button
          type="button"
          onClick={() => {
            setImageZoom(1);
            setSelectedImage(null);
          }}
          aria-label="Fermer l'aperçu"
          style={{
            width: mobile ? "42px" : "46px",
            height: mobile ? "42px" : "46px",
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,.16)",
            background: "rgba(255,255,255,.12)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontSize: "17px",
          }}
        >
          <FaTimes />
        </button>
      </div>

      <img
        src={selectedImage}
        alt={product?.name || "Image du produit"}
        decoding="async"
        draggable="false"
        onDoubleClick={() => setImageZoom((z) => (z >= 2.5 ? 1 : 2.5))}
        style={{
          maxWidth: "94vw",
          maxHeight: mobile ? "78vh" : "82vh",
          width: "auto",
          height: "auto",
          objectFit: "contain",
          borderRadius: mobile ? "14px" : "20px",
          boxShadow: "0 30px 90px rgba(0,0,0,.55)",
          transform: `scale(${imageZoom})`,
          transformOrigin: "center center",
          transition: "transform .25s ease",
          userSelect: "none",
          WebkitUserSelect: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          bottom: "max(12px, env(safe-area-inset-bottom))",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "7px",
          borderRadius: "999px",
          background: "rgba(255,255,255,.10)",
          border: "1px solid rgba(255,255,255,.14)",
        }}
      >
        <button
          type="button"
          onClick={() => setImageZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
          aria-label="Réduire le zoom"
          style={{
            width: "38px",
            height: "38px",
            border: "none",
            borderRadius: "50%",
            background: "rgba(255,255,255,.12)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <FaSearchMinus />
        </button>

        <span style={{ minWidth: "48px", textAlign: "center", color: "#fff", fontSize: "11px", fontWeight: "900" }}>
          {Math.round(imageZoom * 100)}%
        </span>

        <button
          type="button"
          onClick={() => setImageZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
          aria-label="Augmenter le zoom"
          style={{
            width: "38px",
            height: "38px",
            border: "none",
            borderRadius: "50%",
            background: "rgba(255,255,255,.12)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <FaSearchPlus />
        </button>
      </div>
    </div>
  </div>
)}

<style>{`
  @keyframes ksViewerFade {
    from { opacity: 0; transform: scale(.985); }
    to { opacity: 1; transform: scale(1); }
  }

  @keyframes ksViewerImageIn {
    from {
      opacity: 0;
      transform: scale(.92);
      filter: blur(5px);
    }
    to {
      opacity: 1;
      transform: scale(1);
      filter: blur(0);
    }
  }
`}</style>

<style>{`
  .ks-product-details-root,
  .ks-product-details-root * {
    box-sizing: border-box;
  }

  .ks-product-details-root {
    width: 100%;
    max-width: 100%;
    overflow-x: clip;
    -webkit-text-size-adjust: 100%;
    overscroll-behavior-x: none;
    padding-bottom: max(18px, env(safe-area-inset-bottom));
  }

  .ks-product-details-root img {
    max-width: 100%;
  }

  .ks-product-details-root button,
  .ks-product-details-root input,
  .ks-product-details-root textarea,
  .ks-product-details-root select {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    font-family: inherit;
  }

  .ks-product-details-root input,
  .ks-product-details-root textarea,
  .ks-product-details-root select {
    font-size: 16px !important;
    max-width: 100%;
  }

  .ks-product-details-root button {
    max-width: 100%;
  }

  @supports (height: 100dvh) {
    .ks-product-details-root {
      min-height: 100dvh;
    }
  }

  @media (max-width: 380px) {
    .ks-product-details-root {
      padding-left: max(8px, env(safe-area-inset-left));
      padding-right: max(8px, env(safe-area-inset-right));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ks-product-details-root *,
    .ks-product-details-root *::before,
    .ks-product-details-root *::after {
      scroll-behavior: auto !important;
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`}</style>

</>

);

}

const badgeStyle = {

background: "color-mix(in srgb, var(--season-primary, #2563eb) 8%, white)",

padding: typeof window !== "undefined" && window.innerWidth <= 768 ? "7px 10px" : "8px 12px",

borderRadius: "12px",

fontSize: typeof window !== "undefined" && window.innerWidth <= 768 ? "11px" : "12px",

fontWeight: "700",

color: "var(--season-primary, #2563eb)",

display: "flex",

alignItems: "center",

gap: "6px",

width: "fit-content",

flexWrap: "wrap",

};

const inputStyle = {

width: "100%",

boxSizing: "border-box",

padding: typeof window !== "undefined" && window.innerWidth <= 768 ? "14px 16px" : "15px 18px",

borderRadius: "18px",

border:
"1px solid rgba(229,231,235,0.9)",

marginTop: "14px",

fontSize: typeof window !== "undefined" && window.innerWidth <= 768 ? "16px" : "14px",

fontWeight: "500",

color: "#111827",

outline: "none",

background:
"linear-gradient(135deg,#ffffff,color-mix(in srgb, var(--season-primary, #2563eb) 3%, white))",

boxShadow:
"0 4px 12px rgba(0,0,0,0.03)",

transition: "all 0.3s ease",

backdropFilter: "blur(10px)",

WebkitBackdropFilter:
"blur(10px)",

};

export default ProductDetails;