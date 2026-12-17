import {
  useEffect,
  useState,
  useMemo,
  createContext,
  useContext
} from "react";

import AiMode from "./pages/AiMode";

import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";

import { useNavigate } from "react-router-dom";

import axios from "axios";
import { createPortal } from "react-dom";

// Les JWT sont maintenant transportés uniquement par les cookies HttpOnly.
// Aucun token d'authentification n'est lu ou envoyé depuis localStorage.
axios.defaults.withCredentials = true;

import Login from "./pages/Login";
import Admin from "./pages/Admin";
import Checkout from "./pages/Checkout";
import Boutique from "./pages/Boutique";
import Orders from "./pages/Orders";
import Register from "./pages/Register";
import UserLogin from "./pages/UserLogin";
import PrivacyPolicy from "./pages/PrivacyPolicy";

import Conditions from "./pages/Conditions";
import Address from "./pages/Address";

import Success from "./pages/Success";

import Favorites from "./pages/Favorites";
import Account from "./pages/Account";

import ForgotPassword
from "./pages/ForgotPassword";

import Message from "./pages/Message";

import ResetPassword
from "./pages/ResetPassword";

import "./theme/konan-new-year-wishes.js";

import AdminMessages from "./pages/AdminMessages";

import ProductDetails from "./pages/ProductDetails";

import Promotions from "./pages/promotions";

import Paiement from "./pages/Paiement";

import Community from "./pages/Community";

import MyOrders
from "./pages/Myorders";

import AdminSocial from "./pages/AdminSocial";

import Coupons from "./pages/Coupons";

import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import {

  FaBoxOpen,

  FaWhatsapp,

  FaExclamationTriangle,

  FaStar,

  FaTruck,

  FaFire,

  FaCrown,

  FaMicrophone,

  FaCamera,

  FaGem,

  FaCheck,

  FaSpinner,

  FaRobot,

  FaCheckCircle

} from "react-icons/fa";

import {

  FaSearch,

  FaHome,

  FaThLarge,

  FaComments,

  FaShoppingCart,

  FaShoppingBag,

  FaUser,

  FaUserPlus

} from "react-icons/fa";

import {
  FaShieldAlt,
  FaFileContract,
  FaLock,
  FaHeadset,
} from "react-icons/fa";

import {
  FaHeart,
  FaUserCircle,
} from "react-icons/fa";

import { FaFireAlt } from "react-icons/fa";

import Messages from "./pages/Messages";

import PendingOrders from "./pages/PendingOrders";
import ShippedOrders from "./pages/ShippedOrders";
import DeliveredOrders from "./pages/DeliveredOrders";
import CancelledOrders from "./pages/CancelledOrders";

import OrderDetails
from "./pages/OrderDetails";

import TrackOrder from "./pages/TrackOrder";

import DriverTracking
from "./pages/DriverTracking";

import DriverRegister
from "./pages/DriverRegister";

import DriverLogin
from "./pages/DriverLogin";

import Drivers from "./pages/Drivers";

import AdminProducts
from "./pages/AdminProducts";

import AdminClients
from "./pages/AdminClients";

import AdminStats from "./pages/AdminStats";

import AdminOrders
from "./pages/AdminOrders";

import AdminSettings from "./pages/AdminSettings";

import AdminCoupons from "./pages/AdminCoupons";

import Deliveries from "./pages/Deliveries";

import SeoOrganization from "./components/SeoOrganization";

import SeoWebsite from "./components/SeoWebsite";
import SeoBreadcrumb from "./components/SeoBreadcrumb";
import SeoProduct from "./components/SeoProduct";

import KonanLoader from "./components/KonanLoader";

import PageLoader from "./components/PageLoader";

import InstallButton from "./components/InstallButton";

// ======================================================
// 🔐 SESSION FRONTEND — AUTORITÉ DU SERVEUR
// ======================================================
// Le backend reste l'autorité réelle.
// Le frontend ne considère jamais localStorage comme une preuve de connexion.
// Les JWT sont dans des cookies HttpOnly et sont envoyés automatiquement par Axios.

// ======================================================
// STOCKAGE LOCAL ROBUSTE — DONNÉES D'INTERFACE UNIQUEMENT
// ======================================================
// Le contenu du navigateur n'est jamais une preuve d'authentification.
// Les autorisations restent exclusivement vérifiées par le backend.
function readSafeLocalJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readStoredClientUser() {
  const user = readSafeLocalJSON("user", null);
  // Même validation d'identifiant que dans la Boutique.
  return user && typeof user === "object" &&
    /^[a-f\d]{24}$/i.test(String(user._id || ""))
    ? user
    : null;
}

function getStableGuestId() {
  try {
    let guestId = localStorage.getItem("guestId");
    if (!guestId || typeof guestId !== "string" || guestId.length > 100) {
      guestId = `guest_${window.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
      localStorage.setItem("guestId", guestId);
    }
    return guestId;
  } catch {
    // Le site reste utilisable si le navigateur bloque le stockage local.
    return `guest_session_${Date.now()}`;
  }
}

function getClientStorageId(user = readStoredClientUser()) {
  return user?._id || getStableGuestId();
}

function readSafeArray(key) {
  const value = readSafeLocalJSON(key, []);
  return Array.isArray(value) ? value : [];
}

function normalizeProductList(items) {
  const unique = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (item && typeof item._id === "string") {
      unique.set(item._id, item);
    }
  }
  return [...unique.values()];
}

const AuthSessionContext = createContext({
  loading: true,
  authenticated: false,
  role: null,
  user: null,
  admin: null,
  driver: null,
  refreshSession: async () => {},
});

function AuthSessionProvider({ children }) {
  const [session, setSession] = useState({
    loading: true,
    authenticated: false,
    role: null,
    user: null,
    admin: null,
    driver: null,
  });

  const refreshSession = async () => {
    try {
      // La session est dynamique et ne doit jamais être servie depuis le cache.
      // Le paramètre unique évite une réponse conditionnelle 304 sans corps JSON.
      const response = await axios.get(
        `https://konanshopping.com/api/auth/session?_=${Date.now()}`,
        {
          withCredentials: true,
          headers: {
            "Cache-Control": "no-cache",
            Pragma: "no-cache",
          },
        }
      );

      const data = response.data || {};

      setSession({
        loading: false,
        authenticated: Boolean(data.authenticated),
        role: data.role || null,
        user: data.user || null,
        admin: data.admin || null,
        driver: data.driver || null,
      });

      // Le cache local reste uniquement utile à l'interface existante.
      // Il ne sert plus à autoriser une route sensible.
      if (data.authenticated) {
        if (data.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
        }

        if (data.admin) {
          localStorage.setItem("admin", JSON.stringify(data.admin));
        }

        if (data.driver) {
          localStorage.setItem("driver", JSON.stringify(data.driver));
        }
      }

      return data;
    } catch (error) {
      setSession({
        loading: false,
        authenticated: false,
        role: null,
        user: null,
        admin: null,
        driver: null,
      });

      return { authenticated: false };
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  return (
    <AuthSessionContext.Provider
      value={{ ...session, refreshSession }}
    >
      {children}
    </AuthSessionContext.Provider>
  );
}

function useAuthSession() {
  return useContext(AuthSessionContext);
}

function AuthLoading() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#ffffff",
        color: "#0b5ed7",
        fontFamily: "Arial, sans-serif",
        fontWeight: 600,
      }}
    >
      Vérification de votre session...
    </div>
  );
}

function RequireUser({ children }) {
  const { loading, authenticated, role } = useAuthSession();

  if (loading) return <AuthLoading />;

  return authenticated && role === "user"
    ? children
    : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }) {
  const { loading, authenticated, role } = useAuthSession();

  if (loading) return <AuthLoading />;

  return authenticated && role === "admin"
    ? children
    : <Navigate to="/admin-login" replace />;
}

function RequireDriver({ children }) {
  const { loading, authenticated, role } = useAuthSession();

  if (loading) return <AuthLoading />;

  return authenticated && role === "driver"
    ? children
    : <Navigate to="/driver-login" replace />;
}

function RequireUserOrAdmin({ children }) {
  const { loading, authenticated, role } = useAuthSession();

  if (loading) return <AuthLoading />;

  return authenticated && (role === "user" || role === "admin")
    ? children
    : <Navigate to="/login" replace />;
}

function Home() {

  // Largeur réactive : les adaptations mobiles se mettent à jour
  // aussi lors d’un redimensionnement ou d’un changement d’orientation.
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    let resizeFrame = null;

    const updateViewportWidth = () => {
      if (resizeFrame !== null) {
        window.cancelAnimationFrame(resizeFrame);
      }

      resizeFrame = window.requestAnimationFrame(() => {
        const nextWidth = window.innerWidth;
        setViewportWidth((currentWidth) =>
          currentWidth === nextWidth ? currentWidth : nextWidth
        );
        resizeFrame = null;
      });
    };

    window.addEventListener("resize", updateViewportWidth, { passive: true });

    return () => {
      window.removeEventListener("resize", updateViewportWidth);
      if (resizeFrame !== null) {
        window.cancelAnimationFrame(resizeFrame);
      }
    };
  }, []);

  const navigate = useNavigate();

  const location = useLocation();
  const { loading: authLoading, authenticated, role, user: sessionUser } = useAuthSession();
  const currentClient = authenticated && role === "user" ? sessionUser : null;

const [favoritesCount,
setFavoritesCount] =
useState(0);

const [clickSound] = useState(
  () => new Audio("/sounds/click.mp3")
);

const playSound = () => {

  clickSound.currentTime = 0;

  clickSound.volume = 0.5;

  clickSound.play().catch(() => {});

};

useEffect(() => {

  console.log("Effect 1");

  const updateFavorites =
    () => {

      const user = currentClient;

      const clientId =

        user?._id ||

        getStableGuestId();

      const favoritesKey =
        `favorites_${clientId}`;

      const favorites = readSafeArray(favoritesKey);

      setFavoritesCount(
        favorites.length
      );

    };

  // LOAD INITIAL

  updateFavorites();

  // LIVE UPDATE

  window.addEventListener("favoritesUpdated", updateFavorites);
  window.addEventListener("storage", updateFavorites);

  return () => {

    window.removeEventListener("favoritesUpdated", updateFavorites);
    window.removeEventListener("storage", updateFavorites);

  };

}, [currentClient?._id]);

const user = currentClient;

const clientId =

  user?._id ||

  getStableGuestId();

// JWT uniquement pour les appels backend nécessitant l'identité du client.
const authHeaders = {};

const favoritesKey =
  `favorites_${clientId}`;

// Synchronisation du panier connecté avec MongoDB.
// Le serveur reste la source de vérité ; le panier invité est fusionné une seule
// fois et n'est supprimé qu'après confirmation de l'enregistrement serveur.
useEffect(() => {
  if (!authenticated || role !== "user" || !currentClient?._id) return;

  let cancelled = false;
  const accountId = String(currentClient._id);
  const accountCartKey = `cart_${accountId}`;
  const accountFavoritesKey = `favorites_${accountId}`;
  const guestId = (() => {
    try { return localStorage.getItem("guestId"); } catch { return null; }
  })();
  const guestCartKey = guestId ? `cart_${guestId}` : null;
  const guestFavoritesKey = guestId ? `favorites_${guestId}` : null;

  const syncAccount = async () => {
    try {
      // Lecture protégée : le backend contrôle que le cookie correspond au compte.
      const response = await axios.get(
        `https://konanshopping.com/api/cart/${encodeURIComponent(accountId)}`,
        { withCredentials: true }
      );
      if (cancelled) return;

      const serverRows = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.cart) ? response.data.cart : [];
      const serverCart = serverRows.map((row) => {
        const product = row?.productId && typeof row.productId === "object"
          ? row.productId : null;
        if (!product?._id) return null;
        return { ...product, quantity: Math.max(1, Math.min(100, Number(row.quantity) || 1)) };
      }).filter(Boolean);

      const localAccountCart = readSafeArray(accountCartKey);
      const guestCart = guestCartKey ? readSafeArray(guestCartKey) : [];
      const migrationKey = guestId ? `cartMerged_${accountId}_${guestId}` : null;
      const guestAlreadyMerged = migrationKey ? localStorage.getItem(migrationKey) === "1" : true;
      const merged = new Map();
      for (const item of serverCart) merged.set(String(item._id), item);
      // Récupère les éventuels articles locaux historiques sans additionner
      // une seconde fois les quantités déjà présentes dans MongoDB.
      for (const item of localAccountCart) {
        if (!item?._id) continue;
        const id = String(item._id);
        const previous = merged.get(id);
        const localQuantity = Math.max(1, Number(item.quantity) || 1);
        merged.set(id, previous
          ? { ...item, ...previous, quantity: Math.max(localQuantity, Number(previous.quantity) || 1) }
          : { ...item, quantity: localQuantity });
      }
      if (!guestAlreadyMerged) {
        for (const item of guestCart) {
          if (!item?._id) continue;
          const id = String(item._id);
          const previous = merged.get(id);
          merged.set(id, {
            ...(previous || {}), ...item,
            quantity: Math.min(100, (Number(previous?.quantity) || 0) + Math.max(1, Number(item.quantity) || 1))
          });
        }
      }
      const mergedCart = [...merged.values()];

      // Le marqueur évite de fusionner à nouveau le même panier invité.
      if (migrationKey && !guestAlreadyMerged) localStorage.setItem(migrationKey, "1");
      // Écrit des quantités absolues (pas des incréments) : réessayer est sans doublon.
      await axios.post(
        "https://konanshopping.com/api/cart-sync",
        { items: mergedCart.map((item) => ({ productId: String(item._id), quantity: Math.max(1, Math.min(100, Number(item.quantity) || 1)) })) },
        { withCredentials: true }
      );
      if (cancelled) return;

      const mergedFavorites = normalizeProductList([
        ...readSafeArray(accountFavoritesKey),
        ...(guestFavoritesKey ? readSafeArray(guestFavoritesKey) : [])
      ]);
      localStorage.setItem(accountCartKey, JSON.stringify(mergedCart));
      localStorage.setItem(`checkoutCart_${accountId}`, JSON.stringify(mergedCart));
      localStorage.setItem("cartCount", String(mergedCart.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0)));
      localStorage.setItem(accountFavoritesKey, JSON.stringify(mergedFavorites));
      if (guestCartKey) {
        localStorage.removeItem(guestCartKey);
        localStorage.removeItem(`checkoutCart_${guestId}`);
      }
      if (guestFavoritesKey) localStorage.removeItem(guestFavoritesKey);

      setCart(mergedCart);
      setLikedProducts(mergedFavorites.map((item) => item._id));
      setFavoritesCount(mergedFavorites.length);
      window.dispatchEvent(new Event("cartUpdated"));
      window.dispatchEvent(new Event("favoritesUpdated"));

      // Les favoris gardent leur endpoint et leur comportement existants.
      await Promise.allSettled(mergedFavorites.map((product) => axios.post(
        "https://konanshopping.com/api/favorites",
        { productId: product._id },
        { withCredentials: true }
      )));
    } catch (error) {
      // Si le serveur a refusé la synchronisation, autoriser une nouvelle tentative.
      if (guestId) {
        try { localStorage.removeItem(`cartMerged_${accountId}_${guestId}`); } catch {}
      }
      console.warn("Synchronisation du panier MongoDB impossible ; données locales conservées :", error);
    }
  };

  syncAccount();
  return () => { cancelled = true; };
}, [authenticated, role, currentClient?._id]);


const [likedProducts, setLikedProducts] =
  useState([]);

// Animation décorative déclenchée uniquement lorsqu'un produit est ajouté aux favoris.
const [heartBurstProducts, setHeartBurstProducts] = useState([]);
const [heartBurstOrigins, setHeartBurstOrigins] = useState({});

// Popup des avis clients : déclenchée par la première action existante
// (like ou ajout au panier), avec un délai de 5 secondes.
// La sélection est propre à la session du navigateur et n'utilise aucun clientId.
const [reviewPromptOpen, setReviewPromptOpen] = useState(false);
const [reviewPromptScheduled, setReviewPromptScheduled] = useState(false);
const [reviewPromptReviews, setReviewPromptReviews] = useState([]);
const showReviewPromptOnce = () => {
  try {
    if (sessionStorage.getItem("konan_review_prompt_seen") === "1") return;
  } catch (error) {
    // Le contrôle de session reste également protégé par l'état React.
  }
  setReviewPromptScheduled(true);
};

useEffect(() => {
  const updateLikedProducts = () => {
    const favorites = readSafeArray(favoritesKey);
    setLikedProducts(favorites.map((item) => item._id));
  };

  updateLikedProducts();
  window.addEventListener("favoritesUpdated", updateLikedProducts);
  window.addEventListener("storage", updateLikedProducts);

  return () => {
    window.removeEventListener("favoritesUpdated", updateLikedProducts);
    window.removeEventListener("storage", updateLikedProducts);
  };
}, [favoritesKey]);

const admin = readSafeLocalJSON("admin", null);

// Les deux champs ont leurs propres suggestions et leur propre rythme.
// Les expressions courtes sont réservées à la barre compacte/mobile.
const shortPlaceholders = [
  "montre",
  "chemise",
  "Jordan 4",
  "sac à dos",
  "t-shirt",
  "parfum",
  "écouteurs",
  "iPhone",
  "Nike",
  "Samsung",
  "promotion",
  "livraison"
];

// Les expressions longues apparaissent dans la grande barre de recherche.
const longPlaceholders = [
  "que recherchez-vous aujourd’hui ?",
  "découvrez nos nouvelles collections",
  "chaussures pour homme et femme",
  "smartphones disponibles en promotion",
  "profitez de nos meilleures offres",
  "des sacs tendance pour toutes vos sorties",
  "livraison rapide partout au Cameroun",
  "créez votre compte et profitez de vos avantages",
  "bénéficiez de 5 000 FCFA offerts sur votre premier achat"
];

const [loading,
setLoading] =
useState(false);

const [shortPlaceholderIndex, setShortPlaceholderIndex] =
  useState(0);

const [longPlaceholderIndex, setLongPlaceholderIndex] =
  useState(0);

useEffect(()=>{

  console.log("Effect 3");

 trackVisitor();

},[]);

const trackVisitor = async () => {

  // Ne pas exécuter en développement
  if (import.meta.env.DEV) return;

  try {

    const response = await fetch(
      "https://ipapi.co/json/"
    );

    if (!response.ok) {
      console.log("Impossible de récupérer la géolocalisation");
      return;
    }

    const geo = await response.json();

    console.log(geo);

    await axios.post(
      "https://konanshopping.com/api/track-visitor",
      {
        ip: geo.ip,
        country: geo.country,
        city: geo.city,
        device: navigator.userAgent,
      }
    );

  } catch (err) {

    console.log("Erreur suivi visiteur :", err);

  }

};

useEffect(() => {

  console.log("Effect 4");

  // Rotation indépendante : chaque barre conserve son propre style d’animation.
  const shortInterval = window.setInterval(() => {
    setShortPlaceholderIndex((prev) =>
      (prev + 1) % shortPlaceholders.length
    );
  }, 2300);

  const longInterval = window.setInterval(() => {
    setLongPlaceholderIndex((prev) =>
      (prev + 1) % longPlaceholders.length
    );
  }, 3100);

  return () => {
    window.clearInterval(shortInterval);
    window.clearInterval(longInterval);
  };

}, []);

const [image,setImage] =
useState(null);

const [showAlert, setShowAlert] =
  useState(false);

  const [showBottomNav, setShowBottomNav] = useState(true);

  // Header compact au scroll : on conserve toute la logique existante
  // et on change uniquement l'affichage du header selon la direction.
  const [compactHeader, setCompactHeader] = useState(false);

useEffect(() => {

  console.log("Effect 5");

  let scrollTimer;
  let lastScrollY = window.scrollY;

  // Distance cumulée de remontée avant de réafficher
  // le header complet. Cela évite qu'un petit mouvement
  // vers le haut donne l'impression que le header bug.
  let upwardScrollDistance = 0;

  const handleScroll = () => {

    const currentScrollY = window.scrollY;
    const delta = currentScrollY - lastScrollY;

    // =========================
    // HEADER PREMIUM AU SCROLL
    // =========================

    if (Math.abs(delta) >= 4) {

      // Le client descend : header compact
      if (currentScrollY > 70 && delta > 0) {
        upwardScrollDistance = 0;
        setCompactHeader(true);
      }

      // Le client remonte :
      // on attend une remontée significative
      // avant de réafficher tout le header.
      else if (delta < 0) {

        upwardScrollDistance += Math.abs(delta);

        if (
          upwardScrollDistance >= 80 ||
          currentScrollY <= 10
        ) {
          setCompactHeader(false);
          upwardScrollDistance = 0;
        }

      }

    }

    // Toujours afficher le header complet tout en haut
    if (currentScrollY <= 10) {
      setCompactHeader(false);
      upwardScrollDistance = 0;
    }

    lastScrollY = currentScrollY;

    // =========================
    // LE CLIENT SCROLL
    // =========================

    setShowBottomNav(false);

    // Annuler le précédent timer
    clearTimeout(scrollTimer);

    // =========================
    // ATTENDRE 5 SECONDES
    // SANS SCROLL
    // =========================

    scrollTimer = setTimeout(() => {

      setShowBottomNav(true);

    }, 5000);

  };

  window.addEventListener(
    "scroll",
    handleScroll,
    { passive: true }
  );

  return () => {

    window.removeEventListener(
      "scroll",
      handleScroll
    );

    clearTimeout(scrollTimer);

  };

}, []);

const [showWelcomePopup, setShowWelcomePopup] =
  useState(false);

// La vérification du cookie HttpOnly est asynchrone.
// On attend donc la réponse du serveur avant de décider d'afficher l'offre.
useEffect(() => {

  console.log("Effect 6");

  // Ne jamais programmer la popup tant que le serveur vérifie la session.
  if (authLoading) return;

  // Un client déjà connecté ne doit jamais voir l'offre de bienvenue.
  if (authenticated && role === "user") {
    setShowWelcomePopup(false);
    return;
  }

  // =====================
  // POPUP DÉJÀ AFFICHÉE ?
  // =====================

  const alreadySeen =
    sessionStorage.getItem(
      "welcomePopup"
    );

  if (alreadySeen) return;

  // =====================
  // AFFICHER APRÈS 5 SECONDES
  // =====================

  const timer = setTimeout(() => {

    setShowWelcomePopup(true);

    sessionStorage.setItem(
      "welcomePopup",
      "true"
    );

  }, 5000);

  return () =>
    clearTimeout(timer);

}, [authLoading, authenticated, role]);

const [aiProducts,
setAiProducts] =
useState([]);

  const [products, setProducts] =
  useState([]);

// Avis authentiques issus des produits déjà chargés par l'API.
// Seuls les avis de comptes identifiés, avec photo, commentaire et note valide,
// peuvent être proposés dans la popup. Aucun identifiant client n'est utilisé.
const popupCustomerReviews = useMemo(() => {
  const allReviews = (Array.isArray(products) ? products : []).flatMap((product) =>
    (Array.isArray(product?.reviews) ? product.reviews : []).map((review) => ({
      ...review,
      productName: product?.name || product?.title || "Produit KONAN SHOPPING",
    }))
  );

  const eligibleReviews = allReviews.filter((review) => {
    const rating = Number(review?.rating);
    return review?.accountVerified === true &&
      typeof review?.name === "string" && review.name.trim() !== "" &&
      typeof review?.avatar === "string" && review.avatar.trim() !== "" &&
      typeof review?.comment === "string" && review.comment.trim() !== "" &&
      Number.isFinite(rating) && rating >= 1 && rating <= 5;
  });

  // Un seul avis par nom de client : impossible de tirer deux avis
  // attribués au même nom, même s'ils concernent des produits différents.
  const uniqueCustomers = new Map();
  eligibleReviews.forEach((review) => {
    const customerKey = review.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("fr");
    if (customerKey && !uniqueCustomers.has(customerKey)) {
      uniqueCustomers.set(customerKey, review);
    }
  });

  return Array.from(uniqueCustomers.values());
}, [products]);

// Attend que les produits et leurs avis soient disponibles, puis ouvre la popup
// 5 secondes après l'action. Deux avis distincts sont tirés au hasard par session.
useEffect(() => {
  if (!reviewPromptScheduled || reviewPromptOpen) return;

  try {
    if (sessionStorage.getItem("konan_review_prompt_seen") === "1") {
      setReviewPromptScheduled(false);
      return;
    }
  } catch (error) {
    // Continuer avec la protection d'état React si sessionStorage est indisponible.
  }

  if (popupCustomerReviews.length < 2) return;

  const timer = window.setTimeout(() => {
    const shuffled = [...popupCustomerReviews];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setReviewPromptReviews(shuffled.slice(0, 2));
    setReviewPromptOpen(true);
    setReviewPromptScheduled(false);
    try {
      sessionStorage.setItem("konan_review_prompt_seen", "1");
    } catch (error) {
      // L'affichage reste limité par l'état React pour cette page.
    }
  }, 5000);

  return () => window.clearTimeout(timer);
}, [reviewPromptScheduled, reviewPromptOpen, popupCustomerReviews]);

const [homeLoading, setHomeLoading] =
  useState(true);


    const randomizedProducts = useMemo(() => {

  if (products.length === 0) {
    return [];
  }

  // =========================
  // RETOUR DE PRODUCT DETAILS
  // =========================

  if (location.state?.productsOrder?.length) {

    const ids =
      location.state.productsOrder;

    return ids
      .map((id) =>
        products.find(
          (p) => p._id === id
        )
      )
      .filter(Boolean);
  }

  // =========================
  // NOUVELLE ARRIVÉE
  // =========================

  return [...products].sort(
    () => Math.random() - 0.5
  );

}, [
  products,
  location.state?.productsOrder
]);

    const [suggestions, setSuggestions] =
useState([]);

  const [cart, setCart] = useState(() => {
    const clientId = getClientStorageId();
    return readSafeArray(`cart_${clientId}`);
  });

  // Le badge et le panier de l'accueil suivent les changements effectués
  // depuis Boutique ou Checkout, y compris dans un autre onglet.
  useEffect(() => {
    const refreshCart = () => {
      // Même source d'identification et même clé que la Boutique.
      const activeClientId = getClientStorageId();
      const nextCart = readSafeArray(`cart_${activeClientId}`);
      setCart((previous) =>
        JSON.stringify(previous) === JSON.stringify(nextCart) ? previous : nextCart
      );
    };

    refreshCart();
    window.addEventListener("cartUpdated", refreshCart);
    window.addEventListener("storage", refreshCart);
    return () => {
      window.removeEventListener("cartUpdated", refreshCart);
      window.removeEventListener("storage", refreshCart);
    };
  }, [currentClient?._id]);

  // Même mécanisme de sauvegarde que la Boutique : le panier React est
  // normalisé puis écrit dans les clés panier et checkout du même client.
  useEffect(() => {
    const clientId = getClientStorageId();
    const safeCart = Array.isArray(cart)
      ? cart.filter((item) => item && typeof item === "object" && typeof item._id === "string")
          .map((item) => ({
            ...item,
            quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)),
          }))
      : [];

    try {
      localStorage.setItem(`cart_${clientId}`, JSON.stringify(safeCart));
      localStorage.setItem(`checkoutCart_${clientId}`, JSON.stringify(safeCart));
      localStorage.setItem(
        "cartCount",
        String(safeCart.reduce((sum, item) => sum + item.quantity, 0))
      );
    } catch (error) {
      console.warn("Sauvegarde locale du panier indisponible :", error);
    }

    window.dispatchEvent(new Event("cartUpdated"));
  }, [cart]);

 const [search, setSearch] = useState("");
const [searchQuery, setSearchQuery] = useState("");
const [searchClicked, setSearchClicked] = useState(false);
const [searchDone, setSearchDone] = useState(false);

useEffect(() => {
  if (!searchDone) return;
  const timer = window.setTimeout(() => setSearchDone(false), 1800);
  return () => window.clearTimeout(timer);
}, [searchDone]);

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

const recognition =
  SpeechRecognition
    ? new SpeechRecognition()
    : null;

if (recognition) {
  recognition.lang = "fr-FR";
  // Retour progressif du texte pendant que l'utilisateur parle.
  recognition.continuous = true;
  recognition.interimResults = true;
}

const showVoiceNotification = async (title, body, tag = "konan-voice") => {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") {
      return false;
    }

    const options = {
      body,
      tag,
      renotify: false,
      requireInteraction: false,
      silent: true,
    };

    // Sur les PWA compatibles (notamment iOS installé sur l'écran d'accueil),
    // privilégie showNotification via le service worker.
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.showNotification) {
        await registration.showNotification(title, options);
        return true;
      }
    }

    // Repli pour les navigateurs qui autorisent directement Notification().
    const notification = new Notification(title, options);
    window.setTimeout(() => notification.close(), 4500);
    return true;
  } catch (error) {
    console.warn("Notification vocale indisponible :", error);
    return false;
  }
};

const startVoice = async () => {
  if (!recognition) {
    window.alert(
      "La recherche vocale en direct n'est pas disponible sur ce navigateur. Essayez Chrome ou Edge récent."
    );
    return;
  }

  // Les notifications système nécessitent l'autorisation explicite du navigateur.
  if (!("Notification" in window)) {
    window.alert(
      "Les notifications système ne sont pas prises en charge par ce navigateur. La recherche vocale reste disponible."
    );
  } else if (Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch (error) {
      console.warn("Autorisation des notifications non obtenue :", error);
    }
  }

  if ("Notification" in window && Notification.permission === "denied") {
    window.alert(
      "Les notifications KONAN SHOPPING sont bloquées. Autorisez les notifications du site dans les paramètres du navigateur pour les recevoir. La recherche vocale va quand même démarrer."
    );
  }

  recognition.onstart = () => {
    showVoiceNotification(
      "KONAN SHOPPING — Recherche vocale",
      "Je vous écoute. Votre texte s'affichera pendant que vous parlez.",
      "konan-voice-listening"
    );
  };

  recognition.onresult = (event) => {
    let finalTranscript = "";
    let interimTranscript = "";

    // Reconstruit tout le texte reconnu, y compris les résultats provisoires.
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result?.[0]?.transcript || "";

      if (result.isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    const liveTranscript = `${finalTranscript}${interimTranscript}`.trim();

    if (liveTranscript) {
      setSearch(liveTranscript);
      setSuggestions([]);
    }

    if (finalTranscript.trim()) {
      showVoiceNotification(
        "KONAN SHOPPING — Texte reconnu",
        "Votre texte a été reconnu. Vous pouvez continuer à parler ou cliquer sur Rechercher.",
        "konan-voice-result"
      );
    }
  };

  recognition.onerror = (event) => {
    const message =
      event.error === "not-allowed" || event.error === "service-not-allowed"
        ? "Accès au microphone refusé. Autorisez le microphone dans les paramètres du navigateur."
        : event.error === "no-speech"
          ? "Aucune voix détectée. Réessayez près du microphone."
          : event.error === "audio-capture"
            ? "Aucun microphone disponible. Vérifiez votre appareil."
            : "La recherche vocale a rencontré un problème. Veuillez réessayer.";

    showVoiceNotification(
      "KONAN SHOPPING — Recherche vocale",
      message,
      "konan-voice-error"
    );
  };

  recognition.onend = () => {
    // Ne lance jamais la recherche automatiquement à la fin de la dictée.
    showVoiceNotification(
      "KONAN SHOPPING — Dictée terminée",
      "Vérifiez le texte puis cliquez sur Rechercher.",
      "konan-voice-ended"
    );
  };

  try {
    recognition.start();
  } catch (err) {
    console.log("Erreur recherche vocale :", err);
    showVoiceNotification(
      "KONAN SHOPPING — Recherche vocale",
      "La recherche vocale est déjà active ou ne peut pas démarrer. Réessayez dans un instant.",
      "konan-voice-catch"
    );
  }
};

  const [
    selectedCategory,
    setSelectedCategory
  ] = useState("Tous");

useEffect(() => {

  console.log("Effect 7");

  const loadProducts = async () => {

    try {

      // =========================
      // AFFICHAGE RAPIDE DU CACHE
      // =========================

      const cached = sessionStorage.getItem("konan_home_products");

      if (cached) {
        try {
          const cachedProducts = JSON.parse(cached);
          if (Array.isArray(cachedProducts)) {
            setProducts(cachedProducts);
            setHomeLoading(false);
          } else {
            sessionStorage.removeItem("konan_home_products");
          }
        } catch {
          sessionStorage.removeItem("konan_home_products");
        }
      }

      // =========================
      // REVALIDATION DES PRODUITS ET DES AVIS
      // =========================
      // Le cache affiche immédiatement les cartes, puis l'API remplace
      // les données avec la version la plus récente (dont reviews).

      const res = await axios.get(
        `https://konanshopping.com/api/products?_konan_refresh=${Date.now()}`,
        {
          withCredentials: true,
          headers: {
            "Cache-Control": "no-cache",
            Pragma: "no-cache",
          },
        }
      );

      const productsData = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.products)
          ? res.data.products
          : [];

      setProducts(productsData);

      sessionStorage.setItem(
        "konan_home_products",
        JSON.stringify(productsData)
      );

    }

    catch (err) {

      console.log(
        "Erreur chargement produits :",
        err
      );

    }

    finally {

      setHomeLoading(false);

    }

  };

  console.log("HOME MOUNT");

  loadProducts();

}, []);

useEffect(() => {

console.log("Effect 8");

  if (location.state?.scrollY != null) {
    requestAnimationFrame(() => {
      window.scrollTo({
        top: location.state.scrollY,
        behavior: "auto",
      });
    });
  }
}, [location]);

useEffect(() => {

  if (
    location.state?.visibleProducts
  ) {

    setVisibleProducts(
      location.state.visibleProducts
    );

  }

}, [location.state?.visibleProducts]);


  const [addedProduct, setAddedProduct] =
useState(null);

useEffect(() => {

  console.log("Effect 10");
  console.log("addedProduct =", addedProduct);
}, [addedProduct]);

  const addToCart = (product) => {
    if (!product || typeof product._id !== "string" || !product._id) return;

    setCart((previousCart) => {
      const currentCart = Array.isArray(previousCart) ? previousCart : [];
      const existingProduct = currentCart.find(
        (item) => String(item?._id) === String(product._id)
      );

      if (existingProduct) {
        return currentCart.map((item) =>
          String(item?._id) === String(product._id)
            ? {
                ...item,
                quantity: Math.min(99, (Number(item.quantity) || 1) + 1),
              }
            : item
        );
      }

      return [
        ...currentCart,
        {
          ...product,
          quantity: 1,
        },
      ];
    });
  };

const [visibleProducts, setVisibleProducts] =
  useState(8);

// État visuel indépendant : il ne modifie ni les produits,
// ni le panier, ni les règles métier ou d'authentification.
const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);

// Le nombre de produits regroupés dans chaque rangée évolue
// avec la largeur réelle de l'écran (mobile, tablette, PC et TV).
const productsPerHorizontalRow = Math.max(
  4,
  Math.ceil(viewportWidth / 320) * 2
);


// Liste complète réellement affichable après les filtres existants.
// La règle de recherche/catégorie est conservée à l'identique afin
// de connaître le vrai nombre de produits avant d'autoriser le footer.
const productsForDisplay = useMemo(() => {
  const sourceProducts =
    aiProducts.length > 0 ? aiProducts : randomizedProducts;

  const matchingProducts = sourceProducts.filter((product) => {
    const normalize = (text = "") =>
      text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s]/g, " ");

    const stopWords = [
      "je","j","veux","voudrais","cherche",
      "recherche","montre","moi","une","un",
      "des","de","du","la","le","les","pour",
      "avec","et","ou","svp","stp","sil","plait"
    ];

    const keywords = normalize(searchQuery)
      .split(/\s+/)
      .filter(
        word =>
          word &&
          !stopWords.includes(word)
      );

    const text = normalize(`
      ${product.name}
      ${product.category}
      ${product.description || ""}
      ${product.brand || ""}
    `);

    const matchSearch =
      !searchClicked ||
      keywords.length === 0
        ? true
        : keywords.some(word => text.includes(word));

    const matchCategory =
      selectedCategory === "Tous"
        ? true
        : product.category === selectedCategory;

    return matchSearch && matchCategory;
  });

  if (searchClicked && matchingProducts.length > 0) {
    return matchingProducts;
  }

  return randomizedProducts.filter(product =>
    selectedCategory === "Tous"
      ? true
      : product.category === selectedCategory
  );
}, [
  searchClicked,
  aiProducts,
  randomizedProducts,
  searchQuery,
  selectedCategory
]);

const showProductsFooter =
  visibleProducts >= productsForDisplay.length &&
  !loadingMoreProducts;


useEffect(() => {

  console.log("Effect 11");

  let animationFrame = null;
  let lastRevealAt = 0;

  const handleScroll = () => {
    if (animationFrame !== null) return;

    animationFrame = window.requestAnimationFrame(() => {
      animationFrame = null;

      const distanceToBottom =
        document.documentElement.scrollHeight -
        (window.innerHeight + window.scrollY);

      const availableProducts = productsForDisplay.length;

      // Préparer la suite avant que le client n'arrive au bas de la page.
      if (
        distanceToBottom <= 1000 &&
        visibleProducts < availableProducts &&
        !loadingMoreProducts
      ) {
        const now = Date.now();

        // Évite les déclenchements répétés pendant un même défilement.
        if (now - lastRevealAt < 500) return;

        lastRevealAt = now;
        // Affiche d'abord les cartes squelettes ; le lot réel est ajouté
        // après leur courte animation de préparation.
        setLoadingMoreProducts(true);

      }
    });
  };

  window.addEventListener("scroll", handleScroll, { passive: true });

  return () => {
    window.removeEventListener("scroll", handleScroll);

    if (animationFrame !== null) {
      window.cancelAnimationFrame(animationFrame);
    }

  };

}, [visibleProducts, productsForDisplay.length, loadingMoreProducts]);

// Les cartes squelettes restent visibles pendant la préparation du lot suivant.
// Le nouveau lot réel est ensuite inséré, puis le skeleton disparaît après peinture.
useEffect(() => {
  if (!loadingMoreProducts) return;

  let revealTimer = null;
  let firstFrame = null;
  let secondFrame = null;
  let finishTimer = null;

  revealTimer = window.setTimeout(() => {
    setVisibleProducts((current) =>
      Math.min(current + 8, productsForDisplay.length)
    );

    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        finishTimer = window.setTimeout(() => {
          setLoadingMoreProducts(false);
        }, 280);
      });
    });
  }, 520);

  return () => {
    if (revealTimer !== null) window.clearTimeout(revealTimer);
    if (firstFrame !== null) window.cancelAnimationFrame(firstFrame);
    if (secondFrame !== null) window.cancelAnimationFrame(secondFrame);
    if (finishTimer !== null) window.clearTimeout(finishTimer);
  };
}, [loadingMoreProducts, productsForDisplay.length]);

useEffect(() => {

  console.log("Effect 12");

  const logScroll = () => {

    console.log("window scroll");

    console.log("scrollY :", window.scrollY);

    console.log("innerHeight :", window.innerHeight);

    console.log("body :", document.body.scrollHeight);

    console.log("document :", document.documentElement.scrollHeight);

  };

  window.addEventListener("scroll", logScroll);

  return () => window.removeEventListener("scroll", logScroll);

}, []);

const searchProducts = async () => {
  if (loading) return;

  const hasImage = Boolean(image);
  const hasText = Boolean(search.trim());
  if (!hasImage && !hasText) {
    setShowAlert(true);
    return;
  }

  setSearchDone(false);
  setSearchClicked(true);
  setSearchQuery(search);
  const loadingStartedAt = Date.now();
  setLoading(true);

  try {
    // Recherche par image : endpoint, payload et authentification inchangés.
    if (image) {
      const formData = new FormData();
      formData.append("image", image);
      const res = await axios.post(
        "https://konanshopping.com/api/products/ai-search",
        formData,
        { headers: authHeaders }
      );
      console.log(res.data);
      setAiProducts(res.data.products);
    } else if (search.trim() !== "") {
      // Recherche texte : conserve le filtrage existant.
      setSearchClicked(true);
      setSearchQuery(search);
    }

    // Laisse le temps à l'animation d'être visible, même pour une recherche rapide.
    const elapsed = Date.now() - loadingStartedAt;
    if (elapsed < 550) {
      await new Promise((resolve) => window.setTimeout(resolve, 550 - elapsed));
    }
    setSearchDone(true);
  } catch (err) {
    console.log(err);
  } finally {
    setLoading(false);
  }
};

if (
  homeLoading &&
  !location.state?.productsOrder
) {
  return <KonanLoader />;
}

  return (
  <>
  <style>{`
    /* Suggestions discrètes, en minuscules, avec deux animations distinctes. */
    .konan-search-long,
    .konan-search-short {
      text-transform: none !important;
      font-weight: 400 !important;
      letter-spacing: 0 !important;
    }
    .konan-search-long::placeholder {
      color: #9CA3AF !important;
      -webkit-text-fill-color: #9CA3AF !important;
      opacity: .82 !important;
      font-weight: 400 !important;
      text-transform: none !important;
      animation: konan-placeholder-long 3.1s ease-in-out infinite;
    }
    .konan-search-short::placeholder {
      color: #A1A1AA !important;
      -webkit-text-fill-color: #A1A1AA !important;
      opacity: .84 !important;
      font-weight: 400 !important;
      text-transform: none !important;
      animation: konan-placeholder-short 2.3s ease-in-out infinite;
    }
    @keyframes konan-placeholder-long {
      0%, 100% { opacity: .55; letter-spacing: 0; }
      45% { opacity: .95; letter-spacing: .12px; }
    }
    @keyframes konan-placeholder-short {
      0%, 100% { opacity: .5; }
      35% { opacity: 1; }
      65% { opacity: .78; }
    }
    @media (prefers-reduced-motion: reduce) {
      .konan-search-long::placeholder,
      .konan-search-short::placeholder {
        animation: none !important;
      }
    }

    /* Responsive safeguards: desktop, tablet, mobile and Safari iOS */
    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body, #root {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      margin: 0;
    }

    html {
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
      scroll-padding-top: env(safe-area-inset-top, 0px);
      scroll-padding-bottom: env(safe-area-inset-bottom, 0px);
    }

    body {
      overflow-x: hidden;
      overscroll-behavior-x: none;
    }

    img, video, iframe, canvas, svg {
      max-width: 100%;
    }

    button, input, textarea, select {
      max-width: 100%;
      font: inherit;
    }

    button, a, input, textarea, select {
      -webkit-tap-highlight-color: transparent;
    }

    input, textarea, select {
      font-size: 16px;
    }

    .konan-home-page {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-x: clip;
      isolation: isolate;
    }

    /* Cadre léger sans réduire inutilement la largeur utile sur mobile. */
    .konan-home-page {
      box-sizing: border-box;
      border: 0;
      box-shadow: none;
    }
    .konan-search-dots {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 25px;
    }
    .konan-search-dots span {
      width: 5px; height: 5px; border-radius: 50%;
      background: currentColor;
      animation: konan-search-dot 900ms ease-in-out infinite;
    }
    .konan-search-dots span:nth-child(2) { animation-delay: 140ms; }
    .konan-search-dots span:nth-child(3) { animation-delay: 280ms; }
    @keyframes konan-search-dot {
      0%, 60%, 100% { transform: translateY(0); opacity: .55; }
      30% { transform: translateY(-4px); opacity: 1; }
    }
    .konan-search-skeleton-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px; width: 100%; padding: 12px 0 18px;
    }
    .konan-search-skeleton-card {
      min-width: 0; overflow: hidden; border: 1px solid #e8edf4;
      border-radius: 14px; background: #fff; padding: 9px;
      box-shadow: 0 4px 14px rgba(15, 23, 42, .045);
    }
    .konan-search-skeleton-shape {
      display: block; border-radius: 8px;
      background: linear-gradient(100deg, #edf1f6 20%, #f8fafc 38%, #edf1f6 56%);
      background-size: 220% 100%; animation: konan-skeleton-shimmer 1.25s ease-in-out infinite;
    }
    .konan-search-skeleton-image { width: 100%; aspect-ratio: 1 / .88; }
    .konan-search-skeleton-line { height: 10px; margin-top: 10px; }
    .konan-search-skeleton-line.short { width: 58%; }
    @keyframes konan-skeleton-shimmer {
      0% { background-position: 100% 0; }
      100% { background-position: -100% 0; }
    }
    @media (max-width: 767px) {
      .konan-home-page {
        width: 100% !important;
        max-width: 100% !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
        padding-left: calc(8px + env(safe-area-inset-left, 0px)) !important;
        padding-right: calc(8px + env(safe-area-inset-right, 0px)) !important;
        border: 0 !important;
        border-radius: 0;
        background: #fff;
      }
      .konan-search-skeleton-grid { gap: 9px; }
    }

    /* Très petits écrans : préserver davantage de largeur pour les produits. */
    @media (max-width: 380px) {
      .konan-home-page {
        padding-left: calc(6px + env(safe-area-inset-left, 0px)) !important;
        padding-right: calc(6px + env(safe-area-inset-right, 0px)) !important;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .konan-search-dots span, .konan-search-skeleton-shape { animation: none !important; }
    }

    .konan-home-page > * {
      min-width: 0;
      max-width: 100%;
    }

    @media (max-width: 767px) {
      /* Safari iOS zooms when a focused text field is smaller than 16px. */
      .konan-home-page input:not([type="file"]):not([type="checkbox"]):not([type="radio"]),
      .konan-home-page textarea,
      .konan-home-page select {
        font-size: 16px !important;
        line-height: 1.25;
        max-width: 100%;
      }

      .konan-seasonal-header {
        left: 0;
        right: 0;
        width: 100%;
        max-width: 100%;
      }
    }

    /* Skeletons premium : même silhouette que les vraies cartes, avec reflet animé. */
    @keyframes konanSkeletonShimmer {
      0% { background-position: 180% 0; }
      100% { background-position: -180% 0; }
    }

    @keyframes konanSkeletonFloat {
      0%, 100% { transform: translateY(0); opacity: .88; }
      50% { transform: translateY(-2px); opacity: 1; }
    }

    .konan-product-skeleton {
      background: var(--season-surface, #fff);
      border: 1px solid #e9edf3;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(15, 23, 42, .045);
      pointer-events: none;
      user-select: none;
    }

    .konan-skeleton-shimmer {
      background: linear-gradient(100deg, #edf0f5 15%, #f8fafc 32%, #e7ebf2 48%, #f8fafc 64%, #edf0f5 82%);
      background-size: 240% 100%;
      animation: konanSkeletonShimmer 1.35s ease-in-out infinite;
    }

    .konan-skeleton-image {
      position: relative;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: radial-gradient(ellipse at 50% 42%, #fff 0%, #f4f6fa 58%, #edf1f6 100%);
    }

    .konan-skeleton-product-art {
      position: relative;
      width: 43%;
      height: 62%;
      border-radius: 18px;
      background: linear-gradient(145deg, rgba(255,255,255,.96), rgba(218,225,235,.78));
      box-shadow: 0 12px 24px rgba(41, 55, 77, .10), inset 0 1px 2px rgba(255,255,255,.95);
      animation: konanSkeletonFloat 2.4s ease-in-out infinite;
    }

    .konan-skeleton-product-art::before {
      content: "";
      position: absolute;
      width: 54%;
      height: 8%;
      left: 23%;
      top: 13%;
      border-radius: 99px;
      background: rgba(174, 185, 201, .38);
    }

    .konan-skeleton-product-art::after {
      content: "";
      position: absolute;
      width: 34%;
      height: 34%;
      left: 33%;
      top: 34%;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #fff, #d9e0ea 75%);
      box-shadow: 0 2px 8px rgba(71, 85, 105, .10);
    }

    .konan-skeleton-line {
      height: 9px;
      border-radius: 99px;
      margin-bottom: 9px;
    }

    .konan-skeleton-line.short { width: 38%; height: 7px; }
    .konan-skeleton-line.medium { width: 72%; }
    .konan-skeleton-line.long { width: 94%; }
    .konan-skeleton-line.price { width: 48%; height: 13px; margin-top: 12px; }

    @media (prefers-reduced-motion: reduce) {
      .konan-skeleton-shimmer, .konan-skeleton-product-art {
        animation: none !important;
      }
    }

    .konan-products-horizontal-row {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      scroll-behavior: smooth;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-x: contain;
      min-width: 0;
      max-width: 100%;
      touch-action: pan-x pan-y;
    }

    .konan-products-horizontal-row > a {
      min-width: 0;
    }

    @media (max-width: 600px) {
      .konan-products-horizontal-row {
        gap: 10px !important;
        padding-left: 1px;
        padding-right: 1px;
        scroll-snap-type: x mandatory;
      }

      .konan-products-horizontal-row > a {
        scroll-snap-stop: always;
      }

      .konan-seasonal-product-card {
        border-radius: 13px !important;
      }
    }

    @supports (-webkit-touch-callout: none) {
      .konan-products-horizontal-row {
        -webkit-overflow-scrolling: touch;
      }
    }

    .konan-products-horizontal-row::-webkit-scrollbar,
    .konan-products-horizontal-row::-webkit-scrollbar-track,
    .konan-products-horizontal-row::-webkit-scrollbar-thumb {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
      background: transparent !important;
    }

    .konan-products-horizontal-row > a {
      -webkit-tap-highlight-color: transparent;
    }

    @keyframes konanPremiumSpin {
      to { transform: rotate(360deg); }
    }

    @keyframes konanSpinnerPulse {
      0%, 100% { opacity: .65; transform: scale(.96); }
      50% { opacity: 1; transform: scale(1); }
    }

    .konan-loading-spinner {
      width: 30px;
      height: 30px;
      border: 3px solid var(--season-glow, rgba(75,46,131,.13));
      border-top-color: var(--season-primary, #5B3CC4);
      border-right-color: var(--season-primary, #5B3CC4);
      border-radius: 50%;
      animation: konanPremiumSpin .78s linear infinite;
      flex: 0 0 auto;
    }

    .konan-loading-pulse {
      animation: konanSpinnerPulse 1.35s ease-in-out infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .konan-products-horizontal-row {
        scroll-behavior: auto;
      }

      .konan-loading-spinner,
      .konan-loading-pulse {
        animation: none !important;
      }
    }
  `}</style>

  <SeoOrganization />
  <SeoWebsite />

  <SeoBreadcrumb
    items={[
      {
        name: "Accueil",
        url: "https://konanshopping.com",
      },
    ]}
  />

  <div
      className="konan-home-page"
      style={{
        minHeight: "100vh",
        minHeight: "100dvh",
        background: "var(--season-page, #f5f5f7)",
        fontFamily: "Arial",
        width: "100%",
        maxWidth: "100%",
        marginLeft: 0,
        marginRight: 0,
        minWidth: 0,
        overflowX: "clip",
        boxSizing: "border-box",
        paddingBottom: viewportWidth < 768 ? "calc(110px + env(safe-area-inset-bottom, 0px))" : "32px",
      }}
    >

<input
  type="file"

  accept="image/*"

  id="imageUpload"

  style={{
    display: "none",
  }}

  onChange={(e) => {

    const file =
      e.target.files[0];

    setImage(file);

  }}
/>

    
{/* =========================================================
    HEADER FIXE — KONAN SHOPPING
========================================================= */}

<div
  className="konan-seasonal-header"
  style={{
    position: "fixed",
    top: "env(safe-area-inset-top, 0px)",
    left: 0,
    right: 0,

    width: "100%",

    background: "rgba(255,255,255,0.97)",

    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",

    borderBottom: "1px solid var(--season-border, rgba(229,231,235,0.85))",

    zIndex: 9999,

    boxSizing: "border-box",

    // =========================
    // HEADER NORMAL / COMPACT
    // =========================

    padding: compactHeader
      ? (
          viewportWidth < 768
            ? "6px 10px"
            : "7px 22px"
        )
      : (
          viewportWidth < 768
            ? "8px 10px 9px"
            : "10px 22px 12px"
        ),

    maxHeight: compactHeader
      ? (
          viewportWidth < 768
            ? "58px"
            : "68px"
        )
      : (
          viewportWidth < 768
            ? "150px"
            : "110px"
        ),

    // IMPORTANT :
    // On laisse dépasser les suggestions de recherche afin
    // qu'elles ne soient pas coupées par le header fixe.
    overflow: "visible",

    transition:
      "max-height .42s cubic-bezier(.22,1,.36,1), " +
      "padding .32s ease, " +
      "box-shadow .32s ease",

    boxShadow: compactHeader
      ? "0 10px 28px rgba(15,23,42,0.11)"
      : "0 6px 24px rgba(15,23,42,0.07)",
  }}
>

  {/* =====================================================
      TOP BAR
  ===================================================== */}

  <div
    style={{
      display: "flex",

      alignItems: "center",

      justifyContent:
        viewportWidth < 768
          ? "space-between"
          : "space-between",

      gap:
        viewportWidth < 768
          ? "8px"
          : "14px",

      width: "100%",

      maxWidth: "1600px",

      margin: "0 auto",
    }}
  >

    {/* ===================================================
        LOGO
    =================================================== */}

    <Link
      to="/"
      className="konan-seasonal-logo"
      style={{
        textDecoration: "none",

        display: "flex",

        alignItems: "center",

        gap: compactHeader
          ? "0"
          : (
              viewportWidth < 768
                ? "6px"
                : "9px"
            ),

        flexShrink: 0,
      }}
    >

      <span className="konan-seasonal-logo-mark">
      <img
        src="/logo.jpg"
        alt="Konan Shopping"
        translate="no"

        style={{
          width:
            compactHeader
              ? (
                  viewportWidth < 768
                    ? "34px"
                    : "40px"
                )
              : (
                  viewportWidth < 768
                    ? "34px"
                    : "42px"
                ),

          height:
            compactHeader
              ? (
                  viewportWidth < 768
                    ? "34px"
                    : "40px"
                )
              : (
                  viewportWidth < 768
                    ? "34px"
                    : "42px"
                ),

          objectFit: "cover",

          borderRadius:
            viewportWidth < 768
              ? "9px"
              : "11px",

          display: "block",

          boxShadow:
            "0 3px 10px rgba(75,46,131,0.12)",
        }}
      />
      </span>

      <div
        style={{
          lineHeight: "1",

          display: "block",
          transition: "opacity .25s ease",
        }}
      >

        <div
          translate="no"
          style={{
            margin: 0,

            fontSize:
              viewportWidth < 768
                ? "10px"
                : "13px",

            color: "var(--season-text, #1F1B4B)",

            fontWeight: "900",

            lineHeight: "1.05",

            letterSpacing: "-0.3px",
          }}
        >
          KONAN
        </div>

        <div
          translate="no"
          style={{
            margin: 0,

            fontSize:
              viewportWidth < 768
                ? "10px"
                : "13px",

            color: "var(--season-secondary, #5B3CC4)",

            fontWeight: "900",

            lineHeight: "1.05",

            letterSpacing: "-0.3px",
          }}
        >
          SHOPPING
        </div>

      </div>

    </Link>


    {/* ===================================================
        DESKTOP SEARCH
        Sur mobile elle descend sur la deuxième ligne
    =================================================== */}

    {viewportWidth >= 768 && !compactHeader && (

      <div
        style={{
          flex: 1,

          display: "flex",

          justifyContent: "center",

          minWidth: 0,

          margin:
            "0 15px",

          position: "relative",

          maxWidth: "620px",
        }}
      >

        <div
          style={{
            width: "100%",

            background: "#F8FAFC",

            position: "relative",

            borderRadius: "999px",

            display: "flex",

            alignItems: "center",

            overflow: "hidden",

            border:
              "1px solid #E5E7EB",

            boxShadow:
              "0 2px 8px rgba(15,23,42,0.04)",
          }}
        >

          <FaSearch
            style={{
              marginLeft: "16px",

              color: "#94A3B8",

              fontSize: "14px",

              flexShrink: 0,
            }}
          />

          <input
            type="text"

            placeholder={
              longPlaceholders[longPlaceholderIndex]
            }
            className="konan-search-long"

            value={search}

            onChange={(e) => {

              const value =
                e.target.value;

              setSearch(value);

              if (value.trim()) {

                const filtered =
                  products.filter(
                    (product) =>
                      product.name
                        .toLowerCase()
                        .includes(
                          value.toLowerCase()
                        )
                  );

                setSuggestions(
                  filtered.slice(0, 5)
                );

              } else {

                setSuggestions([]);

              }

            }}

            onKeyDown={(e) => {

  if (
    e.key === "Enter" &&
    search.trim() &&
    !image
  ) {

    setSuggestions([]);

    searchProducts();

  }

}}

            style={{
              flex: 1,

              minWidth: 0,

              border: "none",

              outline: "none",

              padding:
                "12px 12px",

              fontSize: "14px",

              background:
                "transparent",

              color: "var(--season-text, #111827)",

              WebkitTextFillColor:
                "var(--season-text, #111827)",

              caretColor:
                "var(--season-primary, #4B2E83)",
            }}
          />

<button
  type="button"
  disabled={loading}
  onClick={(e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!search.trim()) {
      return;
    }

    setSuggestions([]);

    searchProducts();
  }}
  style={{
    width: search.trim() ? "104px" : "42px",
    height: "42px",
    border: "none",
    background: searchDone ? "#16A34A" : "var(--season-primary, #4B2E83)",
    color: "#FFFFFF",
    fontSize: "12px",
    fontWeight: 800,
    transition: "width .22s ease, background .22s ease",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    cursor: "pointer",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  }}
>
  {loading ? (
    <span className="konan-search-dots" aria-label="Recherche en cours"><span /><span /><span /></span>
  ) : searchDone ? (
    <span>Fait</span>
  ) : search.trim() ? (
    <span>Rechercher</span>
  ) : (
    <FaSearch size={14} />
  )}
</button>

        </div>


        {/* SUGGESTIONS */}

        {suggestions.length > 0 && (

          <div
            style={{
              position: "absolute",

              top: "56px",

              left: 0,

              right: 0,

              background: "var(--season-surface, #FFFFFF)",

              borderRadius: "18px",

              border:
                "1px solid #E5E7EB",

              boxShadow:
                "0 18px 45px rgba(15,23,42,0.14)",

              zIndex: 10000,

              overflow: "hidden",
            }}
          >

            {suggestions.map(
              (product) => (

                <div
                  key={product._id}

                  onClick={() => {

                    setSearch(
                      product.name
                    );

                    setSuggestions([]);

                    navigate(
                      `/product/${product._id}`
                    );

                  }}

                  style={{
                    display: "flex",

                    alignItems:
                      "center",

                    gap: "12px",

                    padding:
                      "11px 13px",

                    cursor:
                      "pointer",

                    borderBottom:
                      "1px solid #F1F5F9",
                  }}
                >

                  <img
                    src={product.image}
                    alt=""

                    style={{
                      width: "42px",

                      height: "42px",

                      borderRadius: "10px",

                      objectFit: "cover",

                      flexShrink: 0,
                    }}
                  />

                  <div
                    style={{
                      minWidth: 0,
                    }}
                  >

                    <div
                      style={{
                        fontSize: "13px",

                        fontWeight: "700",

                        color: "var(--season-text, #111827)",

                        overflow:
                          "hidden",

                        textOverflow:
                          "ellipsis",

                        whiteSpace:
                          "nowrap",
                      }}
                    >
                      {product.name}
                    </div>

                    <div
                      style={{
                        fontSize: "11px",

                        color: "#6B7280",

                        marginTop: "3px",
                      }}
                    >
                      {Number(
                        product.price
                      ).toLocaleString()} FCFA
                    </div>

                  </div>

                </div>

              )
            )}

          </div>

        )}

      </div>

    )}


    {/* ===================================================
        ICONES
    =================================================== */}

    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: compactHeader
          ? (
              viewportWidth < 768
                ? "6px"
                : "9px"
            )
          : (
              viewportWidth < 768
                ? "5px"
                : "8px"
            ),

        flexShrink: 0,
      }}
    >

      {/* FAVORIS */}

      <Link
        to="/favorites"

        style={{
          textDecoration: "none",

          color: "var(--season-text, #111827)",
        }}
      >

        <div
          style={{
            width:
              viewportWidth < 768
                ? "36px"
                : "42px",

            height:
              viewportWidth < 768
                ? "36px"
                : "42px",

            borderRadius:
              viewportWidth < 768
                ? "11px"
                : "13px",

            background: "var(--season-surface, #FFFFFF)",

            display: "flex",

            justifyContent:
              "center",

            alignItems:
              "center",

            position: "relative",

            border:
              "1px solid #F1F5F9",

            boxShadow:
              "0 3px 10px rgba(15,23,42,0.05)",
          }}
        >

          <FaHeart
            style={{
              fontSize:
                viewportWidth < 768
                  ? "16px"
                  : "18px",
            }}
          />

          {favoritesCount > 0 && (

            <span
              style={{
                position: "absolute",

                top: "-5px",

                right: "-4px",

                minWidth: "16px",

                height: "16px",

                padding: "0 3px",

                borderRadius: "999px",

                background:
                  "var(--season-secondary, #5B3CC4)",

                color: "#FFFFFF",

                display: "flex",

                justifyContent:
                  "center",

                alignItems:
                  "center",

                fontSize: "9px",

                fontWeight: "800",

                border:
                  "2px solid white",
              }}
            >
              {favoritesCount}
            </span>

          )}

        </div>

      </Link>


      {/* PANIER */}

      <Link
        to="/checkout"

        state={{
          cart
        }}

        style={{
          textDecoration:
            "none",

          color:
            "#111827",
        }}
      >

        <div
          style={{
            width:
              viewportWidth < 768
                ? "36px"
                : "42px",

            height:
              viewportWidth < 768
                ? "36px"
                : "42px",

            borderRadius:
              viewportWidth < 768
                ? "11px"
                : "13px",

            background:
              "#FFFFFF",

            display: "flex",

            justifyContent:
              "center",

            alignItems:
              "center",

            position:
              "relative",

            border:
              "1px solid #F1F5F9",

            boxShadow:
              "0 3px 10px rgba(15,23,42,0.05)",
          }}
        >

          <FaShoppingCart
            style={{
              fontSize:
                viewportWidth < 768
                  ? "16px"
                  : "18px",
            }}
          />

          <span
            style={{
              position:
                "absolute",

              top: "-5px",

              right: "-4px",

              minWidth: "16px",

              height: "16px",

              padding:
                "0 3px",

              borderRadius:
                "999px",

              background:
                "var(--season-secondary, #5B3CC4)",

              color:
                "#FFFFFF",

              display: "flex",

              justifyContent:
                "center",

              alignItems:
                "center",

              fontSize: "9px",

              fontWeight: "800",

              border:
                "2px solid white",
            }}
          >
            {cart.reduce(
              (total, item) =>
                total +
                (item.quantity || 1),
              0
            )}
          </span>

        </div>

      </Link>


      {/* COMPTE */}

      <Link
        to="/account"

        style={{
          textDecoration:
            "none",

          color:
            "#111827",
        }}
      >

        <div
          style={{
            width:
              viewportWidth < 768
                ? "36px"
                : "42px",

            height:
              viewportWidth < 768
                ? "36px"
                : "42px",

            borderRadius:
              viewportWidth < 768
                ? "11px"
                : "13px",

            background:
              "#FFFFFF",

            display: "flex",

            justifyContent:
              "center",

            alignItems:
              "center",

            border:
              "1px solid #F1F5F9",

            boxShadow:
              "0 3px 10px rgba(15,23,42,0.05)",
          }}
        >

          <FaUserCircle
            style={{
              fontSize:
                viewportWidth < 768
                  ? "18px"
                  : "20px",
            }}
          />

        </div>

      </Link>

    </div>

  </div>


  {/* =====================================================
      RECHERCHE MOBILE
  ===================================================== */}

  {viewportWidth < 768 && !compactHeader && (

    <div
      style={{
        position:
          "relative",

        width: "100%",

        marginTop: "8px",
      }}
    >

      <div
        style={{
          width: "100%",

          height: "43px",

          background:
            "#F8FAFC",

          border:
            "1px solid #E5E7EB",

          borderRadius:
            "999px",

          display: "flex",

          alignItems:
            "center",

          overflow: "hidden",

          boxShadow:
            "0 2px 8px rgba(15,23,42,0.04)",
        }}
      >

        <FaSearch
          style={{
            marginLeft: "14px",

            color: "#94A3B8",

            fontSize: "14px",

            flexShrink: 0,
          }}
        />

        <input
          type="text"

          placeholder={
            shortPlaceholders[shortPlaceholderIndex]
          }
          className="konan-search-short"

          value={search}

          onChange={(e) => {

            const value =
              e.target.value;

            setSearch(value);

            if (
              value.trim()
            ) {

              const filtered =
                products.filter(
                  (product) =>
                    product.name
                      .toLowerCase()
                      .includes(
                        value.toLowerCase()
                      )
                );

              setSuggestions(
                filtered.slice(0, 5)
              );

            } else {

              setSuggestions([]);

            }

          }}

          onKeyDown={(e) => {

  if (
    e.key === "Enter" &&
    search.trim() &&
    !image
  ) {

    setSuggestions([]);

    searchProducts();

  }

}}

          style={{
            flex: 1,

            minWidth: 0,

            border: "none",

            outline: "none",

            padding:
              "8px 10px",

            fontSize: "16px",

            background:
              "transparent",

            color: "var(--season-text, #111827)",

            WebkitTextFillColor:
              "#111827",

            caretColor:
              "var(--season-primary, #4B2E83)",
          }}
        />

        <button
  type="button"
  disabled={loading}

  onClick={(e) => {

    e.preventDefault();
    e.stopPropagation();

    if (!search.trim()) {
      return;
    }

    setSuggestions([]);

    searchProducts();

  }}

  style={{
    width: search.trim() ? "104px" : "42px",

    height: "42px",

    border: "none",

    background: searchDone ? "#16A34A" : "var(--season-primary, #4B2E83)",

    color: "#FFFFFF",

    fontSize: "12px",

    fontWeight: 800,

    transition: "width .22s ease, background .22s ease",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    flexShrink: 0,

    cursor: "pointer",

    touchAction: "manipulation",

    WebkitTapHighlightColor: "transparent",

    borderRadius: "0 999px 999px 0",
  }}
>
  {loading ? (
    <span className="konan-search-dots" aria-label="Recherche en cours"><span /><span /><span /></span>
  ) : searchDone ? (
    <span>Fait</span>
  ) : search.trim() ? (
    <span>Rechercher</span>
  ) : (
    <FaSearch size={14} />
  )}
</button>

      </div>


      {/* SUGGESTIONS MOBILE */}

      {suggestions.length > 0 && (

        <div
          style={{
            position:
              "absolute",

            top: "48px",

            left: 0,

            right: 0,

            background:
              "#FFFFFF",

            borderRadius:
              "16px",

            border:
              "1px solid #E5E7EB",

            boxShadow:
              "0 18px 40px rgba(15,23,42,0.16)",

            zIndex:
              10000,

            overflow:
              "hidden",

            maxHeight:
              "300px",

            overflowY:
              "auto",
          }}
        >

          {suggestions.map(
            (product) => (

              <div
                key={product._id}

                onClick={() => {

                  setSearch(
                    product.name
                  );

                  setSuggestions([]);

                  navigate(
                    `/product/${product._id}`
                  );

                }}

                style={{
                  display: "flex",

                  alignItems:
                    "center",

                  gap: "10px",

                  padding:
                    "11px",

                  cursor:
                    "pointer",

                  borderBottom:
                    "1px solid #F1F5F9",
                }}
              >

                <img
                  src={product.image}

                  alt=""

                  style={{
                    width: "42px",

                    height: "42px",

                    borderRadius:
                      "10px",

                    objectFit:
                      "cover",

                    flexShrink: 0,
                  }}
                />

                <div
                  style={{
                    minWidth: 0,
                  }}
                >

                  <div
                    style={{
                      fontSize:
                        "13px",

                      fontWeight:
                        "700",

                      color:
                        "#111827",

                      overflow:
                        "hidden",

                      textOverflow:
                        "ellipsis",

                      whiteSpace:
                        "nowrap",
                    }}
                  >
                    {product.name}
                  </div>

                  <div
                    style={{
                      fontSize:
                        "11px",

                      color:
                        "#64748B",

                      marginTop:
                        "3px",
                    }}
                  >
                    {Number(
                      product.price
                    ).toLocaleString()} FCFA
                  </div>

                </div>

              </div>

            )
          )}

        </div>

      )}

    </div>

  )}


  {/* =====================================================
      TABS / NAVIGATION
  ===================================================== */}

  <div
    style={{
      display: "flex",

      gap:
        viewportWidth < 768
          ? "8px"
          : "10px",

      marginTop:
        viewportWidth < 768
          ? "8px"
          : "12px",

      overflowX: "auto",

      overflowY: "hidden",

      paddingBottom: "2px",

      scrollbarWidth:
        "none",

      msOverflowStyle:
        "none",

      WebkitOverflowScrolling:
        "touch",

      width: "100%",

      opacity: compactHeader ? 0 : 1,

      transform:
        compactHeader
          ? "translateY(-8px)"
          : "translateY(0)",

      pointerEvents:
        compactHeader
          ? "none"
          : "auto",

      transition:
        "opacity .25s ease, transform .35s cubic-bezier(.22,1,.36,1)",
    }}
  >

    {[
      {
        name: "AI Mode",
        link: "/ai-mode",
      },

      {
        name: "Produits",
        link: "/boutique",
      },

      {
        name: "Boutique",
        link: "/boutique",
      },

      ...(admin
        ? [

            {
              name: "Admin",
              link:
                "/admin-login",
            },

            {
              name: "Livreur",
              link:
                "/driver-login",
            },

            {
              name: "Livreurs",
              link:
                "/drivers",
            },

          ]
        : []),

    ].map(
      (item, index) => (

        <Link
          key={index}

          to={item.link}

          style={{
            textDecoration:
              "none",

            flexShrink: 0,
          }}
        >

          <button
            type="button"

            style={{
              border: "none",

              background:
                index === 1
                  ? "var(--season-primary, #4B2E83)"
                  : "#F3F4F6",

              color:
                index === 1
                  ? "#FFFFFF"
                  : "#111827",

              padding:
                viewportWidth < 768
                  ? "8px 14px"
                  : "9px 16px",

              borderRadius:
                "999px",

              fontWeight:
                "800",

              fontSize:
                viewportWidth < 768
                  ? "11px"
                  : "12px",

              cursor:
                "pointer",

              whiteSpace:
                "nowrap",

              boxShadow:
                index === 1
                  ? "0 5px 14px rgba(75,46,131,0.20)"
                  : "none",
            }}
          >
            {item.name}
          </button>

        </Link>

      )
    )}

  </div>

</div>


{/* =========================================================
    ESPACE SOUS LE HEADER FIXE
========================================================= */}

<div
  style={{
    height: compactHeader
      ? (
          viewportWidth < 768
            ? "calc(68px + env(safe-area-inset-top, 0px))"
            : "calc(82px + env(safe-area-inset-top, 0px))"
        )
      : (
          viewportWidth < 768
            ? "calc(148px + env(safe-area-inset-top, 0px))"
            : "calc(105px + env(safe-area-inset-top, 0px))"
        ),

    transition:
      "height .42s cubic-bezier(.22,1,.36,1)",
  }}
/>


{/* =========================================================
    BIG SEARCH
========================================================= */}

<div
  style={{
    background: "var(--season-surface, #FFFFFF)",
    borderRadius: "18px",
    padding: "8px",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: image ? "5px" : "8px",
    marginTop: "14px",
    marginBottom: "18px",
    border: "1px solid #F1F5F9",
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
    overflow: "hidden",
  }}
>

  {/* CAMERA */}

  <button
    onClick={() =>
      document
        .getElementById("imageUpload")
        .click()
    }
    style={{
      width: "38px",
      height: "38px",
      border: "none",
      borderRadius: "10px",
      background: "#F5F3FF",
      color: "var(--season-primary, #4B2E83)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      cursor: "pointer",
      flexShrink: 0,
    }}
  >
    <FaCamera size={15} />
  </button>

  {/* INPUT */}

  <div
    style={{
      flex: 1,
      minWidth: 0,
      maxWidth: "100%",
      display: "flex",
      alignItems: "center",
      gap: "6px",
      background: "#F9FAFB",
      borderRadius: "12px",
      padding: image ? "0 6px" : "0 10px",
      height: "38px",
      overflow: "hidden",
    }}
  >

    <FaSearch
      style={{
        color: "#9CA3AF",
        fontSize: "12px",
        flexShrink: 0,
      }}
    />

    <input
      type="text"
      placeholder={shortPlaceholders[shortPlaceholderIndex]}
      className="konan-search-short"
      value={search}
      onChange={(e) =>
        setSearch(e.target.value)
      }
      style={{
        flex: 1,
        minWidth: 0,
        border: "none",
        outline: "none",
        background: "transparent",
        fontSize: "16px",
        color: "var(--season-text, #111827)",
        WebkitTextFillColor: "var(--season-text, #111827)",
        caretColor: "var(--season-primary, #4B2E83)",
      }}
    />

  </div>

  {/* MICRO */}

  <button
    onClick={startVoice}
    style={{
      width: "38px",
      height: "38px",
      border: "none",
      borderRadius: "10px",
      background: "#F5F3FF",
      color: "var(--season-primary, #4B2E83)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      cursor: "pointer",
      flexShrink: 0,
    }}
  >
    <FaMicrophone size={15} />
  </button>

  {/* IMAGE */}

  {image && (

    <div
      style={{
        position: "relative",
        width: "45px",
        height: "45px",
        flexShrink: 0,
      }}
    >

      <img
        src={URL.createObjectURL(image)}
         alt=""
        style={{
          width: "45px",
          height: "45px",
          borderRadius: "10px",
          objectFit: "cover",
          boxShadow:
            "0 3px 10px rgba(0,0,0,.08)",
        }}
      />

      <button
        onClick={() =>
          setImage(null)
        }
        style={{
          position: "absolute",
          top: "-4px",
          right: "-4px",
          width: "16px",
          height: "16px",
          borderRadius: "50%",
          border: "none",
          background: "#EF4444",
          color: "#FFFFFF",
          cursor: "pointer",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontSize: "8px",
          fontWeight: "700",
        }}
      >
        ✕
      </button>

    </div>

  )}

  {/* RECHERCHE */}

  <button
    onClick={searchProducts}
    disabled={loading}
    style={{
      border: "none",
      background: searchDone
        ? "#16A34A"
        : "linear-gradient(135deg,#4B2E83,#6D28D9)",
      color: "#FFFFFF",
      height: "38px",
      minWidth: image ? "38px" : "95px",
      padding: image ? "0 10px" : "0 12px",
      borderRadius: "12px",
      fontWeight: "700",
      fontSize: "11px",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      boxShadow:
        "0 4px 12px rgba(75,46,131,.18)",
      flexShrink: 0,
      whiteSpace: "nowrap",
    }}
  >

    {loading ? (
      <>
        <span className="konan-search-dots" aria-label="Recherche en cours"><span /><span /><span /></span>
        {!image && "Recherche"}
      </>
    ) : searchDone ? (
      <span>Fait</span>
    ) : (
      <>
        <FaSearch size={11} />
        {!image && "Rechercher"}
      </>
    )}

  </button>

</div>

   {/* QUICK ACTIONS */}

<div
  className="konan-seasonal-quick-grid"
  style={{
    display: "grid",

    gridTemplateColumns:
      viewportWidth < 768
        ? "repeat(2,1fr)"
        : "repeat(4,1fr)",

    gap: "12px",

    marginBottom: "22px",
  }}
>


  {/* CATEGORIES */}

  <Link
    to="/boutique"

    style={{
      textDecoration: "none",
    }}
  >

    <div
      className="konan-seasonal-quick-card konan-seasonal-quick-card--categories"
      style={quickCard}
    >

      <div
        style={{
          fontSize: "26px",
          marginBottom: "10px",
        }}
      >
        <FaBoxOpen />
      </div>

      <h3 style={quickTitle}>
        Explorer catégories
      </h3>

    </div>

  </Link>

  {/* DEVIS */}

  <a
    href="https://wa.me/237694641329"

    target="_blank"

    style={{
      textDecoration: "none",
    }}
  >

    <div
      className="konan-seasonal-quick-card konan-seasonal-quick-card--whatsapp"
      style={quickCard}
    >

      <div
        style={{
          fontSize: "26px",
          marginBottom: "10px",
        }}
      >
        <FaWhatsapp />
      </div>

      <h3 style={quickTitle}>
        Whatsapp
      </h3>

    </div>

  </a>

  {/* PRODUITS */}

  <Link
    to="/boutique"

    style={{
      textDecoration: "none",
    }}
  >

    <div
      className="konan-seasonal-quick-card konan-seasonal-quick-card--popular"
      style={quickCard}
    >

      <div
        style={{
          fontSize: "26px",
          marginBottom: "10px",
        }}
      >
       <FaFire />
      </div>

      <h3 style={quickTitle}>
        Produits populaires
      </h3>

    </div>

  </Link>

  {/* OFFRES */}

  <Link
    to="/boutique"

    style={{
      textDecoration: "none",
    }}
  >

    <div
      className="konan-seasonal-quick-card konan-seasonal-quick-card--offers"
      style={quickCard}
    >

      <div
        style={{
          fontSize: "26px",
          marginBottom: "10px",
        }}
      >
<FaCrown />
      </div>

      <h3 style={quickTitle}>
        Offres exclusives
      </h3>

    </div>

  </Link>

</div>

       {/* CATEGORIES */}

<div
  style={{
    marginBottom: "35px",
  }}
>

  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "16px",
    }}
  >

    <h2
      style={{
        margin: 0,
        fontSize: "22px",
        fontWeight: "800",
        color: "#1f2937",
      }}
    >
      Catégories
    </h2>

    <Link
    translate="no"
      to="/boutique"
      style={{
        textDecoration: "none",
      }}
    >

      <button
       style={{
          border: "none",

          background: "var(--season-primary, #4B2E83)",

          color: "white",

          padding: "8px 14px",

          borderRadius: "12px",

          fontWeight: "700",

          fontSize: "12px",

          cursor: "pointer",

          boxShadow:
            "0 4px 12px rgba(75,46,131,0.15)",

          transition: "0.3s",
        }}
      >
        Voir tout
      </button>

    </Link>

  </div>

  <div
    style={{
      display: "flex",
      gap: "8px",
      overflowX: "auto",
      paddingBottom: "2px",
      scrollbarWidth: "none",
      msOverflowStyle: "none",
    }}
  >

    {[
      "Tous",

      ...new Set(
        products.map(
          (product) =>
            product.category
        )
      ),

    ].map((category, index) => (

      <button
        key={index}

        onClick={() =>
          setSelectedCategory(
            category
          )
        }

        style={{
          border: "none",

          background:
            selectedCategory === category
              ? "var(--season-primary, #4B2E83)"
              : "#FFFFFF",

          color:
            selectedCategory === category
              ? "#FFFFFF"
              : "#374151",

          padding: "10px 18px",

          borderRadius: "14px",

          fontWeight: "700",

          cursor: "pointer",

          fontSize: "12px",

          whiteSpace: "nowrap",

          boxShadow:
            selectedCategory === category
              ? "0 6px 15px rgba(75,46,131,0.18)"
              : "0 3px 10px rgba(0,0,0,0.04)",

          transition: "all 0.25s ease",
        }}
      >
        {category}
      </button>

    ))}

  </div>

</div>

{/* PRODUITS */}

<div
  style={{
    marginBottom: viewportWidth < 600 ? "22px" : "28px",
  }}
>

  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: viewportWidth < 600 ? "12px" : "16px",
    }}
  >

    <h2
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",

        margin: 0,

        fontSize: viewportWidth < 600 ? "18px" : "22px",

        fontWeight: "800",

        color: "#1f2937",
      }}
    >
      Meilleures offres

      <FaFireAlt
        style={{
          color: "#ff6b00",

          fontSize: "22px",

          filter:
            "drop-shadow(0 3px 8px rgba(255,107,0,0.25))",
        }}
      />
    </h2>

    <Link
    translate="no"
      to="/boutique"
      style={{
        textDecoration: "none",
      }}
    >

      <button
        style={{
          border: "none",

          background: "var(--season-primary, #4B2E83)",

          color: "white",

          padding: "8px 14px",

          borderRadius: "12px",

          fontWeight: "700",

          fontSize: "12px",

          cursor: "pointer",

          boxShadow:
            "0 4px 12px rgba(75,46,131,0.15)",

          transition: "0.3s",
        }}
      >
        Voir tout
      </button>

    </Link>

  </div>

  {/* GRID */}

<div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: viewportWidth < 600 ? "10px" : "12px",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  }}
>

{aiProducts.length > 0 && (

<div
style={{
marginBottom:"20px",
gridColumn:"1/-1",
}}
>

<h2
style={{
display:"flex",
alignItems:"center",
gap:"8px",

fontSize:"20px",

fontWeight:"800",

color:"var(--season-text, #111827)",

marginBottom:"10px",
}}
>

<FaRobot
style={{
color:"var(--season-primary, #4B2E83)",
}}
/>

Résultats IA

</h2>

</div>

)}

{aiProducts.length === 0
&& image && (

<div
style={{

background:"var(--season-surface, #FFFFFF)",

padding:"25px",

borderRadius:"20px",

textAlign:"center",

marginBottom:"20px",

gridColumn:"1/-1",

boxShadow:
"0 4px 15px rgba(0,0,0,0.05)",

border:
"1px solid #F3F4F6",

}}

>

<div
style={{

width:"80px",

height:"80px",

margin:"0 auto 18px auto",

borderRadius:"50%",

background:
"linear-gradient(135deg,#EEF2FF,#E0E7FF)",

display:"flex",

justifyContent:"center",

alignItems:"center",

boxShadow:
"0 4px 12px rgba(79,70,229,0.12)",

}}

>

<FaRobot
style={{
fontSize:"36px",
color:"#4F46E5",
}}
/>

</div>

<h2
style={{

color:"var(--season-text, #111827)",

fontSize:"22px",

fontWeight:"800",

marginBottom:"8px",

}}
>

Aucun produit similaire trouvé

</h2>

<p
style={{

color:"#6B7280",

lineHeight:"24px",

fontSize:"14px",

maxWidth:"400px",

margin:"0 auto",

}}
>

Essayez une autre image ou utilisez une photo plus claire pour améliorer la recherche IA.

</p>

</div>

)}

{searchClicked &&
(aiProducts.length > 0
  ? aiProducts
  : randomizedProducts)
.filter((product) => {

  const normalize = (text = "") =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, " ");

  const stopWords = [
    "je","j","veux","voudrais","cherche",
    "recherche","montre","moi","une","un",
    "des","de","du","la","le","les","pour",
    "avec","et","ou","svp","stp","sil","plait"
  ];

  const keywords = normalize(searchQuery)
    .split(/\s+/)
    .filter(
      word =>
        word &&
        !stopWords.includes(word)
    );

  const text = normalize(`
    ${product.name}
    ${product.category}
    ${product.description || ""}
    ${product.brand || ""}
  `);

  const matchSearch =
    keywords.length === 0
      ? true
      : keywords.some(word => text.includes(word));

  const matchCategory =
    selectedCategory === "Tous"
      ? true
      : product.category === selectedCategory;

  return matchSearch && matchCategory;

}).length === 0 && (

<div
  style={{
    gridColumn: "1 / -1",
    background: "var(--season-surface, #FFFFFF)",
    border: "1px solid #ECEFF3",
    borderRadius: "18px",
    padding: "18px 16px",
    marginBottom: "18px",
    textAlign: "center",
    boxShadow: "0 4px 14px rgba(0,0,0,.05)",
  }}
>

  <div
    style={{
      width: "54px",
      height: "54px",
      margin: "0 auto 12px",
      borderRadius: "50%",
      background: "#F3F4FF",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
    }}
  >

    <FaSearch
      style={{
        fontSize: "22px",
        color: "var(--season-primary, #4B2E83)",
      }}
    />

  </div>

  <h3
    style={{
      margin: 0,
      fontSize: "18px",
      fontWeight: "800",
      color: "var(--season-text, #111827)",
    }}
  >
    Aucun résultat trouvé
  </h3>

  <p
    style={{
      marginTop: "8px",
      color: "#6B7280",
      fontSize: "13px",
      lineHeight: "21px",
    }}
  >
    Aucun produit ne correspond à

    <br />

    <span
      style={{
        color: "var(--season-primary, #4B2E83)",
        fontWeight: "700",
      }}
    >
      "{searchQuery}"
    </span>

    <br /><br />

    Découvrez nos recommandations ci-dessous.
  </p>

</div>

)}

{loading && (
  <div className="konan-search-skeleton-grid" role="status" aria-live="polite" aria-label="Chargement des produits">
    {Array.from({ length: 4 }).map((_, index) => (
      <div className="konan-search-skeleton-card" key={`search-skeleton-${index}`}>
        <span className="konan-search-skeleton-shape konan-search-skeleton-image" />
        <span className="konan-search-skeleton-shape konan-search-skeleton-line" />
        <span className="konan-search-skeleton-shape konan-search-skeleton-line short" />
      </div>
    ))}
  </div>
)}

{productsForDisplay.slice(0, visibleProducts)

.reduce((rows, product, index) => {
  const rowIndex = Math.floor(index / productsPerHorizontalRow);

  if (!rows[rowIndex]) {
    rows[rowIndex] = [];
  }

  rows[rowIndex].push(product);
  return rows;
}, [])

.map((row, rowIndex) => (

<div
  key={`products-row-${rowIndex}`}
  className="konan-products-horizontal-row"
  style={{
    display: "flex",
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "stretch",
    gap: viewportWidth < 600 ? "10px" : "12px",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    overflowX: "auto",
    overflowY: "hidden",
    WebkitOverflowScrolling: "touch",
    overscrollBehaviorX: "contain",
    touchAction: "pan-x pan-y",
    scrollSnapType: "x proximity",
    scrollbarWidth: "none",
    // Espace réduit au-dessus de chaque rangée de produits.
    paddingTop: viewportWidth < 600 ? "8px" : "12px",
    paddingBottom: "6px",
  }}
>
{row.map((product) => (

<Link
  to={`/product/${product._id}`}
  key={product._id}
  onClick={() => playSound()}
  state={{
  scrollY: window.scrollY,

  productsOrder:
    randomizedProducts.map(
      (p) => p._id
    ),

  visibleProducts:
    visibleProducts,
}}
style={{
textDecoration: "none",
color: "var(--season-text, #111827)",
display: "block",

// Deux cartes visibles côte à côte sur mobile, y compris sur iPhone.
flex: viewportWidth < 600
  ? "0 0 calc((100% - 10px) / 2)"
  : viewportWidth < 1024
    ? "0 0 min(42vw, 320px)"
    : "0 0 clamp(230px, 22vw, 340px)",
minWidth: viewportWidth < 600 ? "0" : "230px",
maxWidth: viewportWidth < 600 ? "none" : "340px",
boxSizing: "border-box",
scrollSnapAlign: "start",
WebkitTapHighlightColor: "transparent",
}}
>

<div
className="konan-seasonal-product-card"

onMouseEnter={(e) => {

  e.currentTarget.style.transform =
    "translateY(-8px)";

  e.currentTarget.style.boxShadow =
    "0 18px 35px rgba(0,0,0,.10)";

  e.currentTarget.querySelector("img").style.transform =
    "scale(1.06)";

}}

onMouseLeave={(e) => {

  e.currentTarget.style.transform =
    "translateY(0)";

  e.currentTarget.style.boxShadow =
    "0 4px 12px rgba(0,0,0,.05)";

  e.currentTarget.querySelector("img").style.transform =
    "scale(1)";

}}

style={{

background:"var(--season-surface, #FFFFFF)",

borderRadius:"16px",

overflow:"visible",

border:"1px solid var(--season-border, #F3F4F6)",

boxShadow:"0 4px 12px rgba(0,0,0,0.05)",

cursor:"pointer",

transition:"all .35s ease",

position:"relative",

}}
>

{/* IMAGE */}

<div
style={{

width:"100%",

height:
viewportWidth < 380
? "132px"
: viewportWidth < 600
  ? "148px"
  : viewportWidth < 768
    ? "170px"
    : "230px",

background:"var(--season-surface-soft, #F9FAFB)",

borderRadius:"15px 15px 0 0",

overflow:"hidden",

display:"flex",

alignItems:"center",

justifyContent:"center",

}}
>

<img
src={product.image}
alt={product.name}

loading="lazy"
decoding="async"

style={{

width:"100%",

height:"100%",

objectFit:"cover",

display:"block",

transition:"transform .35s ease",

}}

 />

</div>

{/* FAVORIS */}

<button

  onClick={async (e) => {

    e.preventDefault();

    const user = currentClient;

    // ======================
    // FAVORIS LOCAL
    // ======================

    const clientId =

      user?._id ||

      getStableGuestId() ||

      (() => {

        const newGuestId =

          "guest_" +
          Date.now();

        localStorage.setItem(
          "guestId",
          newGuestId
        );

        return newGuestId;

      })();

    const favoritesKey =
      `favorites_${clientId}`;

    let favorites = readSafeArray(favoritesKey);

    const alreadyExists =
      favorites.find(
        (item) =>
          String(item._id) === String(product._id)
      );

    // Vibration courte et discrète, sans jouer de son.
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(24);
      }
    } catch {}

    // Mise à jour optimiste : le cœur réagit immédiatement au clic.
    setLikedProducts((previous) => {
      const current = Array.isArray(previous) ? previous.map(String) : [];
      const productId = String(product._id);
      return alreadyExists
        ? current.filter((id) => id !== productId)
        : current.includes(productId) ? current : [...current, productId];
    });

    if (!alreadyExists) {
      const animatedProductId = String(product._id);
      // Les particules sont rendues dans document.body pour pouvoir sortir
      // visuellement de la carte sans être coupées par le carrousel horizontal.
      const burstRect = e.currentTarget.getBoundingClientRect();
      setHeartBurstOrigins((previous) => ({
        ...previous,
        [animatedProductId]: {
          x: burstRect.left + burstRect.width / 2,
          y: burstRect.top + burstRect.height / 2,
        },
      }));
      setHeartBurstProducts((previous) =>
        previous.includes(animatedProductId)
          ? previous
          : [...previous, animatedProductId]
      );
      window.setTimeout(() => {
        setHeartBurstProducts((previous) =>
          previous.filter((id) => id !== animatedProductId)
        );
        setHeartBurstOrigins((previous) => {
          const next = { ...previous };
          delete next[animatedProductId];
          return next;
        });
      }, 1650);
    }

    // ======================
    // RETIRER FAVORI
    // ======================

    if (alreadyExists) {

  favorites =

    favorites.filter(
      (item) =>
        item._id !== product._id
    );

  // ======================
  // DELETE FAVORITE SERVER
  // ======================

  if (user?._id) {

    try {

      await axios.delete(

        `https://konanshopping.com/api/favorites/${user._id}/${product._id}`,

        { headers: authHeaders }

      );

    }

    catch(err){

      console.log(err);

    }

  }

}

    // ======================
    // AJOUTER FAVORI
    // ======================

    else {

      favorites.push(product);
      showReviewPromptOnce();

      // CLIENT CONNECTÉ

      if (user?._id) {

        try {

          await axios.post(
            "https://konanshopping.com/api/favorites",
            {
              productId: product._id,
            },
            { headers: authHeaders }
          );

        }

        catch(err){

          console.log(err);

        }

      }

    }

    // ======================
    // SAVE LOCALSTORAGE
    // ======================

    localStorage.setItem(

      favoritesKey,

      JSON.stringify(favorites)

    );

    // ======================
    // FAVORITES COUNT
    // ======================

    localStorage.setItem(

      "favoritesCount",

      favorites.length

    );

    // ======================
    // UPDATE UI
    // ======================

    window.dispatchEvent(
      new Event("favoritesUpdated")
    );

window.dispatchEvent(
  new StorageEvent("storage")
);

  }}

  style={{
    position: "absolute",
    top: viewportWidth < 600 ? "8px" : "10px",
    right: viewportWidth < 600 ? "8px" : "10px",
    width: viewportWidth < 600 ? "42px" : "44px",
    height: viewportWidth < 600 ? "42px" : "44px",
    minWidth: viewportWidth < 600 ? "42px" : "44px",
    minHeight: viewportWidth < 600 ? "42px" : "44px",
    maxWidth: viewportWidth < 600 ? "42px" : "44px",
    maxHeight: viewportWidth < 600 ? "42px" : "44px",
    aspectRatio: "1 / 1",
    flex: "0 0 auto",
    flexShrink: 0,
    boxSizing: "border-box",
    padding: 0,
    appearance: "none",
    WebkitAppearance: "none",
    borderRadius: "50%",
    border: "1px solid rgba(148,163,184,0.18)",
    background: "#ffffff",
    color: likedProducts.includes(String(product._id)) ? "#075de8" : "#64748b",
    fontSize: viewportWidth < 600 ? "21px" : "20px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "background 160ms ease, border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
    boxShadow: "0 4px 13px rgba(15,23,42,0.13)",
    zIndex: 10,
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    transform: likedProducts.includes(String(product._id)) ? "scale(1.04)" : "scale(1)",
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "scale(1.08)";
    e.currentTarget.style.boxShadow = "0 6px 16px rgba(15,23,42,0.16)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = likedProducts.includes(String(product._id))
      ? "scale(1.04)"
      : "scale(1)";
    e.currentTarget.style.boxShadow = "0 4px 13px rgba(15,23,42,0.13)";
  }}

>

  <FaHeart
    style={{
      fontSize: viewportWidth < 600 ? "21px" : "20px",
      color: likedProducts.includes(String(product._id)) ? "#075de8" : "#9ca3af",
      transition: "color 180ms ease, transform 220ms cubic-bezier(.2,.9,.3,1.4), filter 180ms ease",
      transform: likedProducts.includes(String(product._id)) ? "scale(1.18)" : "scale(1)",
      filter: likedProducts.includes(String(product._id))
        ? "drop-shadow(0 2px 5px rgba(7,93,232,0.42))"
        : "none",
      position: "relative",
      zIndex: 2,
    }}
  />

  {heartBurstProducts.includes(String(product._id)) &&
    heartBurstOrigins[String(product._id)] &&
    createPortal(
      <>
        <style>{`
          @keyframes konanBlueHeartReachUpperCard {
            0% {
              opacity: 0;
              transform: translate3d(-50%, 8px, 0) scale(.35) rotate(-18deg);
            }
            10% { opacity: 1; }
            72% { opacity: 1; }
            100% {
              opacity: 0;
              transform: translate3d(calc(-50% + var(--heart-drift)), -190px, 0)
                scale(1.25) rotate(var(--heart-rotation));
            }
          }
        `}</style>
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: `${heartBurstOrigins[String(product._id)].x}px`,
            top: `${heartBurstOrigins[String(product._id)].y}px`,
            width: 1,
            height: 1,
            overflow: "visible",
            pointerEvents: "none",
            zIndex: 2147483647,
            isolation: "isolate",
          }}
        >
          {[
            { offset: -24, delay: "0ms", drift: "-24px", rotation: "-28deg", size: 15 },
            { offset: -12, delay: "65ms", drift: "15px", rotation: "20deg", size: 18 },
            { offset: 2, delay: "25ms", drift: "-10px", rotation: "-15deg", size: 13 },
            { offset: 17, delay: "105ms", drift: "28px", rotation: "30deg", size: 16 },
            { offset: 30, delay: "145ms", drift: "5px", rotation: "-8deg", size: 12 },
            { offset: -2, delay: "185ms", drift: "-32px", rotation: "14deg", size: 11 },
          ].map((heart, index) => (
            <span
              key={`${product._id}-burst-${index}`}
              style={{
                position: "absolute",
                display: "block",
                left: `${heart.offset}px`,
                top: 0,
                width: `${heart.size + 4}px`,
                height: `${heart.size + 4}px`,
                color: "#0878f9",
                fontFamily: "Arial, sans-serif",
                fontSize: `${heart.size}px`,
                fontWeight: 900,
                lineHeight: 1,
                textAlign: "center",
                opacity: 0,
                visibility: "visible",
                pointerEvents: "none",
                textShadow: "0 2px 7px rgba(0,91,220,.45)",
                willChange: "transform, opacity",
                animation: `konanBlueHeartReachUpperCard 1550ms ${heart.delay} cubic-bezier(.18,.72,.3,1) both`,
                "--heart-drift": heart.drift,
                "--heart-rotation": heart.rotation,
              }}
            >
              ♥
            </span>
          ))}
        </div>
      </>,
      document.body
    )}

</button>


  {/* CONTENT */}

  <div
    style={{
      padding: viewportWidth < 600 ? "10px" : "14px",
      minWidth: 0,
      boxSizing: "border-box",
    }}
  >

    <p
      style={{
        color: "#6b7280",
        fontSize: "12px", // réduit
        marginBottom: "6px",
      }}
    >
      {product.category}
    </p>

    <h3
      style={{
        margin: 0,

        fontSize:
          viewportWidth < 600
            ? "13px"
            : viewportWidth < 768
              ? "15px"
              : "18px",

        color: "var(--season-text, #111827)",

        marginBottom: "8px",

        lineHeight: "1.3",
      }}
    >
      {product.name}
    </h3>

   <div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "5px",

    marginBottom: "8px",

    flexWrap: "wrap",
  }}
>

<div
  style={{
    display: "flex",

    alignItems: "center",

    gap: "2px",
  }}
>

{[...Array(5)].map(
(_, index) => {

const averageRating =

product.reviews?.length > 0

? (

product.reviews.reduce(

(total, review)=>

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
    fontSize: "10px",

    color:
      index <
      Math.round(
        averageRating
      )

        ? "#f59e0b"

        : "#d1d5db",
  }}
/>

);

}
)}

</div>

<span
  style={{
    color: "var(--season-text, #111827)",

    fontSize: "11px",

    fontWeight: "800",
  }}
>

{

product.reviews?.length > 0

? (

product.reviews.reduce(

(total, review)=>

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

    fontSize: "11px",

    fontWeight: "500",
  }}
>

(

{product.reviews?.length || 0}

avis )

</span>

</div>

    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        flexWrap: "wrap",
        columnGap: "8px",
        rowGap: "2px",
        marginBottom: "14px",
        minWidth: 0,
      }}
    >
      <h2
        style={{
          margin: 0,
          color: "var(--season-primary, #2563eb)",
          fontSize:
            viewportWidth < 600
              ? "16px"
              : viewportWidth < 768
                ? "19px"
                : "24px",
          fontWeight: "900",
          lineHeight: 1.2,
        }}
      >
        {Number(product.price || 0).toLocaleString("fr-FR")} FCFA
      </h2>

      {Number.isFinite(Number(product.price)) && Number(product.price) > 0 && (
        <span
          title="Prix de référence estimatif, non présenté comme un ancien prix réellement pratiqué"
          style={{
            color: "#9ca3af",
            fontSize: viewportWidth < 600 ? "10px" : "12px",
            fontWeight: "600",
            textDecoration: "line-through",
            textDecorationThickness: "1px",
            whiteSpace: "nowrap",
          }}
        >
          {(Math.ceil((Number(product.price) * 1.2) / 100) * 100).toLocaleString("fr-FR")} FCFA
        </span>
      )}
    </div>

    <div
      style={{
        display: "flex",
        gap: "8px", // réduit
      }}
    >
    

  <button
onClick={(e) => {

  e.preventDefault();
  e.stopPropagation();

  addToCart(product);
  showReviewPromptOnce();

  setAddedProduct(product._id);

  setTimeout(() => {
    setAddedProduct(null);
  }, 1500);

}}
translate="no"
style={{
  flex:1,
  border:"1px solid #e5e7eb",

  background:
  addedProduct === product._id
  ? "#10b981"
  : "white",

  color:
  addedProduct === product._id
  ? "#ffffff"
  : "#111827",

  padding:"10px",

  borderRadius:"12px",

  fontWeight:"700",

  fontSize:"12px",

  cursor:"pointer",

  transition:"all .25s ease",

  transform:
  addedProduct === product._id
  ? "scale(1.03)"
  : "scale(1)",

  boxShadow:
  addedProduct === product._id
  ? "0 6px 15px rgba(16,185,129,.25)"
  : "none",
}}
>
{
addedProduct === product._id
? "✓ Ajouté"
: "Ajouter"
}
</button>

      <button
      className="konan-seasonal-button"
      translate="no"
        style={{
          flex: 1,

          border: "none",

          background:
            "linear-gradient(135deg,#6d28d9,#4f46e5)",

          color: "white",

          padding: "10px", // réduit

          borderRadius: "12px", // réduit

          fontWeight: "700",

          fontSize: "12px", // réduit

          cursor: "pointer",
        }}
      >
        Buy Now
      </button>

    </div>

</div>

</div>

</Link>
))}
</div>
))
}

{loadingMoreProducts && (
  <div
    role="status"
    aria-live="polite"
    aria-label="Chargement des produits suivants"
    style={{ width: "100%", display: "flex", flexDirection: "column", gap: "14px", padding: "4px 0 22px", boxSizing: "border-box" }}
  >
    {Array.from({ length: Math.ceil(Math.min(8, Math.max(0, productsForDisplay.length - visibleProducts)) / productsPerHorizontalRow) || 1 }).map((_, rowIndex) => {
      const remaining = Math.max(0, productsForDisplay.length - visibleProducts);
      const count = Math.min(productsPerHorizontalRow, Math.max(1, remaining - rowIndex * productsPerHorizontalRow));
      return (
        <div
          key={`konan-skeleton-row-${rowIndex}`}
          className="konan-products-horizontal-row"
          style={{ display: "flex", flexDirection: "row", flexWrap: "nowrap", gap: viewportWidth < 600 ? "10px" : "14px", width: "100%", minWidth: 0, overflow: "hidden", paddingBottom: "8px", boxSizing: "border-box" }}
        >
          {Array.from({ length: count }).map((__, cardIndex) => (
            <div
              key={`konan-skeleton-card-${rowIndex}-${cardIndex}`}
              className="konan-product-skeleton"
              aria-hidden="true"
              style={{
                flex: viewportWidth < 600 ? "0 0 calc((100% - 10px) / 2)" : viewportWidth < 1024 ? "0 0 min(42vw, 320px)" : "0 0 clamp(230px, 22vw, 340px)",
                minWidth: viewportWidth < 600 ? 0 : "230px",
                maxWidth: viewportWidth < 600 ? "none" : "340px",
                boxSizing: "border-box",
              }}
            >
              <div className="konan-skeleton-image" style={{ height: viewportWidth < 380 ? "132px" : viewportWidth < 600 ? "148px" : viewportWidth < 768 ? "170px" : "230px" }}>
                <div className="konan-skeleton-product-art" />
                <div className="konan-skeleton-shimmer" style={{ position: "absolute", inset: 0, opacity: .28 }} />
              </div>
              <div style={{ padding: viewportWidth < 600 ? "10px" : "14px", boxSizing: "border-box" }}>
                <div className="konan-skeleton-shimmer konan-skeleton-line short" />
                <div className="konan-skeleton-shimmer konan-skeleton-line long" />
                <div className="konan-skeleton-shimmer konan-skeleton-line medium" />
                <div className="konan-skeleton-shimmer konan-skeleton-line price" />
                <div style={{ display: "flex", gap: "7px", marginTop: "13px" }}>
                  <div className="konan-skeleton-shimmer" style={{ height: "34px", flex: 1, borderRadius: "10px" }} />
                  <div className="konan-skeleton-shimmer" style={{ height: "34px", flex: 1, borderRadius: "10px" }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    })}
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", padding: "5px 12px 8px" }}>
      <div className="konan-loading-spinner" />
      <span className="konan-loading-pulse" style={{ color: "#30205F", fontSize: "12px", fontWeight: 800 }}>Préparation des produits…</span>
    </div>
  </div>
)}

{/* BOTTOM NAVIGATION */}

<div
  style={{
  position: "fixed",

  bottom: showBottomNav
    ? "calc(8px + env(safe-area-inset-bottom, 0px))"
    : "-120px",

  left: "50%",

  transform: "translateX(-50%)",

  width: "92%",

  maxWidth: "500px",

  background: "rgba(255,255,255,0.95)",

  backdropFilter: "blur(14px)",

  border: "1px solid rgba(255,255,255,0.4)",

  borderRadius: "18px",

  display: "flex",

  justifyContent: "space-around",

  alignItems: "center",

  padding: "4px 0",

  zIndex: 999,

  boxShadow: "0 6px 20px rgba(0,0,0,0.05)",

  transition: "all .35s ease",

  opacity: showBottomNav ? 1 : 0,

  pointerEvents: showBottomNav ? "auto" : "none",
}}
>

  {[
    {
      icon: <FaHome />,
      name: "Accueil",
      link: "/",
    },

    {
      icon: <FaThLarge />,
      name: "Catégories",
      link: "/boutique",
    },

    {
      icon: <FaUser />,
      name: "Compte",
      link: "/account",
    },

    {
      icon: <FaShoppingCart />,
      name: "Panier",
      link: "/checkout",
    },

    {
      icon: <FaComments />,
      name: "Messages",
      link: "https://wa.me/237694641329",
    },

  ].map((item, index) => (

    item.name === "Messages" ? (

      <a
        key={index}
        href={item.link}
        target="_blank"
        rel="noreferrer"
        style={{
          textDecoration: "none",
        }}
      >

        <div
          className="bottomNavItem"

          onTouchStart={(e)=>{
            e.currentTarget.style.transform="scale(0.95)";
          }}

          onTouchEnd={(e)=>{
            e.currentTarget.style.transform="scale(1)";
          }}

          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "1px",
            cursor: "pointer",
            padding: "3px 8px",
            borderRadius: "12px",
            transition: "0.2s ease",
          }}
        >

          <div
            className="bottomNavIcon"
            style={{
              fontSize: "20px",
            }}
          >
            {item.icon}
          </div>

          <span
            style={{
              fontSize: "9px",
              color:
                index === 0
                  ? "var(--season-primary, #4B2E83)"
                  : "#6b7280",
              fontWeight:
                index === 0
                  ? "700"
                  : "500",
            }}
          >
            {item.name}
          </span>

        </div>

      </a>

    ) : (

      <Link
        key={index}
        to={item.link}
        state={
          item.name === "Panier"
            ? { cart }
            : undefined
        }
        style={{
          textDecoration: "none",
        }}
      >

        <div
          className="bottomNavItem"

          onTouchStart={(e)=>{
            e.currentTarget.style.transform="scale(0.95)";
          }}

          onTouchEnd={(e)=>{
            e.currentTarget.style.transform="scale(1)";
          }}

          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "2px",
            cursor: "pointer",
            padding: "3px 8px",
            borderRadius: "12px",
            transition: "0.2s ease",
          }}
        >

          <div
            className="bottomNavIcon"
            style={{
              fontSize: "20px",
            }}
          >
            {item.icon}
          </div>

          <span
            style={{
              fontSize: "11px",
              color:
                index === 0
                  ? "var(--season-primary, #4B2E83)"
                  : "#6b7280",
              fontWeight:
                index === 0
                  ? "700"
                  : "500",
            }}
          >
            {item.name}
          </span>

        </div>

      </Link>

    )

  ))}

</div>

  </div>
   
   </div>

   {
showAlert && (

<div
  style={{
    position: "fixed",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    background:
      "rgba(15,23,42,0.35)",
    backdropFilter: "blur(6px)",
    WebkitBackdropFilter:
      "blur(6px)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999999,
    padding: "20px",
  }}
>

  <div
    style={{
      background:
        "rgba(255,255,255,0.78)",
      backdropFilter:
        "blur(20px)",
      WebkitBackdropFilter:
        "blur(20px)",
      border:
        "1px solid rgba(255,255,255,0.4)",
      width: "85%",
      maxWidth: "290px",
      borderRadius: "24px",
      padding: "22px",
      textAlign: "center",
      boxShadow:
        "0 8px 32px rgba(31,38,135,.18)",
      animation:
        "fadeIn .25s ease",
    }}
  >

    {/* ICONE */}

    <div
      style={{
        width: "58px",
        height: "58px",
        margin:
          "0 auto 12px",
        borderRadius: "50%",
        background:
          "rgba(108,43,217,.08)",
        display: "flex",
        justifyContent:
          "center",
        alignItems:
          "center",
      }}
    >

      <FaSearch
        style={{
          fontSize: "22px",
          color: "#5B21B6",
        }}
      />

    </div>

    {/* TITRE */}

    <h3
    translate="no"
      style={{
        color: "var(--season-text, #111827)",
        fontWeight: "800",
        fontSize: "18px",
        marginBottom: "8px",
      }}
    >
      KONAN SHOPPING
    </h3>

    {/* TEXTE */}

    <p
      style={{
        color: "#6B7280",
        lineHeight: "22px",
        fontSize: "13px",
        marginBottom: "18px",
      }}
    >
      Veuillez ajouter une image
      ou saisir un produit avant
      de lancer la recherche.
    </p>

    {/* BOUTON */}

    <button
      onClick={() =>
        setShowAlert(false)
      }
      style={{
        border: "none",
        width: "100%",
        height: "42px",
        borderRadius: "14px",
        background:
          "linear-gradient(135deg,#4B2E83,#7C3AED)",
        color: "#fff",
        fontWeight: "700",
        fontSize: "13px",
        cursor: "pointer",
        display: "flex",
        justifyContent:
          "center",
        alignItems:
          "center",
        gap: "8px",
        boxShadow:
          "0 10px 25px rgba(91,33,182,.25)",
      }}
    >

      <FaCheckCircle />

      D'ACCORD

    </button>

  </div>

</div>

)
}

{showWelcomePopup && (
  <div
    style={{
      position: "fixed",
      inset: 0,

      background: "rgba(15,23,42,.15)",

      backdropFilter: "blur(7px)",
      WebkitBackdropFilter: "blur(7px)",

      display: "flex",
      justifyContent: "center",
      alignItems: "center",

      padding: "16px",

      zIndex: 999999,
    }}
  >
    <div
      style={{
        width: "100%",
        maxWidth: "285px",

        padding: "18px 16px",

        borderRadius: "26px",

        position: "relative",

        overflow: "hidden",

        textAlign: "center",

       background: "rgba(255,255,255,.72)",

backdropFilter: "blur(45px)",

WebkitBackdropFilter: "blur(45px)",

border: "1px solid rgba(255,255,255,.65)",

boxShadow:
"0 18px 50px rgba(0,0,0,.16), inset 0 1px 1px rgba(255,255,255,.95)"
      }}
    >

      {/* REFLET HAUT */}

      <div
        style={{
          position: "absolute",
          top: "-55px",
          left: "-55px",

          width: "170px",
          height: "170px",

          borderRadius: "50%",

          background:
            "radial-gradient(circle,rgba(255,255,255,.35),transparent 72%)",

          filter: "blur(16px)",

          pointerEvents: "none",
        }}
      />

      {/* REFLET BAS */}

      <div
        style={{
          position: "absolute",
          bottom: "-60px",
          right: "-45px",

          width: "150px",
          height: "150px",

          borderRadius: "50%",

          background:
            "radial-gradient(circle,rgba(255,255,255,.18),transparent 72%)",

          filter: "blur(20px)",

          pointerEvents: "none",
        }}
      />

      {/* ICONE */}

      <div
        style={{
          width: "64px",
          height: "64px",

          margin: "0 auto",

          borderRadius: "50%",

          display: "flex",
          justifyContent: "center",
          alignItems: "center",

          background:
            "rgba(255,255,255,.22)",

          backdropFilter: "blur(18px)",

          border:
            "1px solid rgba(255,255,255,.35)",

          boxShadow:
            "inset 0 1px 1px rgba(255,255,255,.45)",
        }}
      >

        <FaCrown
          style={{
            fontSize: "28px",
            color: "var(--season-primary, #5B6CFF)",
          }}
        />

      </div>

      {/* BADGE */}

      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",

          marginTop: "14px",

          padding: "6px 13px",

          borderRadius: "50px",

          background:
            "rgba(255,255,255,.18)",

          backdropFilter: "blur(12px)",

          border:
            "1px solid rgba(255,255,255,.25)",

          color: "var(--season-primary, #5B6CFF)",

          fontWeight: "800",

          fontSize: "10px",
        }}
      >

        <FaStar />

        OFFRE DE BIENVENUE

      </div>

      {/* TITRE */}

      <h2
        style={{
          marginTop: "14px",

          marginBottom: "14px",

          fontSize: "22px",

          fontWeight: "900",

          color: "var(--season-text, #111827)",

          whiteSpace: "nowrap",
        }}
      >

        Recevez{" "}

        <span
          style={{
            color: "var(--season-primary, #5B6CFF)",

            textShadow:
              "0 2px 10px rgba(91,108,255,.25)",
          }}
        >
          5&nbsp;000&nbsp;FCFA
        </span>

      </h2>

      {/* DESCRIPTION */}

      <div
        style={{
          textAlign: "left",

          color: "#4B5563",

          fontSize: "13px",

          lineHeight: "20px",

          marginBottom: "18px",
        }}
      >

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "10px",
          }}
        >

          <FaGem
            style={{
              color: "var(--season-primary, #5B6CFF)",
              fontSize: "15px",
            }}
          />

          <span>
            Créez gratuitement votre compte.
          </span>

        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "10px",
          }}
        >

          <FaCrown
            style={{
              color: "var(--season-primary, #5B6CFF)",
              fontSize: "15px",
            }}
          />

          <span>
            Recevez un bonus de <b>5 000 FCFA.</b>
          </span>

        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >

          <FaTruck
            style={{
              color: "var(--season-primary, #5B6CFF)",
              fontSize: "15px",
            }}
          />

          <span>
            Livraison rapide partout au Cameroun.
          </span>

        </div>

      </div>

      {/* BOUTON PRINCIPAL */}

      <button
        onClick={() => {
          setShowWelcomePopup(false);
          navigate("/register");
        }}
        style={{
          width: "100%",
          height: "46px",

          border: "1px solid rgba(255,255,255,.28)",

          borderRadius: "16px",

          background:
            "linear-gradient(135deg,#5B6CFF,#6D28D9)",

          color: "#fff",

          fontWeight: "800",

          fontSize: "15px",

          cursor: "pointer",

          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: "8px",

          boxShadow:
            "0 8px 24px rgba(91,108,255,.30)",
        }}
      >

        <FaUserPlus />

        Créer mon compte

      </button>

      {/* PLUS TARD */}

      <button
        onClick={() =>
          setShowWelcomePopup(false)
        }
        style={{
          width: "100%",

          height: "42px",

          marginTop: "10px",

          borderRadius: "16px",

          border:
            "1px solid rgba(255,255,255,.25)",

          background:
            "rgba(255,255,255,.12)",

          backdropFilter:
            "blur(20px)",

          WebkitBackdropFilter:
            "blur(20px)",

          color: "#374151",

          fontWeight: "700",

          fontSize: "14px",

          cursor: "pointer",

          boxShadow:
            "inset 0 1px 1px rgba(255,255,255,.35)",
        }}
      >
        Plus tard
      </button>

    </div>

  </div>

)}

{showProductsFooter && (
  <>
  {/* ================= FOOTER PREMIUM ================= */}

<div
  style={{
    marginTop: "30px",

    background: "var(--season-surface, #FFFFFF)",

    borderTop: "1px solid var(--season-border, #E5E7EB)",

    borderRadius:
      viewportWidth < 768
        ? "18px 18px 0 0"
        : "24px 24px 0 0",

    padding:
      viewportWidth < 768
        ? "18px 14px"
        : "30px 28px",

    boxShadow:
      "0 -4px 20px rgba(0,0,0,.04)",
  }}
>

  {/* LOGO */}

  <div
    style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      gap: "10px",
      marginBottom: "10px",
    }}
  >

    <img
      src="/logo.jpg"
      alt="Konan Shopping"

      style={{
        width:
          viewportWidth < 768
            ? "34px"
            : "42px",

        height:
          viewportWidth < 768
            ? "34px"
            : "42px",

        borderRadius: "10px",

        objectFit: "cover",

        boxShadow:
          "0 4px 12px rgba(0,0,0,.08)",
      }}
    />

    <h2
      translate="no"
      style={{
        margin: 0,

        fontSize:
          viewportWidth < 768
            ? "17px"
            : "21px",

        fontWeight: "900",

        color: "var(--season-text, #111827)",
      }}
    >
      KONAN SHOPPING
    </h2>

  </div>

  {/* DESCRIPTION */}

  <p
    style={{
      textAlign: "center",

      color: "#6B7280",

      fontSize:
        viewportWidth < 768
          ? "12px"
          : "13px",

      lineHeight: "20px",

      maxWidth: "500px",

      margin: "0 auto 18px auto",
    }}
  >
    Votre boutique en ligne de confiance au Cameroun.
    Paiement uniquement à la livraison, produits
    soigneusement sélectionnés et livraison rapide.
  </p>

  {/* ================= LIENS ================= */}
  
  <div
    style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
      gap: viewportWidth < 768 ? "16px" : "28px",
      marginBottom: "20px",
    }}
  >
  
    <Link
      to="/privacy-policy"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        textDecoration: "none",
        color: "var(--season-primary, #4B2E83)",
        fontWeight: "700",
        fontSize: viewportWidth < 768 ? "12px" : "13px",
        whiteSpace: "nowrap",
        transition: ".25s",
      }}
    >
      <FaShieldAlt
        style={{
          fontSize: "15px",
        }}
      />
  
      Politique
    </Link>
  
    <Link
      to="/conditions"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        textDecoration: "none",
        color: "var(--season-primary, #4B2E83)",
        fontWeight: "700",
        fontSize: viewportWidth < 768 ? "12px" : "13px",
        whiteSpace: "nowrap",
        transition: ".25s",
      }}
    >
      <FaFileContract
        style={{
          fontSize: "15px",
        }}
      />
  
      Conditions
    </Link>
  
    <a
      href="https://wa.me/237694641329"
      target="_blank"
      rel="noreferrer"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        textDecoration: "none",
        color: "#16A34A",
        fontWeight: "700",
        fontSize: viewportWidth < 768 ? "12px" : "13px",
        whiteSpace: "nowrap",
        transition: ".25s",
      }}
    >
      <FaWhatsapp
        style={{
          fontSize: "16px",
        }}
      />
  
      WhatsApp
    </a>
  
  </div>

  {/* AVANTAGES */}

  <div
    style={{
      display: "flex",

      flexWrap: "wrap",

      justifyContent: "center",

      gap:
        viewportWidth < 768
          ? "12px"
          : "22px",

      marginBottom: "18px",
    }}
  >

    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: "6px",

        color: "#374151",

        fontWeight: "600",

        fontSize: "12px",
      }}
    >

      <FaTruck color="var(--season-primary, #4B2E83)" />

      Livraison rapide

    </div>

    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: "6px",

        color: "#374151",

        fontWeight: "600",

        fontSize: "12px",
      }}
    >

      <FaLock color="var(--season-primary, #4B2E83)" />

      Paiement sécurisé

    </div>

    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: "6px",

        color: "#374151",

        fontWeight: "600",

        fontSize: "12px",
      }}
    >

      <FaHeadset color="var(--season-primary, #4B2E83)" />

      Assistance 7j/7

    </div>

  </div>

  {/* LIGNE */}

  <div
    style={{
      height: "1px",

      background: "#E5E7EB",

      marginBottom: "14px",
    }}
  />

  {/* COPYRIGHT */}

  <p
    style={{
      margin: 0,

      textAlign: "center",

      color: "#9CA3AF",

      fontSize: "11px",

      lineHeight: "18px",
    }}
  >
    © {new Date().getFullYear()}{" "}
    <b translate="no">
      KONAN SHOPPING CAMEROUN
    </b>

    <br />

    Tous droits réservés.
  </p>

</div>

  </>
)}

{reviewPromptOpen && createPortal(
  <>
    <style>{`
      @keyframes konanReviewBackdropIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes konanReviewCardIn {
        from { opacity: 0; transform: translateY(18px) scale(.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes konanReviewStarRotate {
        from { transform: rotateY(0deg) rotateZ(0deg); }
        to { transform: rotateY(360deg) rotateZ(360deg); }
      }
      .konan-review-rotating-star {
        display: inline-block;
        transform-origin: center;
        animation: konanReviewStarRotate 5s linear infinite;
        background: linear-gradient(145deg,#fff9c4 3%,#facc15 38%,#f59e0b 68%,#b45309 100%);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        -webkit-text-stroke: .7px #b77908;
        filter: drop-shadow(0 5px 7px rgba(180,120,0,.32));
      }
      .konan-review-benefit {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 11px 12px;
        border: 1px solid #e5edf8;
        border-radius: 13px;
        background: #f8fbff;
        color: #334155;
        text-align: left;
        font-size: 12px;
        line-height: 1.5;
      }
      .konan-review-benefit-icon {
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        flex: 0 0 30px;
        border-radius: 10px;
        background: #e8f1ff;
        color: #2563eb;
        font-size: 15px;
      }
      @media (prefers-reduced-motion: reduce) {
        .konan-review-backdrop, .konan-review-card { animation: none !important; }
        .konan-review-rotating-star { animation: none !important; }
      }
    `}</style>
    <div
      className="konan-review-backdrop"
      role="presentation"
      onClick={() => setReviewPromptOpen(false)}
      style={{
        position: "fixed", inset: 0, zIndex: 2147483000,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "max(12px, env(safe-area-inset-top)) 14px max(12px, env(safe-area-inset-bottom))",
        boxSizing: "border-box", background: "rgba(15,23,42,.64)",
        backdropFilter: "blur(7px)", WebkitBackdropFilter: "blur(7px)",
        animation: "konanReviewBackdropIn .22s ease both", overflowY: "auto"
      }}
    >
      <section
        className="konan-review-card"
        role="dialog" aria-modal="true" aria-labelledby="konan-review-title"
        onClick={(event) => event.stopPropagation()}
        style={{
          position: "relative", width: "min(100%, 470px)", maxHeight: "min(88dvh, 760px)",
          overflowY: "auto", WebkitOverflowScrolling: "touch", boxSizing: "border-box",
          borderRadius: 24, padding: "25px 20px 20px", background: "#fff",
          boxShadow: "0 25px 80px rgba(0,0,0,.3)", animation: "konanReviewCardIn .3s ease both"
        }}
      >
        <button type="button" aria-label="Fermer" onClick={() => setReviewPromptOpen(false)}
          style={{ position: "absolute", top: 12, right: 12, width: 36, height: 36,
            border: 0, borderRadius: "50%", background: "#eef2f7", color: "#475569",
            fontSize: 23, cursor: "pointer" }}>×</button>
        <div style={{ textAlign: "center", padding: "4px 28px 18px" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 7 }}>
            <span className="konan-review-rotating-star" aria-hidden="true"
              style={{ fontSize: 76, lineHeight: 1, margin: "2px 0 8px" }}>★</span>
          </div>
          <div style={{ color: "#2563eb", fontSize: 11, fontWeight: 850,
            letterSpacing: 1.15, textTransform: "uppercase", marginBottom: 8 }}>
            KONAN SHOPPING · TÉMOIGNAGES CLIENTS
          </div>
          <h2 id="konan-review-title" style={{ margin: 0, color: "#172033",
            fontSize: "clamp(21px, 5vw, 27px)", lineHeight: 1.2, fontWeight: 900 }}>
            Votre avis nous aide à faire mieux !
          </h2>
          <p style={{ margin: "9px 0 0", color: "#64748b", fontSize: 13, lineHeight: 1.65 }}>
            Chez KONAN SHOPPING, chaque opinion compte. Vos retours nous aident à améliorer la qualité de nos produits et permettent aux autres clients de faire des choix plus éclairés.
          </p>
        </div>

        <div style={{ display: "grid", gap: 8, marginBottom: 17 }}>
          <div className="konan-review-benefit">
            <span className="konan-review-benefit-icon" aria-hidden="true">✦</span>
            <span><strong style={{ color: "#172033" }}>Vous nous faites progresser.</strong><br />Vos remarques, suggestions et évaluations nous aident à améliorer nos produits et nos services.</span>
          </div>
          <div className="konan-review-benefit">
            <span className="konan-review-benefit-icon" aria-hidden="true">♥</span>
            <span><strong style={{ color: "#172033" }}>Vous guidez les autres clients.</strong><br />Votre expérience aide chacun à mieux connaître les produits avant de faire son choix.</span>
          </div>
          <div className="konan-review-benefit">
            <span className="konan-review-benefit-icon" aria-hidden="true">✎</span>
            <span><strong style={{ color: "#172033" }}>Tous les avis sont utiles.</strong><br />Que vous ayez acheté le produit ou non, vous pouvez partager votre expérience, vos impressions ou vos questions.</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 10px", color: "#172033" }}>
          <span style={{ color: "#2563eb", fontSize: 17 }} aria-hidden="true">✓</span>
          <strong style={{ fontSize: 13 }}>Des avis de clients aux comptes identifiés</strong>
        </div>
        <div style={{ display: "grid", gap: 12 }}>
          {reviewPromptReviews.map((review, index) => (
            <article key={`${review._id || review.createdAt || "review"}-${index}`}
              style={{ border: "1px solid #e6edf5", borderRadius: 17, padding: 14,
                background: "linear-gradient(145deg,#fff 0%,#f8fbff 100%)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <img src={review.avatar} alt={`Photo de ${review.name}`}
                  loading="lazy" referrerPolicy="no-referrer"
                  style={{ width: 46, height: 46, flex: "0 0 46px", borderRadius: "50%",
                    objectFit: "cover", background: "#e2e8f0", border: "2px solid #dbeafe" }} />
                <div style={{ minWidth: 0, flex: 1, textAlign: "left" }}>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5 }}>
                    <strong style={{ color: "#172033", fontSize: 14 }}>{review.name}</strong>
                    <svg title="Compte identifié par KONAN SHOPPING"
                      aria-label="Compte identifié par KONAN SHOPPING" role="img"
                      viewBox="0 0 24 24" width="18" height="18"
                      style={{ flex: "0 0 18px", display: "inline-block", filter: "drop-shadow(0 1px 1px rgba(0,90,180,.2))" }}>
                      <path fill="#1877F2" d="M9.1 1.4a2.3 2.3 0 0 1 2.9 0l1.1.8 1.4-.1a2.3 2.3 0 0 1 2.5 1.5l.5 1.3 1.3.5a2.3 2.3 0 0 1 1.5 2.5l-.1 1.4.8 1.1a2.3 2.3 0 0 1 0 2.9l-.8 1.1.1 1.4a2.3 2.3 0 0 1-1.5 2.5l-1.3.5-.5 1.3a2.3 2.3 0 0 1-2.5 1.5l-1.4-.1-1.1.8a2.3 2.3 0 0 1-2.9 0L8 21.1l-1.4.1a2.3 2.3 0 0 1-2.5-1.5l-.5-1.3-1.3-.5A2.3 2.3 0 0 1 .8 15.4l.1-1.4-.8-1.1a2.3 2.3 0 0 1 0-2.9l.8-1.1-.1-1.4a2.3 2.3 0 0 1 1.5-2.5l1.3-.5.5-1.3a2.3 2.3 0 0 1 2.5-1.5l1.4.1z" transform="translate(1.5 1.5) scale(.875)" />
                      <path d="m7.2 12.1 3.1 3.1 6.7-6.7" fill="none" stroke="#fff"
                        strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div aria-label={`${Number(review.rating)} sur 5 étoiles`}
                    style={{ color: "#f59e0b", fontSize: 14, letterSpacing: 1, marginTop: 3 }}>
                    {"★".repeat(Math.max(1, Math.min(5, Number(review.rating))))}
                    <span style={{ color: "#dbe2ea" }}>{"★".repeat(5 - Math.max(1, Math.min(5, Number(review.rating))))}</span>
                  </div>
                </div>
                {review.verifiedPurchase === true && (
                  <span style={{ flex: "0 0 auto", padding: "5px 7px", borderRadius: 20,
                    background: "#ecfdf5", color: "#047857", fontSize: 9, fontWeight: 800 }}>
                    Achat vérifié
                  </span>
                )}
              </div>
              <p style={{ margin: "12px 0 8px", textAlign: "left", color: "#334155",
                fontSize: 13, lineHeight: 1.65, overflowWrap: "anywhere" }}>
                “{review.comment}”
              </p>
              <div style={{ textAlign: "left", color: "#94a3b8", fontSize: 10, fontWeight: 700 }}>
                Produit : {review.productName}
              </div>
            </article>
          ))}
        </div>

        <button type="button" onClick={() => setReviewPromptOpen(false)} style={{
          width: "100%", minHeight: 47, marginTop: 16, border: 0, borderRadius: 13,
          cursor: "pointer", color: "#fff", fontSize: 14, fontWeight: 800,
          background: "linear-gradient(110deg,#2563eb 0%,#4f46e5 100%)"
        }}>
          Merci, je continue ma visite
        </button>
      </section>
    </div>
  </>,
  document.body
)}

<InstallButton />

</div>
</>
);

}

function App() {

  const [chatPosition, setChatPosition] =
    useState({
      x: window.innerWidth - 90,
      y: window.innerHeight - 160,
    });

 useEffect(() => {

  console.log("Effect 13");

  const currentPath =
    window.location.pathname;

  // =========================
  // BOT UNIQUEMENT SUR /
  // =========================

  const existingBot =
    document.querySelector(
      ".bpChatContainer"
    );

  if (existingBot) {

    existingBot.style.display =
      currentPath === "/"
        ? "block"
        : "none";

  }

  if (currentPath !== "/") {
    return;
  }

  // =========================
  // ÉVITER LE DOUBLE CHARGEMENT
  // =========================

  if (
    document.querySelector(
      'script[src*="botpress"]'
    )
  ) {
    return;
  }

  // =========================
  // CHARGEMENT BOTPRESS
  // =========================

  const script1 =
    document.createElement("script");

  script1.src =
    "https://cdn.botpress.cloud/webchat/v3.6/inject.js";

  script1.async = true;

  document.body.appendChild(
    script1
  );

  script1.onload = () => {

    const script2 =
      document.createElement("script");

    script2.src =
      "https://files.bpcontent.cloud/2025/01/25/16/20250125162805-WU2DYMW9.js";

    script2.defer = true;

    document.body.appendChild(
      script2
    );

    script2.onload = () => {

      const waitBot =
        setInterval(() => {

          const botpress =
            document.querySelector(
              ".bpChatContainer"
            );

          if (!botpress) return;

          clearInterval(
            waitBot
          );

          // =========================
          // POSITION PROFESSIONNELLE
          // =========================

          botpress.style.position =
            "fixed";

          botpress.style.zIndex =
            "99999";

          // MOBILE

          if (
            window.innerWidth < 768
          ) {

            botpress.style.bottom =
              "170px";

            botpress.style.right =
              "15px";

          } else {

            // PC

            botpress.style.bottom =
              "30px";

            botpress.style.right =
              "30px";

          }

          // =========================
          // ANIMATION
          // =========================

          botpress.style.opacity =
            "0";

          botpress.style.transition =
            "opacity .4s ease";

          setTimeout(() => {

            botpress.style.opacity =
              "1";

          }, 300);

          // =========================
          // EMPÊCHER DISPARITION
          // =========================

          const keepVisible = setInterval(() => {

  if (!document.body.contains(botpress)) {
    clearInterval(keepVisible);
    return;
  }

  botpress.style.display = "block";
  botpress.style.visibility = "visible";

}, 3000);

        }, 500);

    };

  };

}, []);

  // Repositionnement visuel du chatbot après rotation ou redimensionnement.
  // Aucun comportement métier ou échange avec Botpress n'est modifié.
  useEffect(() => {
    const repositionBotpress = () => {
      if (window.location.pathname !== "/") return;

      const botpress = document.querySelector(".bpChatContainer");
      if (!botpress) return;

      botpress.style.position = "fixed";
      botpress.style.zIndex = "99999";

      if (window.innerWidth < 768) {
        botpress.style.bottom = "170px";
        botpress.style.right = "15px";
      } else {
        botpress.style.bottom = "30px";
        botpress.style.right = "30px";
      }
    };

    window.addEventListener("resize", repositionBotpress, { passive: true });
    window.addEventListener("orientationchange", repositionBotpress);
    repositionBotpress();

    return () => {
      window.removeEventListener("resize", repositionBotpress);
      window.removeEventListener("orientationchange", repositionBotpress);
    };
  }, []);

  return (


    <BrowserRouter>

      <AuthSessionProvider>

<PageLoader />

      <Routes>

        <Route
          path="/"
          element={<Home />}
        />

        <Route
          path="/boutique"
          element={<Boutique />}
        />

        <Route
          path="/login"
          element={<UserLogin />}
        />

        <Route
          path="/admin-login"
          element={<Login />}
        />

        <Route
          path="/admin"
          element={
    <RequireAdmin>
      <Admin />
    </RequireAdmin>
  }
        />

        <Route
          path="/checkout"
          element={<Checkout />}
        />

        <Route
  path="/orders"
  element={
    <RequireAdmin>
      <Orders />
    </RequireAdmin>
  }
/>

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/user-login"
          element={<UserLogin />}
        />

<Route
  path="/ai-mode"
  element={<AiMode />}
/>

<Route
  path="/favorites"
  element={<Favorites />}
/>

<Route
  path="/account"
  element={
    <RequireUser>
      <Account />
    </RequireUser>
  }
/>

<Route
  path="/product/:id"
  element={<ProductDetails />}
/>

<Route
  path="/success"
  element={<Success />}
/>

<Route
  path="/my-orders"
  element={
    <RequireUser>
      <MyOrders />
    </RequireUser>
  }
/>

<Route
  path="/coupons"
  element={<Coupons />}
/>

<Route
  path="/messages"
  element={
    <RequireUser>
      <Messages />
    </RequireUser>
  }
/>

<Route
  path="/orders/pending"
  element={
    <RequireUser>
      <PendingOrders />
    </RequireUser>
  }
/>

<Route
  path="/orders/shipped"
  element={
    <RequireUser>
      <ShippedOrders />
    </RequireUser>
  }
/>

<Route
  path="/orders/delivered"
  element={
    <RequireUser>
      <DeliveredOrders />
    </RequireUser>
  }
/>

<Route
  path="/orders/cancelled"
  element={
    <RequireUser>
      <CancelledOrders />
    </RequireUser>
  }
/>

<Route
  path="/order/:id"
  element={
    <RequireUserOrAdmin>
      <OrderDetails />
    </RequireUserOrAdmin>
  }
/>

<Route
  path="/track-order/:id"
  element={
    <RequireUserOrAdmin>
      <TrackOrder />
    </RequireUserOrAdmin>
  }
/>

<Route
  path="/driver/:id"
  element={
    <RequireDriver>
      <DriverTracking />
    </RequireDriver>
  }
/>

<Route
  path="/driver-register"
  element={<DriverRegister />}
/>

<Route
  path="/driver-login"
  element={
    <DriverLogin />
  }
/>

<Route
  path="/driver-dashboard"
  element={
    <RequireDriver>
      <DriverTracking />
    </RequireDriver>
  }/>

<Route
  path="/drivers"
  element={
    <RequireAdmin>
      <Drivers />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-products"
  element={
    <RequireAdmin>
      <AdminProducts />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-clients"
  element={
    <RequireAdmin>
      <AdminClients />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-stats"
  element={
    <RequireAdmin>
      <AdminStats />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-orders"
  element={
    <RequireAdmin>
      <AdminOrders />
    </RequireAdmin>
  }
/>

<Route
  path="/admin/settings"
  element={
    <RequireAdmin>
      <AdminSettings />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-coupons"
  element={
    <RequireAdmin>
      <AdminCoupons />
    </RequireAdmin>
  }
/>

<Route
  path="/admin-social"
  element={
    <RequireAdmin>
      <AdminSocial />
    </RequireAdmin>
  }
/>

<Route
  path="/deliveries"
  element={
    <RequireAdmin>
      <Deliveries />
    </RequireAdmin>
  }
/>

<Route
  path="/forgot-password"
  element={<ForgotPassword />}
/>

<Route
  path="/reset-password/:token"
  element={
    <ResetPassword />
  }
/>

<Route
  path="/privacy-policy"
  element={<PrivacyPolicy />}
/>

<Route
  path="/conditions"
  element={<Conditions />}
/>

<Route path="/address" element={<Address />} />

<Route path="/promotions" element={<Promotions />} />

<Route
  path="/payment"
  element={<Paiement />}
/>

<Route path="/community" element={<Community />} />

<Route
  path="/message"
  element={<Message />}
/>

<Route
  path="/admin-messages"
  element={
    <RequireAdmin>
      <AdminMessages />
    </RequireAdmin>
  }
/>

      </Routes>

<ToastContainer
  position="top-right"
  autoClose={3000}
  hideProgressBar={false}
  newestOnTop
  closeOnClick
  rtl={false}
  pauseOnFocusLoss
  draggable
  pauseOnHover
  theme="light"
  toastClassName="konan-toast"
  bodyClassName="konan-toast-body"
/>

      </AuthSessionProvider>

    </BrowserRouter>

  );

}

const quickCard = {
  background: "var(--season-surface, white)",

  borderRadius: "16px",

  padding: "16px 14px",

  boxShadow:
    "0 3px 10px rgba(0,0,0,0.04)",

  cursor: "pointer",

  transition: "0.3s",

  minHeight: "90px",

  border: "1px solid var(--season-border, #f3f4f6)",
};

const quickTitle = {
  margin: 0,

  fontSize: "13px",

  color: "var(--season-text, #111827)",

  lineHeight: "1.4",

  fontWeight: "700",
};

export default App;