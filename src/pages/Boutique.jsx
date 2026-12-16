import { useState, useEffect, useMemo } from "react";

import axios from "axios";

import {

  Link,

  useNavigate

} from "react-router-dom";



import { useLocation } from "react-router-dom";



import {

  FaShoppingBag,

  FaFire,

  FaStar,

  FaHeart,

  FaShoppingCart,

  FaBolt,

  FaCrown,

  FaTags,

  FaTruck,

  FaSearch,

  FaChevronRight,

  FaCreditCard,

  FaWallet,

  FaBoxOpen,

  FaHome,

FaStore,

FaWhatsapp,

FaFireAlt

} from "react-icons/fa";



import {

  FaGem,

} from "react-icons/fa";



import SeoBreadcrumb from "../components/SeoBreadcrumb";



function BoutiqueProductSkeleton() {
  return (
    <div className="konan-product-skeleton" aria-hidden="true">
      <div className="konan-skeleton-image" />
      <div className="konan-skeleton-line konan-skeleton-title" />
      <div className="konan-skeleton-line konan-skeleton-short" />
      <div className="konan-skeleton-price" />
      <div className="konan-skeleton-actions">
        <div className="konan-skeleton-button" />
        <div className="konan-skeleton-button konan-skeleton-button-dark" />
      </div>
    </div>
  );
}

function Boutique() {

// ======================================================
// 🔐 SÉCURITÉ FRONTEND — compatible avec le backend
// ======================================================

const API_BASE_URL = (
  import.meta.env?.VITE_API_URL || "https://konanshopping.com"
).replace(/\/$/, "");

const API_TIMEOUT = 15000;

const isValidObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const safeParse = (value, fallback = null) => {
  try {
    if (!value) return fallback;
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const readStoredUser = () => {
  try {
    const user = safeParse(localStorage.getItem("user"), null);
    return user && typeof user === "object" && isValidObjectId(String(user._id || "")) ? user : null;
  } catch {
    return null;
  }
};

const getStableGuestId = () => {
  try {
    let id = localStorage.getItem("guestId");
    if (!id || typeof id !== "string" || id.length > 120) {
      id = `guest_${window.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
      localStorage.setItem("guestId", id);
    }
    return id;
  } catch {
    return `guest_session_${Date.now()}`;
  }
};

const getClientStorageId = () => readStoredUser()?._id || getStableGuestId();

const readSafeArray = (key) => {
  try {
    const value = safeParse(localStorage.getItem(key), []);
    return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : [];
  } catch {
    return [];
  }
};

const writeSafeJSON = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`Stockage local indisponible (${key})`, error);
    return false;
  }
};

const normalizeCart = (items) => {
  const byId = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item._id !== "string" || !item._id) continue;
    const quantity = Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1)));
    const previous = byId.get(item._id);
    byId.set(item._id, { ...(previous || {}), ...item, quantity: Math.min(99, quantity + (previous?.quantity || 0)) });
  }
  return [...byId.values()];
};

const getCartTotalQuantity = (items) =>
  (Array.isArray(items) ? items : []).reduce(
    (total, item) => total + Math.max(1, Math.floor(Number(item?.quantity) || 1)),
    0
  );

const normalizeFavorites = (items) => {
  const byId = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (item && typeof item._id === "string" && item._id) byId.set(item._id, item);
  }
  return [...byId.values()];
};

// Authentification par cookie HttpOnly
axios.defaults.withCredentials = true;

const getAuthConfig = () => ({
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  config.withCredentials = true;
  config.headers = config.headers || {};
  config.headers.Accept = "application/json";
  return config;
});




  // ================= HERO PROMOTIONS =================



const navigate = useNavigate();



const location = useLocation();



const params = new URLSearchParams(

  location.search

);



const selectedBrand =

  params.get("brand");



  const navStyle = {

    textDecoration: "none",

    color: "black",

    fontWeight: "bold",

  };



  const [products, setProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [visibleProductCount, setVisibleProductCount] = useState(12);
  const [isLoadingMoreSkeletons, setIsLoadingMoreSkeletons] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(
    () => typeof window !== "undefined" ? window.innerWidth : 1024
  );
  const [isCartSectionVisible, setIsCartSectionVisible] = useState(false);
  const [isHeaderFullyVisible, setIsHeaderFullyVisible] = useState(false);
  const [floatingCartPosition, setFloatingCartPosition] = useState(null);
  const [floatingCartDrag, setFloatingCartDrag] = useState(null);
  const [floatingCartWasDragged, setFloatingCartWasDragged] = useState(false);
  const [floatingCartAnimationKey, setFloatingCartAnimationKey] = useState(0);

  useEffect(() => {
    let resizeFrame = null;
    const updateViewportWidth = () => {
      if (resizeFrame !== null) return;
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = null;
        setViewportWidth((current) => {
          const nextWidth = window.innerWidth;
          return current === nextWidth ? current : nextWidth;
        });
      });
    };
    window.addEventListener("resize", updateViewportWidth, { passive: true });
    window.addEventListener("orientationchange", updateViewportWidth, { passive: true });
    return () => {
      window.removeEventListener("resize", updateViewportWidth);
      window.removeEventListener("orientationchange", updateViewportWidth);
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame);
    };
  }, []);



  const [selectedCategory, setSelectedCategory] =

    useState("Tous");



  // La saisie reste indépendante des résultats : la recherche s'applique
  // uniquement après validation par le bouton ou la touche Entrée.
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [searchButtonState, setSearchButtonState] = useState("idle");
  const [searchNotice, setSearchNotice] = useState("");

  useEffect(() => {
    if (!searchNotice) return undefined;
    const noticeTimer = window.setTimeout(() => setSearchNotice(""), 3500);
    return () => window.clearTimeout(noticeTimer);
  }, [searchNotice]);



  const [

    selectedProduct,

    setSelectedProduct

  ] = useState(null);



  const heroSlides = useMemo(() => {



  return [...products]

    .sort(() => Math.random() - 0.5)

    .slice(0, 5)

    .map((product) => ({



      _id: product._id,



      image: product.image || "/logo.jpg",



      title: product.name,



      subtitle:

        product.description ||

        `${Number(product.price).toLocaleString()} FCFA`,



      badge: product.category,



      price: product.price,



      category: product.category,



      brand: product.brand,



      icon: <FaFireAlt />,



    }));



}, [products]);



const [heroIndex, setHeroIndex] =

  useState(0);



useEffect(() => {



  if (heroSlides.length === 0) return;



  const interval = setInterval(() => {



    setHeroIndex((prev) =>

      prev >= heroSlides.length - 1

        ? 0

        : prev + 1

    );



  }, 4500);



  return () => clearInterval(interval);



}, [heroSlides]);



useEffect(() => {



  setHeroIndex(0);



}, [heroSlides]);



const [wishlist, setWishlist] = useState(() => readSafeArray(`favorites_${getClientStorageId()}`));
const [cart, setCart] = useState(() => normalizeCart(readSafeArray(`cart_${getClientStorageId()}`)));
// Empêche toute écriture prématurée avant la récupération du panier serveur.
const [cartSyncReady, setCartSyncReady] = useState(() => !readStoredUser()?._id);

  // Relance l’animation après 3 minutes de défilement actif.
  // Une pause de plus de 1,5 seconde interrompt le décompte.
  useEffect(() => {
    if (!cart.length || isCartSectionVisible || isHeaderFullyVisible) return undefined;

    let repeatTimer = null;
    let inactivityTimer = null;
    let scrollingSessionActive = false;

    const startRepeatTimer = () => {
      if (repeatTimer) window.clearTimeout(repeatTimer);
      repeatTimer = window.setTimeout(() => {
        setFloatingCartAnimationKey((key) => key + 1);
        if (scrollingSessionActive) startRepeatTimer();
      }, 180000);
    };

    const handleScroll = () => {
      if (!scrollingSessionActive) {
        scrollingSessionActive = true;
        startRepeatTimer();
      }
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
      inactivityTimer = window.setTimeout(() => {
        scrollingSessionActive = false;
        if (repeatTimer) window.clearTimeout(repeatTimer);
        repeatTimer = null;
      }, 1500);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (repeatTimer) window.clearTimeout(repeatTimer);
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
    };
  }, [cart.length, isCartSectionVisible, isHeaderFullyVisible]);


  // Le raccourci est masqué lorsque Mon Panier OU tout le header est visible.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const cartSection = document.getElementById("section-mon-panier");
    if (cartSection) {
      const cartObserver = new IntersectionObserver(
        ([entry]) => setIsCartSectionVisible(Boolean(entry?.isIntersecting)),
        { threshold: 0.08 }
      );
      cartObserver.observe(cartSection);
      // Le header est recherché par plusieurs conventions courantes afin de
      // rester compatible avec la structure existante du site.
      const header = document.querySelector(
        'header, [role="banner"], .site-header, .main-header, .header, .navbar, #header, #navbar'
      );
      let headerObserver;
      if (header) {
        headerObserver = new IntersectionObserver(([entry]) => {
          const rect = entry?.boundingClientRect;
          const fullyInsideViewport = Boolean(
            entry?.isIntersecting && rect && rect.top >= 0 && rect.left >= 0 &&
            rect.bottom <= window.innerHeight && rect.right <= window.innerWidth &&
            entry.intersectionRatio >= 0.98
          );
          setIsHeaderFullyVisible(fullyInsideViewport);
        }, { threshold: [0, 0.98, 1] });
        headerObserver.observe(header);
      } else {
        setIsHeaderFullyVisible(false);
      }
      return () => {
        cartObserver.disconnect();
        headerObserver?.disconnect();
      };
    }
    setIsCartSectionVisible(false);
    setIsHeaderFullyVisible(false);
    return undefined;
  }, [cart.length]);


  const [addFeedbackProductId, setAddFeedbackProductId] = useState(null);

  // Synchronisation avec l'accueil, la page favoris et les autres onglets.
  useEffect(() => {
    const refreshSharedData = () => {
      const clientId = getClientStorageId();
      const nextWishlist = normalizeFavorites(readSafeArray(`favorites_${clientId}`));
      const nextCart = normalizeCart(readSafeArray(`cart_${clientId}`));
      setWishlist((previous) =>
        JSON.stringify(previous) === JSON.stringify(nextWishlist) ? previous : nextWishlist
      );
      setCart((previous) =>
        JSON.stringify(previous) === JSON.stringify(nextCart) ? previous : nextCart
      );
    };
    refreshSharedData();
    window.addEventListener("favoritesUpdated", refreshSharedData);
    window.addEventListener("cartUpdated", refreshSharedData);
    window.addEventListener("storage", refreshSharedData);
    return () => {
      window.removeEventListener("favoritesUpdated", refreshSharedData);
      window.removeEventListener("cartUpdated", refreshSharedData);
      window.removeEventListener("storage", refreshSharedData);
    };
  }, []);

  // Le compte connecté récupère aussi ses favoris conservés côté serveur.
  useEffect(() => {
    const user = readStoredUser();
    if (!user?._id) return;
    let cancelled = false;
    apiClient.get(`/api/favorites/${user._id}`, getAuthConfig())
      .then((response) => {
        if (cancelled || !Array.isArray(response.data)) return;
        const merged = normalizeFavorites([
          ...normalizeFavorites(response.data),
          ...readSafeArray(`favorites_${user._id}`)
        ]);
        writeSafeJSON(`favorites_${user._id}`, merged);
        setWishlist(merged);
        window.dispatchEvent(new Event("favoritesUpdated"));

        // Réconcilie les favoris locaux avec le compte sans envoyer d'identifiant client.
        Promise.allSettled(
          merged
            .filter((product) => isValidObjectId(product._id))
            .map((product) =>
              apiClient.post("/api/favorites", { productId: product._id }, getAuthConfig())
            )
        );
      })
      .catch((error) => console.warn("Synchronisation des favoris indisponible.", error));
    return () => { cancelled = true; };
  }, []);

  // TOTAL PANIER

const total = useMemo(
  () => cart.reduce(
    (acc, item) => acc + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  ),
  [cart]
);



// AJOUT PANIER



const playSound = () => {
  try {
    const audio = new Audio("/sounds/click.mp3");
    audio.volume = 0.6;
    audio.play().catch(() => {});
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(100);
  } catch {
    // Le son est facultatif et ne bloque jamais l'action.
  }
};



const addToCart = (product) => {
  if (!product || typeof product._id !== "string" || !product._id) return;
  setAddFeedbackProductId(product._id);
  window.setTimeout(() => {
    setAddFeedbackProductId((current) => current === product._id ? null : current);
  }, 1700);
  setCart((previousCart) => {
    const current = normalizeCart(previousCart);
    const existing = current.find((item) => item._id === product._id);
    if (existing) return current.map((item) =>
      item._id === product._id
        ? { ...item, quantity: Math.min(99, (Number(item.quantity) || 1) + 1) }
        : item
    );
    return normalizeCart([...current, { ...product, quantity: 1 }]);
  });
};

// ➕ AUGMENTER QUANTITÉ

const increaseQty = (index) => {
  setCart((previous) => previous.map((item, itemIndex) =>
    itemIndex === index ? { ...item, quantity: Math.min(99, (Number(item.quantity) || 1) + 1) } : item
  ));
};

// ➖ DIMINUER QUANTITÉ
const decreaseQty = (index) => {
  setCart((previous) => previous.map((item, itemIndex) =>
    itemIndex === index ? { ...item, quantity: Math.max(1, (Number(item.quantity) || 1) - 1) } : item
  ));
};

const toggleWishlist = async (product) => {
  if (!product || typeof product._id !== "string" || !product._id) return;
  const user = readStoredUser();
  const clientId = user?._id || getStableGuestId();
  const favoritesKey = `favorites_${clientId}`;
  const current = normalizeFavorites(readSafeArray(favoritesKey));
  const exists = current.some((item) => item._id === product._id);
  const updated = exists
    ? current.filter((item) => item._id !== product._id)
    : normalizeFavorites([...current, product]);

  writeSafeJSON(favoritesKey, updated);
  setWishlist(updated);
  window.dispatchEvent(new Event("favoritesUpdated"));

  if (user?._id && isValidObjectId(product._id)) {
    try {
      if (exists) {
        await apiClient.delete(`/api/favorites/${user._id}/${product._id}`, getAuthConfig());
      } else {
        await apiClient.post("/api/favorites", { productId: product._id }, getAuthConfig());
      }
    } catch (error) {
      console.warn("Synchronisation serveur des favoris impossible.", error);
    }
  }
};

// SUPPRIMER PANIER



  const removeFromCart = (indexToRemove) => {
  setCart((previous) => previous.filter((_, index) => index !== indexToRemove));
};

// RECUP PRODUITS



  useEffect(() => {



    apiClient
      .get("/api/products")
      .then((res) => {

        const data = Array.isArray(res.data)
          ? res.data.filter(
              (product) =>
                product &&
                typeof product === "object" &&
                typeof product._id === "string"
            )
          : [];

        setProducts(data);

      })
      .catch((err) => {

        console.log(err);

        setProducts([]);

      })
      .finally(() => setIsLoadingProducts(false));



  }, []);



 // ==============================

// ==============================
// SYNCHRONISATION DU PANIER CONNECTÉ
// ==============================
useEffect(() => {
  const user = readStoredUser();
  if (!user?._id || !isValidObjectId(user._id)) {
    setCartSyncReady(true);
    return undefined;
  }

  let cancelled = false;
  const userId = user._id;
  const guestId = getStableGuestId();

  const syncAccountCart = async () => {
    try {
      const response = await apiClient.get(`/api/cart/${userId}`, getAuthConfig());
      if (cancelled) return;

      const serverRows = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.cart) ? response.data.cart : [];
      const serverCart = serverRows.map((row) => {
        const product = row?.productId && typeof row.productId === "object"
          ? row.productId
          : row;
        const productId = typeof product?._id === "string" ? product._id : null;
        return productId ? { ...product, _id: productId, quantity: Number(row?.quantity) || 1 } : null;
      }).filter(Boolean);

      const accountLocal = normalizeCart(readSafeArray(`cart_${userId}`));
      const guestCart = normalizeCart(readSafeArray(`cart_${guestId}`));
      const mergedById = new Map();

      // Le cache local du compte est un miroir : on conserve la plus grande
      // quantité entre le serveur et le cache, sans additionner deux fois.
      [...serverCart, ...accountLocal].forEach((item) => {
        const previous = mergedById.get(item._id);
        if (!previous || Number(item.quantity) > Number(previous.quantity)) {
          mergedById.set(item._id, { ...(previous || {}), ...item });
        }
      });

      // Le panier invité est ajouté une seule fois au panier du compte.
      guestCart.forEach((item) => {
        const previous = mergedById.get(item._id);
        mergedById.set(item._id, {
          ...(previous || {}),
          ...item,
          quantity: Math.min(99, (Number(previous?.quantity) || 0) + (Number(item.quantity) || 1)),
        });
      });

      const mergedCart = normalizeCart([...mergedById.values()]);
      if (cancelled) return;
      setCart(mergedCart);

      const payloadItems = mergedCart
        .filter((item) => isValidObjectId(item._id))
        .map((item) => ({ productId: item._id, quantity: Math.max(1, Math.min(100, Math.floor(Number(item.quantity) || 1))) }));

      await apiClient.post("/api/cart-sync", { items: payloadItems }, getAuthConfig());
      if (cancelled) return;

      // On ne supprime le panier invité qu'après confirmation du serveur.
      try {
        localStorage.removeItem(`cart_${guestId}`);
        localStorage.removeItem(`checkoutCart_${guestId}`);
      } catch {}
    } catch (error) {
      // En cas d'échec réseau, le cache local reste intact et sera réessayé
      // lors d'un prochain chargement ; aucune donnée locale n'est effacée.
      console.warn("Synchronisation du panier connecté indisponible.", error);
    } finally {
      if (!cancelled) setCartSyncReady(true);
    }
  };

  syncAccountCart();
  return () => { cancelled = true; };
}, []);

// ==============================
// SAUVEGARDE ET SYNCHRONISATION PANIER
// ==============================
useEffect(() => {
  if (!cartSyncReady) return;
  const clientId = getClientStorageId();
  const normalizedCart = normalizeCart(cart);
  writeSafeJSON(`cart_${clientId}`, normalizedCart);
  // Le checkout lit cette clé : elle doit rester synchronisée avec le panier.
  writeSafeJSON(`checkoutCart_${clientId}`, normalizedCart);
  try {
    localStorage.setItem("cartCount", String(getCartTotalQuantity(normalizedCart)));
  } catch {}
  window.dispatchEvent(new Event("cartUpdated"));
}, [cart, cartSyncReady]);

// ==============================
// SAUVEGARDE ET SYNCHRONISATION FAVORIS
// ==============================
useEffect(() => {
  writeSafeJSON(`favorites_${getClientStorageId()}`, normalizeFavorites(wishlist));
}, [wishlist]);

// PRODUITS SIMILAIRES



  const similarProducts = useMemo(
    () => selectedProduct
      ? products.filter((product) =>
          product.category === selectedProduct.category &&
          product._id !== selectedProduct._id
        )
      : [],
    [products, selectedProduct]
  );



  // FILTRE



  const filteredProducts = useMemo(() => {
    const normalizedSearch = appliedSearch.trim().toLowerCase();
    const normalizedBrand = selectedBrand ? selectedBrand.toLowerCase() : "";

    return products.filter((product) => {
      const productName = String(product?.name || "").toLowerCase();
      const matchCategory = selectedCategory === "Tous" || product.category === selectedCategory;
      const matchSearch = !normalizedSearch || productName.includes(normalizedSearch);
      const matchBrand = !normalizedBrand || productName.includes(normalizedBrand);
      return matchCategory && matchSearch && matchBrand;
    });
  }, [products, selectedCategory, selectedBrand, appliedSearch]);


const randomProducts = useMemo(

  () =>

    [...filteredProducts].sort(

      () => Math.random() - 0.5

    ),

  [filteredProducts]

);



const displayedProducts =

  appliedSearch.trim()

    ? filteredProducts

    : randomProducts;

  const productsPerHorizontalRow = Math.max(2, Math.ceil(viewportWidth / 380) * 2);
  const visibleDisplayedProducts = useMemo(
    () => displayedProducts.slice(0, visibleProductCount),
    [displayedProducts, visibleProductCount]
  );
  const productRows = useMemo(() => {
    const rows = [];
    for (let index = 0; index < visibleDisplayedProducts.length; index += productsPerHorizontalRow) {
      rows.push(visibleDisplayedProducts.slice(index, index + productsPerHorizontalRow));
    }
    return rows;
  }, [visibleDisplayedProducts, productsPerHorizontalRow]);

  // Chargement progressif déclenché lorsque le client approche du bas des produits.
  useEffect(() => {
    if (isLoadingProducts || isSearchLoading || isLoadingMoreSkeletons) return undefined;
    if (visibleProductCount >= displayedProducts.length) return undefined;
    const sentinel = document.getElementById("konan-boutique-load-more-sentinel");
    if (!sentinel || typeof IntersectionObserver === "undefined") return undefined;

    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (!active || !entries.some((entry) => entry.isIntersecting)) return;
      setIsLoadingMoreSkeletons(true);
      observer.disconnect();
    }, { root: null, rootMargin: "420px 0px", threshold: 0.01 });

    observer.observe(sentinel);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [displayedProducts.length, visibleProductCount, isLoadingProducts, isSearchLoading, isLoadingMoreSkeletons]);

  // Les squelettes restent visibles pendant le court délai de préparation du lot suivant.
  useEffect(() => {
    if (!isLoadingMoreSkeletons) return undefined;
    const loadingTimer = window.setTimeout(() => {
      setVisibleProductCount((current) => Math.min(current + 8, displayedProducts.length));
      setIsLoadingMoreSkeletons(false);
    }, 480);
    return () => window.clearTimeout(loadingTimer);
  }, [isLoadingMoreSkeletons, displayedProducts.length]);

  // Repartir du premier lot après une nouvelle recherche ou un changement de filtre.
  useEffect(() => {
    setVisibleProductCount(12);
    setIsLoadingMoreSkeletons(false);
  }, [selectedCategory, selectedBrand, appliedSearch]);



  return (



      <>
    <style>{`
      @keyframes konanBoutiqueSpin { to { transform: rotate(360deg); } }
      @keyframes konanSkeletonShimmer {
        0% { background-position: 180% 0; }
        100% { background-position: -180% 0; }
      }
      .konan-products-horizontal-row {
        contain: layout style;
      }
      .konan-product-card {
        backface-visibility: hidden;
      }
      @media (prefers-reduced-motion: reduce) {
        .konan-product-card, .konan-product-card * {
          scroll-behavior: auto !important;
          animation-duration: 0.01ms !important;
          transition-duration: 0.01ms !important;
        }
      }
      .konan-product-skeleton {
        width: 100%; height: 100%; min-height: 330px; box-sizing: border-box;
        padding: 12px; border: 1px solid #eef2ff; border-radius: 18px;
        background: #fff; box-shadow: 0 8px 24px rgba(30,41,59,.055);
        display: flex; flex-direction: column; gap: 11px; overflow: hidden;
      }
      .konan-skeleton-image, .konan-skeleton-line, .konan-skeleton-price,
      .konan-skeleton-button {
        background: linear-gradient(100deg,#edf1f7 20%,#f8faff 38%,#edf1f7 56%);
        background-size: 220% 100%; animation: konanSkeletonShimmer 1.35s ease-in-out infinite;
        border-radius: 10px;
      }
      .konan-skeleton-image { width: 100%; height: 150px; flex: 0 0 auto; border-radius: 13px; }
      .konan-skeleton-line { height: 12px; }
      .konan-skeleton-title { width: 88%; margin-top: 2px; }
      .konan-skeleton-short { width: 58%; }
      .konan-skeleton-price { width: 42%; height: 20px; margin-top: 3px; }
      .konan-skeleton-actions { display: flex; gap: 8px; margin-top: auto; }
      .konan-skeleton-button { height: 38px; flex: 1; border-radius: 11px; }
      .konan-skeleton-button-dark { opacity: .72; }
      @media (max-width: 767px) {
        .konan-product-skeleton { min-height: 270px; padding: 8px; gap: 8px; }
        .konan-skeleton-image { height: 118px; border-radius: 12px; }
        .konan-skeleton-button { height: 32px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .konan-skeleton-image, .konan-skeleton-line, .konan-skeleton-price,
        .konan-skeleton-button { animation: none; }
      }
      @keyframes konanSearchNoticeIn {
        from { opacity: 0; transform: translate(-50%, -8px); }
        to { opacity: 1; transform: translate(-50%, 0); }
      }
      @keyframes konanSearchDot {
        0%, 80%, 100% { transform: translateY(0); opacity: .45; }
        40% { transform: translateY(-4px); opacity: 1; }
      }
      .konan-search-dots {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
      }
      .konan-search-dots span {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: currentColor;
        animation: konanSearchDot 1.35s infinite ease-in-out;
      }
      .konan-search-dots span:nth-child(2) { animation-delay: .22s; }
      .konan-search-dots span:nth-child(3) { animation-delay: .44s; }
      .konan-boutique-spinner {
        width: 42px; height: 42px;
        border: 4px solid rgba(91,108,255,.16);
        border-top-color: #5b6cff; border-right-color: #7c4dff;
        border-radius: 50%; animation: konanBoutiqueSpin 1.25s linear infinite;
        flex: 0 0 auto;
      }
      .konan-products-horizontal-row {
        display: flex; flex-wrap: nowrap; align-items: stretch;
        gap: clamp(12px, 2vw, 22px);
        width: 100%; min-width: 0; overflow-x: auto; overflow-y: hidden;
        padding: 5px 2px 16px; box-sizing: border-box;
        -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain;
        touch-action: pan-x pan-y; scroll-snap-type: x proximity;
        scrollbar-width: none;
      }
      .konan-products-horizontal-row::-webkit-scrollbar { display: none; }
      .konan-product-link {
        display: flex;
        flex: 0 0 clamp(300px, 30vw, 380px);
        width: clamp(300px, 30vw, 380px);
        min-width: 0;
        align-self: stretch;
        scroll-snap-align: start;
        box-sizing: border-box;
        color: inherit;
        text-decoration: none;
      }
      .konan-product-link:focus-visible {
        outline: 3px solid rgba(91,108,255,.45);
        outline-offset: 4px;
        border-radius: 20px;
      }
      @media (min-width: 768px) and (max-width: 1100px) {
        .konan-product-link {
          flex-basis: 42vw;
          width: 42vw;
        }
      }
      @media (max-width: 767px) {
        .konan-products-horizontal-row {
          gap: 9px;
          padding: 4px 1px 12px;
        }
        .konan-product-link {
          flex: 0 0 calc((100vw - 36px) / 2);
          width: calc((100vw - 36px) / 2);
          max-width: 220px;
        }
        .konan-product-card {
          padding: 8px !important;
          min-height: 0 !important;
        }
        .konan-product-image {
          height: 118px !important;
          border-radius: 12px !important;
        }
        .konan-product-fav {
          top: 7px !important;
          right: 7px !important;
          width: 34px !important;
          height: 34px !important;
          font-size: 16px !important;
        }
        .konan-product-name {
          margin-top: 5px !important;
          font-size: 13px !important;
          line-height: 1.25 !important;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          min-height: 32px;
        }
        .konan-product-price {
          margin-top: 6px !important;
          margin-bottom: 8px !important;
          font-size: 16px !important;
        }
        .konan-product-actions {
          gap: 5px !important;
          padding-top: 6px !important;
        }
        .konan-product-actions button {
          min-width: 0;
          padding: 8px 4px !important;
          border-radius: 10px !important;
          font-size: 10px !important;
          gap: 4px !important;
        }
      }
      @media (max-width: 380px) {
        .konan-product-link {
          flex-basis: calc((100vw - 32px) / 2);
          width: calc((100vw - 32px) / 2);
        }
        .konan-product-image {
          height: 105px !important;
        }
        .konan-product-fav {
          width: 31px !important;
          height: 31px !important;
          font-size: 14px !important;
        }
        .konan-product-actions button {
          font-size: 9px !important;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .konan-boutique-spinner { animation-duration: 1.8s; }
      }
    `}</style>

    <SeoBreadcrumb

      pageUrl="https://konanshopping.com/boutique"

      items={[

        {

          name: "Accueil",

          url: "https://konanshopping.com/",

        },

        {

          name: "Boutique",

          url: "https://konanshopping.com/boutique",

        },

      ]}

    />





    <div

  style={{

    minHeight: "100vh",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",



    background:

      "var(--season-page, linear-gradient(135deg,#f8fafc,#eef2ff))",



    padding:

      viewportWidth < 768

        ? "8px"

        : "16px",



    fontFamily:

      "'Poppins', Arial, sans-serif",

  }}

>



 {/* NAVBAR PREMIUM */}



<div

  style={{

    background: "rgba(255,255,255,.92)",

    backdropFilter: "blur(18px)",

    WebkitBackdropFilter: "blur(18px)",



    borderRadius:

      viewportWidth < 768

        ? "18px"

        : "22px",



    padding:

      viewportWidth < 768

        ? "8px 10px"

        : "12px 18px",



    display: "flex",



    justifyContent: "space-between",



    alignItems: "center",



    flexWrap: "nowrap",



    gap:

      viewportWidth < 768

        ? "8px"

        : "18px",



    marginBottom: "20px",



    boxShadow:

      "0 12px 30px rgba(91,108,255,.08)",



    border:

      "1px solid rgba(255,255,255,.85)",



    position: "sticky",



    top: "8px",



    zIndex: 1000,

  }}

>



  {/* LOGO */}



  <Link

    to="/"

    style={{

      textDecoration: "none",

      flexShrink: 0,

    }}

  >



    <div

      style={{

        display: "flex",

        alignItems: "center",

        gap: "10px",

      }}

    >



      {/* IMAGE */}



      <div

        style={{

          width:

            viewportWidth < 768

              ? "38px"

              : "46px",



          height:

            viewportWidth < 768

              ? "38px"

              : "46px",



          borderRadius: "12px",



          overflow: "hidden",



          background: "#FFFFFF",



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          border: "1px solid #EEF2FF",



          boxShadow:

            "0 6px 15px rgba(91,108,255,.12)",

        }}

      >



        <img

          src="/logo.jpg"

          alt="Konan Shopping"

          style={{

            width: "100%",

            height: "100%",

            objectFit: "cover",

          }}

        />



      </div>



      {/* TEXTE */}



      <div>



        <h2

        translate="no"

          style={{

            margin: 0,



            fontSize:

              viewportWidth < 768

                ? "15px"

                : "20px",



            fontWeight: "800",



            lineHeight: "1",



            background:

              "linear-gradient(135deg,#111827,#5B6CFF)",



            WebkitBackgroundClip: "text",



            WebkitTextFillColor: "transparent",

          }}

        >

          KONAN SHOPPING

        </h2>



        <p

          style={{

            margin: 0,



            marginTop: "3px",



            color: "#6B7280",



            fontSize:

              viewportWidth < 768

                ? "9px"

                : "10px",



            fontWeight: "600",

          }}

        >

          Habilleur des stars

        </p>



      </div>



    </div>



  </Link>



  {/* PANIER */}



  <div style={{ display: "flex", alignItems: "center", gap: viewportWidth < 768 ? "7px" : "9px", flexShrink: 0 }}>

<Link

    to="/checkout"

    style={{

      position: "relative",

      textDecoration: "none",

      flexShrink: 0,

    }}

  >



    <div

      style={{

        width:

          viewportWidth < 768

            ? "40px"

            : "46px",



        height:

          viewportWidth < 768

            ? "40px"

            : "46px",



        borderRadius: "14px",



        background:

          "linear-gradient(135deg,#111827,#374151)",



        display: "flex",



        justifyContent: "center",



        alignItems: "center",



        color: "#FFFFFF",



        fontSize:

          viewportWidth < 768

            ? "16px"

            : "18px",



        boxShadow:

          "0 8px 20px rgba(0,0,0,.15)",

      }}

    >



      <FaShoppingCart />



    </div>



    {cart.length > 0 && (



      <div

        style={{

          position: "absolute",



          top: "-5px",



          right: "-5px",



          width:

            viewportWidth < 768

              ? "18px"

              : "20px",



          height:

            viewportWidth < 768

              ? "18px"

              : "20px",



          borderRadius: "50%",



          background:

            "linear-gradient(135deg,#EF4444,#DC2626)",



          color: "#FFFFFF",



          display: "flex",



          justifyContent: "center",



          alignItems: "center",



          fontSize: "9px",



          fontWeight: "800",



          border:

            "2px solid #FFFFFF",

        }}

      >



        {getCartTotalQuantity(cart)}



      </div>



    )}



  </Link>



  <Link
    to="/favorites"
    aria-label={`Ouvrir mes favoris (${wishlist.length})`}
    title="Mes favoris"
    style={{
      position: "relative",
      textDecoration: "none",
      flexShrink: 0,
      WebkitTapHighlightColor: "transparent",
    }}
  >
    <div
      style={{
        width: viewportWidth < 768 ? "40px" : "46px",
        height: viewportWidth < 768 ? "40px" : "46px",
        borderRadius: "14px",
        background: "linear-gradient(135deg,#111827,#374151)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        color: "#FFFFFF",
        fontSize: viewportWidth < 768 ? "16px" : "18px",
        boxShadow: "0 8px 20px rgba(0,0,0,.15)",
      }}
    >
      <FaHeart />
    </div>
    {wishlist.length > 0 && (
      <div
        style={{
          position: "absolute",
          top: "-5px",
          right: "-5px",
          minWidth: viewportWidth < 768 ? "18px" : "20px",
          height: viewportWidth < 768 ? "18px" : "20px",
          padding: "0 3px",
          boxSizing: "border-box",
          borderRadius: "50%",
          background: "linear-gradient(135deg,#EF4444,#DC2626)",
          color: "#FFFFFF",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontSize: "9px",
          fontWeight: "800",
          border: "2px solid #FFFFFF",
        }}
      >
        {wishlist.length}
      </div>
    )}
  </Link>
</div>



</div>



<div

  style={{

    width: "100%",

    display: "flex",

    justifyContent: "center",

    marginTop: "14px",

    marginBottom: "30px",

    padding: "0 12px",

    boxSizing: "border-box",

  }}

>



  {/* MENU */}



  <div

    style={{

      display: "flex",

      justifyContent: "center",

      width: "100%",

      maxWidth: "480px",

    }}

  >



    {/* NAVIGATION */}



    <div

      style={{

        display: "flex",

        alignItems: "center",

        justifyContent: "space-between",

        gap: viewportWidth < 768 ? "10px" : "18px",

        width: "100%",

      }}

    >



      {/* ACCUEIL */}



      <Link

        to="/"

        style={{

          ...navStyle,



          flex: 1,



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          gap: "6px",



          textDecoration: "none",



          background: "#FFFFFF",



          color: "#374151",



          height: viewportWidth < 768 ? "46px" : "50px",



          borderRadius: "16px",



          fontWeight: "700",



          fontSize: viewportWidth < 768 ? "14px" : "15px",



          boxShadow: "0 6px 16px rgba(0,0,0,.05)",



          border: "1px solid #EEF2F7",

        }}

      >



        <FaHome

          style={{

            fontSize: "17px",

          }}

        />



        Accueil



      </Link>



      {/* BOUTIQUE */}



      <Link

        to="/boutique"

        style={{

          ...navStyle,



          flex: 1,



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          gap: "6px",



          textDecoration: "none",



          background:

            "linear-gradient(135deg,var(--season-primary, #5B6CFF),var(--season-secondary, #7C4DFF))",



          color: "#FFFFFF",



          height: viewportWidth < 768 ? "46px" : "50px",



          borderRadius: "16px",



          fontWeight: "700",



          fontSize: viewportWidth < 768 ? "14px" : "15px",



          boxShadow:

            "0 10px 22px rgba(91,108,255,.28)",

        }}

      >



        <FaStore

          style={{

            fontSize: "17px",

          }}

        />



        Boutique



      </Link>



      {/* CONTACT */}



      <a

        href="https://wa.me/237694641329"

        style={{

          ...navStyle,



          flex: 1,



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          gap: "6px",



          textDecoration: "none",



          background: "#F0FDF4",



          color: "#16A34A",



          height: viewportWidth < 768 ? "46px" : "50px",



          borderRadius: "16px",



          fontWeight: "700",



          fontSize: viewportWidth < 768 ? "14px" : "15px",



          boxShadow:

            "0 6px 16px rgba(34,197,94,.12)",



          border: "1px solid #DCFCE7",

        }}

      >



        <FaWhatsapp

          style={{

            fontSize: "18px",

          }}

        />



        Contact



      </a>



    </div>



  </div>



</div>




{/* RECHERCHE BOUTIQUE — séparée du logo et du panier */}
{searchNotice && (
  <div
    role="alert"
    aria-live="assertive"
    style={{
      position: "fixed",
      top: "calc(env(safe-area-inset-top, 0px) + 16px)",
      left: "50%",
      transform: "translateX(-50%)",
      width: "min( calc(100vw - 32px), 480px )",
      boxSizing: "border-box",
      zIndex: 3000,
      display: "flex",
      alignItems: "center",
      gap: "11px",
      padding: "14px 16px",
      borderRadius: "16px",
      background: "#fff",
      color: "#7F1D1D",
      border: "1px solid #FECACA",
      boxShadow: "0 14px 35px rgba(127,29,29,.18)",
      fontSize: "13px",
      lineHeight: 1.5,
      fontWeight: 700,
      animation: "konanSearchNoticeIn .25s ease-out",
    }}
  >
    <span
      aria-hidden="true"
      style={{
        width: "30px",
        height: "30px",
        flex: "0 0 30px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "50%",
        background: "#FEE2E2",
        color: "#DC2626",
        fontSize: "17px",
        fontWeight: 900,
      }}
    >
      !
    </span>
    {searchNotice}
  </div>
)}
<form
  role="search"
  aria-label="Rechercher un produit dans la boutique"
  onSubmit={(e) => {
    e.preventDefault();
    const query = search.trim();

    if (!query) {
      setSearchNotice("Veuillez entrer le nom d’un article avant de recommencer votre recherche.");
      setSearchButtonState("idle");
      return;
    }

    if (searchButtonState !== "idle") return;

    setSearchNotice("");
    setSearchButtonState("loading");
    setIsSearchLoading(true);

    window.setTimeout(() => {
      setVisibleProductCount(12);
      setAppliedSearch(query);
      setIsSearchLoading(false);
      setSearchButtonState("success");
      window.setTimeout(() => setSearchButtonState("idle"), 1300);
    }, 650);
  }}
  style={{
    width: "100%",
    maxWidth: "760px",
    margin: viewportWidth < 768 ? "12px auto 24px" : "14px auto 30px",
    padding: viewportWidth < 768 ? "0 2px" : "0 8px",
    boxSizing: "border-box",
    position: "sticky",
    top: viewportWidth < 768
      ? "calc(env(safe-area-inset-top, 0px) + 64px)"
      : "calc(env(safe-area-inset-top, 0px) + 78px)",
    zIndex: 999,
    isolation: "isolate",
  }}
>
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: viewportWidth < 420 ? "8px" : "10px",
      width: "100%",
      padding: viewportWidth < 768 ? "7px" : "9px",
      borderRadius: "22px",
      background: "rgba(255,255,255,.96)",
      border: "1px solid rgba(91,108,255,.14)",
      boxShadow: "0 12px 30px rgba(31,41,55,.08)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      boxSizing: "border-box",
    }}
  >
    <div
      style={{
        position: "relative",
        flex: "1 1 auto",
        minWidth: 0,
      }}
    >
      <FaSearch
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "15px",
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--season-primary, #5B6CFF)",
          fontSize: "16px",
          pointerEvents: "none",
        }}
      />
      <input
        type="search"
        name="boutique-search"
        autoComplete="off"
        placeholder="Que recherchez-vous ?"
        aria-label="Nom du produit à rechercher"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{
          display: "block",
          width: "100%",
          minWidth: 0,
          height: viewportWidth < 768 ? "46px" : "50px",
          padding: "0 14px 0 43px",
          borderRadius: "15px",
          border: "1px solid #E8ECF5",
          outline: "none",
          background: "#F8FAFC",
          color: "#111827",
          fontSize: "16px",
          lineHeight: 1.3,
          fontWeight: 500,
          boxSizing: "border-box",
          WebkitAppearance: "none",
          appearance: "none",
          WebkitTextSizeAdjust: "100%",
          textSizeAdjust: "100%",
          touchAction: "manipulation",
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = "var(--season-primary, #5B6CFF)";
          e.currentTarget.style.boxShadow = "0 0 0 3px rgba(91,108,255,.10)";
          e.currentTarget.style.background = "#FFFFFF";
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = "#E8ECF5";
          e.currentTarget.style.boxShadow = "none";
          e.currentTarget.style.background = "#F8FAFC";
        }}
      />
    </div>

    <button
      type="submit"
      disabled={searchButtonState !== "idle"}
      aria-live="polite"
      aria-label={
        searchButtonState === "loading"
          ? "Recherche en cours"
          : searchButtonState === "success"
            ? "Recherche effectuée"
            : "Rechercher"
      }
      style={{
        flex: "0 0 auto",
        minWidth: viewportWidth < 380 ? "102px" : "116px",
        height: viewportWidth < 768 ? "46px" : "50px",
        padding: viewportWidth < 380 ? "0 11px" : "0 17px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
        border: "none",
        borderRadius: "15px",
        background: searchButtonState === "success"
          ? "linear-gradient(135deg,#16A34A,#15803D)"
          : "linear-gradient(135deg,var(--season-primary, #5B6CFF),var(--season-secondary, #7C4DFF))",
        color: "#FFFFFF",
        fontSize: viewportWidth < 380 ? "12px" : "13px",
        fontWeight: 800,
        whiteSpace: "nowrap",
        cursor: searchButtonState === "idle" ? "pointer" : "default",
        opacity: searchButtonState === "loading" ? .92 : 1,
        boxShadow: searchButtonState === "success"
          ? "0 8px 18px rgba(22,163,74,.24)"
          : "0 8px 18px rgba(91,108,255,.22)",
        transition: "background .55s ease, box-shadow .55s ease, opacity .45s ease, transform .55s ease",
      }}
    >
      {searchButtonState === "loading" ? (
        <>
          <span className="konan-search-dots" aria-hidden="true">
            <span /><span /><span />
          </span>
          Recherche
        </>
      ) : searchButtonState === "success" ? (
        <>
          <span aria-hidden="true">✓</span>
          Fait
        </>
      ) : (
        <>
          <FaSearch aria-hidden="true" />
          Rechercher
        </>
      )}
    </button>
  </div>

  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "10px",
      minHeight: "22px",
      padding: "5px 8px 0",
      color: "#6B7280",
      fontSize: "11px",
      fontWeight: 600,
    }}
  >
    <span>
      {appliedSearch.trim()
        ? `${filteredProducts.length} résultat(s) pour « ${appliedSearch} »`
        : "Tous vos articles seront authentiques"}
    </span>
    {(search || appliedSearch) && (
      <button
        type="button"
        onClick={() => {
          setSearch("");
          setAppliedSearch("");
          setVisibleProductCount(12);
          setIsSearchLoading(false);
        }}
        style={{
          border: "none",
          background: "transparent",
          color: "var(--season-primary, #5B6CFF)",
          fontSize: "11px",
          fontWeight: 800,
          cursor: "pointer",
          padding: "3px 0 3px 8px",
          whiteSpace: "nowrap",
        }}
      >
        Effacer
      </button>
    )}
  </div>
</form>


{/* HERO */}



<div

  style={{

    height: viewportWidth < 360 ? "175px" : viewportWidth < 480 ? "190px" : viewportWidth < 768 ? "220px" : viewportWidth < 900 ? "260px" : "320px",



    borderRadius: "24px",



    overflow: "hidden",



    position: "relative",



    marginBottom: viewportWidth < 768 ? "20px" : "35px",



    boxShadow:

      "0 18px 42px rgba(0,0,0,0.16)",



    background: "#111827",

  }}

>



  {/* SLIDES */}



  {heroSlides.map((slide, index) => (



    <div

      key={index}
      role="button"
      tabIndex={heroIndex === index ? 0 : -1}
      aria-label={`Voir le produit ${slide.title}`}
      onClick={() => {
        if (heroIndex === index && slide._id) navigate(`/product/${slide._id}`);
      }}
      onKeyDown={(e) => {
        if (heroIndex === index && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          if (slide._id) navigate(`/product/${slide._id}`);
        }
      }}



      style={{

        position: "absolute",



        inset: 0,



        backgroundImage:

          `url(${slide.image})`,



        backgroundSize: "cover",



        backgroundPosition: "center",



        opacity:

          heroIndex === index

            ? 1

            : 0,



        transition:

          "opacity 1.5s ease-in-out",



        transform: "scale(1.04)",
        pointerEvents: heroIndex === index ? "auto" : "none",
        cursor: heroIndex === index ? "pointer" : "default",

      }}

    >



      {/* OVERLAY */}



      <div

        style={{

          position: "absolute",



          inset: 0,



          background:

            "linear-gradient(to right,rgba(0,0,0,0.72),rgba(0,0,0,0.18))",

        }}

      />



      {/* CONTENT */}



      <div

        style={{

          position: "absolute",



          left:

            viewportWidth < 768

              ? "14px"

              : "38px",



          bottom:

            viewportWidth < 768

              ? "10px"

              : "28px",



          color: "white",



          zIndex: 2,

        }}

      >



        {/* BADGE */}



        <div

          style={{

            display: "flex",



            alignItems: "center",



            gap: "8px",



            width: "fit-content",



            padding: viewportWidth < 768 ? "4px 9px" : "6px 12px",



            borderRadius: "50px",



            background:

              "rgba(255,255,255,0.15)",



            backdropFilter:

              "blur(12px)",



            border:

              "1px solid rgba(255,255,255,0.15)",



            marginBottom: viewportWidth < 768 ? "8px" : "16px",



            fontSize: viewportWidth < 768 ? "9px" : "11px",



            fontWeight: "800",



            letterSpacing: "0.4px",

          }}

        >



          {slide.icon}



          {slide.badge}



        </div>



        {/* TITLE */}



        <h1

          style={{

            margin: 0,



            fontSize:

              viewportWidth < 380

                ? "16px"
                : viewportWidth < 768
                  ? "18px"
                  : "40px",



            fontWeight: "900",



            lineHeight: 1.05,



            letterSpacing: "-1px",

          }}

        >

          {slide.title}

        </h1>



        {/* SUBTITLE */}



        <p

          style={{

            marginTop: viewportWidth < 768 ? "6px" : "14px",



            fontSize:

              viewportWidth < 768

                ? "10px"

                : "16px",



            color:

              "rgba(255,255,255,0.92)",



            maxWidth: viewportWidth < 768 ? "min(90%, 420px)" : "520px",



            lineHeight: viewportWidth < 768 ? "16px" : "22px",



            fontWeight: "500",

          }}

        >

          {slide.subtitle}

        </p>



        {/* BUTTONS */}



        <div

          style={{

            display: "flex",



            gap: viewportWidth < 768 ? "8px" : "14px",



            marginTop: viewportWidth < 768 ? "10px" : "20px",



            flexWrap: "wrap",

          }}

        >



          <button

          onClick={(e) => {
            e.stopPropagation();
            navigate(`/product/${slide._id}`);
          }}

            style={{

              padding:

                viewportWidth < 768

                  ? "8px 12px"

                  : "14px 24px",



              border: "none",



              borderRadius: "18px",



              background:

                "linear-gradient(135deg,var(--season-primary, #5b6cff),var(--season-secondary, #7c4dff))",



              color: "white",



              fontWeight: "800",



              cursor: "pointer",



              display: "flex",



              alignItems: "center",



              gap: "10px",



              fontSize: viewportWidth < 768 ? "11px" : "14px",



              boxShadow:

                "0 12px 25px rgba(91,108,255,0.35)",

            }}

          >



            <FaFire />



            Voir les offres



          </button>



          <button

          onClick={(e) => {
            e.stopPropagation();
            navigate(`/product/${slide._id}`);
          }}

            style={{

              padding:

                viewportWidth < 768

                  ? "8px 12px"

                  : "14px 24px",



              borderRadius: "18px",



              border:

                "1px solid rgba(255,255,255,0.18)",



              background:

                "rgba(255,255,255,0.10)",



              color: "white",



              backdropFilter:

                "blur(10px)",



              fontWeight: "700",



              cursor: "pointer",



              display: "flex",



              alignItems: "center",



              gap: "10px",



              fontSize: viewportWidth < 768 ? "11px" : "14px",

            }}

          >



            <FaShoppingBag />



            Explorer



          </button>



        </div>



      </div>



    </div>



  ))}

  {isLoadingProducts && heroSlides.length === 0 && (
    <div role="status" aria-live="polite" style={{
      position: "absolute", inset: 0, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: "12px", color: "#fff",
      background: "linear-gradient(135deg,#111827,#27346b)", zIndex: 5,
    }}>
      <div className="konan-boutique-spinner" />
      <span style={{ fontSize: "13px", fontWeight: 700 }}>Préparation de vos offres...</span>
    </div>
  )}

  {/* INDICATORS */}



  <div

    style={{

      position: "absolute",



      bottom: viewportWidth < 768 ? "10px" : "20px",



      right: viewportWidth < 768 ? "12px" : "20px",



      display: "flex",



      gap: "8px",



      zIndex: 10,

    }}

  >



    {heroSlides.map((_, index) => (



      <div

        key={index}



        style={{

          width:

            heroIndex === index

              ? (viewportWidth < 768 ? "22px" : "30px")

              : (viewportWidth < 768 ? "7px" : "10px"),



          height: viewportWidth < 768 ? "7px" : "10px",



          borderRadius: "50px",



          background:



            heroIndex === index



              ? "white"



              : "rgba(255,255,255,0.35)",



          transition: "0.35s",

        }}

      />



    ))}



  </div>



</div>



{cart.length > 0 && (



<>



{/* =========================

   PANIER PREMIUM MODERNE

========================= */}



<div
  id="section-mon-panier"

  onMouseEnter={(e) => {



    e.currentTarget.style.transform =

      "translateY(-3px)";



    e.currentTarget.style.boxShadow =

      "0 25px 60px rgba(91,108,255,0.12)";



  }}



  onMouseLeave={(e) => {



    e.currentTarget.style.transform =

      "translateY(0px)";



    e.currentTarget.style.boxShadow =

      "0 12px 35px rgba(0,0,0,0.06)";



  }}



  style={{

    background:

      "linear-gradient(135deg,#ffffff,#f8fbff)",



    padding:

viewportWidth < 768

? "14px"

: "24px",



borderRadius:

viewportWidth < 768

? "20px"

: "30px",



marginBottom:

viewportWidth < 768

? "18px"

: "35px",



    boxShadow:

      "0 12px 35px rgba(0,0,0,0.06)",



    border:

      "1px solid #edf2ff",



    position: "relative",

    scrollMarginTop: "110px",


    overflow: "hidden",



    transition: "0.35s",

  }}

>



  {/* BACKGROUND GLOW */}



  <div

    style={{

      position: "absolute",



      top: "-120px",



      right: "-120px",



      width: "260px",



      height: "260px",



      borderRadius: "50%",



      background:

        "rgba(91,108,255,0.08)",



      filter: "blur(60px)",

    }}

  />



  {/* TOP LINE */}



  <div

    style={{

      position: "absolute",



      top: 0,



      left: 0,



      width: "100%",



      height: "5px",



      background:

        "linear-gradient(90deg,#5b6cff,#7c4dff,#9333ea)",

    }}

  />



  {/* HEADER */}



  <div

    style={{

      display: "flex",



      justifyContent:

        "space-between",



      alignItems: "center",



      flexWrap: "wrap",



      gap: "15px",



      position: "relative",



      zIndex: 2,

    }}

  >



    {/* LEFT */}



    <div

      style={{

        display: "flex",



        alignItems: "center",



        gap: "14px",

      }}

    >



      {/* ICON */}



      <div

        style={{

          width:

            viewportWidth < 768

              ? "50px"

              : "56px",



          height:

            viewportWidth < 768

              ? "50px"

              : "56px",



          borderRadius: "18px",



          background:

            "linear-gradient(135deg,var(--season-primary, #5b6cff),var(--season-secondary, #7c4dff))",



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          boxShadow:

            "0 12px 25px rgba(91,108,255,0.25)",

        }}

      >



        <FaShoppingCart

          style={{

            color: "white",



            fontSize:

              viewportWidth < 768

                ? "20px"

                : "24px",

          }}

        />



      </div>



      {/* TEXT */}



      <div>



        <h2

          style={{

            margin: 0,



            fontSize:

              viewportWidth < 768

                ? "23px"

                : "28px",



            fontWeight: "900",



            color: "#111827",



            letterSpacing: "-0.5px",

          }}

        >

          Mon Panier

        </h2>



        <p

          style={{

            margin: 0,



            marginTop: "4px",



            color: "#6b7280",



            fontSize: "13px",



            fontWeight: "500",

          }}

        >

          🛍️ Vos produits sélectionnés avec livraison premium

        </p>



      </div>



    </div>



    {/* BADGES */}



    <div

      style={{

        display: "flex",



        alignItems: "center",



        gap: "10px",



        flexWrap: "wrap",

      }}

    >







      <div

        style={{

          background:

            "linear-gradient(135deg,#eef2ff,#f5f3ff)",



          color: "var(--season-primary, #5b6cff)",



          padding: "12px 16px",



          borderRadius: "16px",



          fontWeight: "800",



          fontSize: "13px",



          display: "flex",



          alignItems: "center",



          gap: "8px",



          border:

            "1px solid #dbeafe",



          boxShadow:

            "0 4px 12px rgba(91,108,255,0.10)",

        }}

      >



        <FaBoxOpen />



        {cart.length} article(s)



      </div>



      {/* TOTAL */}



      <div

        style={{

          background:

            "linear-gradient(135deg,#111827,#374151)",



          color: "white",



          padding: "12px 16px",



          borderRadius: "16px",



          fontWeight: "800",



          fontSize: "13px",



          display: "flex",



          alignItems: "center",



          gap: "8px",



          boxShadow:

            "0 10px 20px rgba(0,0,0,0.15)",

        }}

      >



        <FaWallet />



        {total} FCFA



      </div>



    </div>



  </div>



  {/* LIVRAISON */}



  <div

    style={{

      marginTop: "22px",



      background:

        "linear-gradient(135deg,#f8faff,#eef2ff)",



      padding: "18px",



      borderRadius: "22px",



      border:

        "1px solid #dbeafe",

    }}

  >



    <div

      style={{

        display: "flex",



        justifyContent:

          "space-between",



        alignItems: "center",



        marginBottom: "12px",



        flexWrap: "wrap",



        gap: "10px",

      }}

    >



      <div

        style={{

          display: "flex",



          alignItems: "center",



          gap: "10px",

        }}

      >



        <FaTruck

          style={{

            color: "var(--season-primary, #5b6cff)",



            fontSize: "18px",

          }}

        />



        <span

          style={{

            fontWeight: "700",



            color: "#374151",



            fontSize: "13px",

          }}

        >

          Livraison offerte dès 50 000 FCFA

        </span>



      </div>



      <span

        style={{

          fontWeight: "800",



          color: "var(--season-primary, #5b6cff)",



          fontSize: "13px",

        }}

      >

        {Math.min(

          Math.floor((total / 50000) * 100),

          100

        )}%

      </span>



    </div>



    {/* BAR */}



    <div

      style={{

        width: "100%",



        height: "10px",



        background: "#dbeafe",



        borderRadius: "999px",



        overflow: "hidden",

      }}

    >



      <div

        style={{

          width: `${Math.min(

            (total / 50000) * 100,

            100

          )}%`,



          height: "100%",



          borderRadius: "999px",



          background:

            "linear-gradient(90deg,#5b6cff,#7c4dff,#9333ea)",



          transition: "0.4s",



          boxShadow:

            "0 0 25px rgba(91,108,255,0.35)",

        }}

      />



    </div>



    <p

      style={{

        margin: 0,



        marginTop: "12px",



        fontSize: "13px",



        color: "#6b7280",



        fontWeight: "600",

      }}

    >



      {total >= 50000



        ? "🎉 Livraison offerte débloquée"



        : `🛒 Ajoutez encore ${

            50000 - total

          } FCFA pour débloquer la livraison offerte`}



    </p>



  </div>







{cart.map((item, index) => (



  <div

    key={index}



    onMouseEnter={(e) => {



      e.currentTarget.style.transform =

        "translateY(-3px)";



      e.currentTarget.style.boxShadow =

        "0 15px 30px rgba(0,0,0,0.07)";



    }}



    onMouseLeave={(e) => {



      e.currentTarget.style.transform =

        "translateY(0px)";



      e.currentTarget.style.boxShadow =

        "none";



    }}



    style={{

      marginTop:

viewportWidth < 768

? "12px"

: "20px",



      background: "white",



      borderRadius: "24px",



      padding:

        viewportWidth < 768

          ? "10px"

          : "18px",



      display: "flex",



      alignItems: "center",



      gap:

        viewportWidth < 768

          ? "12px"

          : "18px",



      border:

        "1px solid #eef2ff",



      transition: "0.3s",

    }}

  >



  {/* IMAGE */}



  <div

  style={{

    width: viewportWidth < 768 ? "120px" : "170px",



    height: viewportWidth < 768 ? "120px" : "170px",



    flexShrink: 0,



    overflow: "hidden",



    borderRadius: "18px",



    background: "#f3f4f6",

  }}

>



    <img

  src={item.image}

   alt=""

  style={{

    width: "100%",

    height: "100%",

    objectFit: "cover",

    objectPosition: "center",

    display: "block",

    borderRadius: "18px",

  }}

/>



  </div>



    {/* CONTENT */}



    <div

      style={{

        flex: 1,

      }}

    >



      <h4

        style={{

          margin: 0,



          fontSize:

            viewportWidth < 768

              ? "15px"

              : "17px",



          fontWeight: "800",



          color: "#111827",

        }}

      >

        {item.name}

      </h4>



      <p

        style={{

          marginTop: "6px",



          marginBottom: "12px",



          color: "#6b7280",



          fontSize: "13px",

        }}

      >

        💎 {Number(item.price)} FCFA × {item.quantity}

      </p>



      {/* QUANTITY */}



      <div

        style={{

          display: "flex",



          alignItems: "center",



          gap: "10px",

        }}

      >



        <button

          onClick={() =>

            decreaseQty(index)

          }



          style={{

            width: "34px",



            height: "34px",



            borderRadius: "12px",



            border: "none",



            background:

              "linear-gradient(135deg,#111827,#374151)",



            color: "white",



            cursor: "pointer",



            fontWeight: "900",

          }}

        >

          −

        </button>



        <span

          style={{

            fontWeight: "800",



            minWidth: "20px",



            textAlign: "center",



            color: "#111827",

          }}

        >

          {item.quantity}

        </span>



        <button

          onClick={() =>

            increaseQty(index)

          }



          style={{

            width: "34px",



            height: "34px",



            borderRadius: "12px",



            border: "none",



            background:

              "linear-gradient(135deg,var(--season-primary, #5b6cff),var(--season-secondary, #7c4dff))",



            color: "white",



            cursor: "pointer",



            fontWeight: "900",

          }}

        >

          +

        </button>



      </div>



    </div>



    {/* RIGHT */}



    <div

      style={{

        display: "flex",



        flexDirection: "column",



        alignItems: "flex-end",



        gap: "12px",

      }}

    >



      <button

        onClick={() =>

          removeFromCart(index)

        }



        style={{

          width: "36px",



          height: "36px",



          borderRadius: "12px",



          border: "none",



          background:

            "linear-gradient(135deg,#ef4444,#dc2626)",



          color: "white",



          cursor: "pointer",



          fontWeight: "900",



          boxShadow:

            "0 10px 20px rgba(239,68,68,0.18)",

        }}

      >

        ✕

      </button>



      <strong

        style={{

          fontSize:

            viewportWidth < 768

              ? "15px"

              : "18px",



          color: "#111827",

        }}

      >

        {item.price * item.quantity} FCFA

      </strong>



    </div>



  </div>



))}



  {/* FOOTER */}



  <div

    style={{

      marginTop: "28px",



      paddingTop: "24px",



      borderTop:

        "1px solid #eef2ff",



      display: "flex",



      justifyContent:

        "space-between",



      alignItems: "center",



      flexWrap: "wrap",



      gap: "18px",

    }}

  >



    {/* TOTAL */}



    <div>



      <p

        style={{

          margin: 0,



          color: "#6b7280",



          fontSize: "13px",



          fontWeight: "600",

        }}

      >

        💳 Total de votre commande

      </p>



      <h1

        style={{

          margin: 0,



          marginTop: "5px",



          fontSize:

            viewportWidth < 768

              ? "24px"

              : "36px",



          color: "#111827",



          fontWeight: "900",

        }}

      >

        {total} FCFA

      </h1>



    </div>



    {/* BTN */}



    <Link

  to="/checkout"



  onClick={() => {



    playSound();



    writeSafeJSON(`checkoutCart_${getClientStorageId()}`, normalizeCart(cart));



  }}





      style={{

        width:

          viewportWidth < 768

            ? "100%"

            : "320px",



        textDecoration: "none",

      }}

    >



      <button

        onMouseEnter={(e) => {



          e.currentTarget.style.transform =

            "translateY(-3px) scale(1.02)";



          e.currentTarget.style.boxShadow =

            "0 20px 35px rgba(91,108,255,0.30)";



        }}



        onMouseLeave={(e) => {



          e.currentTarget.style.transform =

            "translateY(0px) scale(1)";



          e.currentTarget.style.boxShadow =

            "0 12px 25px rgba(91,108,255,0.18)";



        }}



        style={{

          width: "100%",



          padding:

viewportWidth < 768

? "15px"

: "18px",



          border: "none",



          borderRadius: "20px",



          background:

            "linear-gradient(135deg,var(--season-primary, #5b6cff),var(--season-secondary, #7c4dff),var(--season-decoration, #9333ea))",



          color: "white",



          cursor: "pointer",



          fontWeight: "900",



          fontSize:

viewportWidth < 768

? "14px"

: "15px",



          display: "flex",



          alignItems: "center",



          justifyContent: "center",



          gap: "12px",



          transition: "0.35s",



          boxShadow:

            "0 12px 25px rgba(91,108,255,0.18)",

        }}

      >



        <FaCreditCard />



        Commander maintenant



      </button>



    </Link>



  </div>



</div>



</>

)}



   {/* SHOP */}



      <div

  style={{

    display: "flex",

    flexDirection: "column",

    gap: "8px",

    width: "100%",

  }}

>



{/* SIDEBAR CATÉGORIES AUTO */}



<div

  style={{

    marginBottom: "12px",



    overflow: "hidden",



    position: "relative",

  }}

>



  {/* TITRE */}



  <h3

    style={{

      marginBottom: "12px",



      display: "flex",



      alignItems: "center",



      gap: "10px",



      fontSize:

        viewportWidth < 768

          ? "20px"

          : "23px",



      fontWeight: "900",



      color: "#111827",

    }}

  >

    <FaTags

      style={{

        color: "var(--season-primary, #5b6cff)",

      }}

    />



    Catégories



  </h3>



  {/* SLIDER */}



  <div

  className="categoriesContainer"



  onWheel={(e)=>{

      e.currentTarget.scrollLeft += e.deltaY;

  }}



  style={{

      width:"100%",

  }}

>



<div

translate="no"

className="categoriesSlider"

>



      {[

  "Tous",

  "T-shirts",

  "Chemises",

  "Blouses",

  "Polos",

  "Débardeurs",

  "Pulls",

  "Gilets",

  "Sweats",

  "Hoodies",

  "Vestes",

  "Blousons",

  "Manteaux",

  "Costumes",

  "Blazers",

  "Robes",

  "Jupes",

  "Pantalons",

  "Jeans",

  "Leggings",

  "Shorts",

  "Combinaisons",

  "Pyjamas",

  "Sous-vêtements",

  "Lingerie",

  "Chaussettes",

  "Maillots de bain",

  "Vêtements de sport",

  "Tenues de yoga",

  "Mode homme",

  "Mode femme",

  "Mode enfant",

  "Mode bébé",

  "Chaussures",

  "Baskets",

  "Chaussures de ville",

  "Bottes",

  "Bottines",

  "Sandales",

  "Mocassins",

  "Escarpins",

  "Ballerines",

  "Claquettes",

  "Sacs à main",

  "Sacs à dos",

  "Sacs de voyage",

  "Valises",

  "Portefeuilles",

  "Ceintures",

  "Montres",

  "Bijoux",

  "Lunettes",

  "Casquettes",

  "Chapeaux",

  "Écharpes",

  "Foulards",

  "Gants",

  "Accessoires",

  "Accessoires de mode",

  "Luxe",

  "Nouveautés",

  "Promotions",



  // duplication pour boucle fluide

  "Tous",

  "T-shirts",

  "Chemises",

  "Blouses",

  "Polos",

  "Débardeurs",

  "Pulls",

  "Gilets",

  "Sweats",

  "Hoodies",

  "Vestes",

  "Blousons",

  "Manteaux",

  "Costumes",

  "Blazers",

  "Robes",

  "Jupes",

  "Pantalons",

  "Jeans",

  "Leggings",

  "Shorts",

  "Combinaisons",

  "Pyjamas",

  "Sous-vêtements",

  "Lingerie",

  "Chaussettes",

  "Maillots de bain",

  "Vêtements de sport",

  "Tenues de yoga",

  "Mode homme",

  "Mode femme",

  "Mode enfant",

  "Mode bébé",

  "Chaussures",

  "Baskets",

  "Chaussures de ville",

  "Bottes",

  "Bottines",

  "Sandales",

  "Mocassins",

  "Escarpins",

  "Ballerines",

  "Claquettes",

  "Sacs à main",

  "Sacs à dos",

  "Sacs de voyage",

  "Valises",

  "Portefeuilles",

  "Ceintures",

  "Montres",

  "Bijoux",

  "Lunettes",

  "Casquettes",

  "Chapeaux",

  "Écharpes",

  "Foulards",

  "Gants",

  "Accessoires",

  "Accessoires de mode",

  "Luxe",

  "Nouveautés",

  "Promotions",

].map((cat, index) => (



        <div

          key={index}



          onClick={() =>

            setSelectedCategory(cat)

          }



          style={{

  flexShrink: 0,



  display: "flex",

  alignItems: "center",

  justifyContent: "center",



  gap: "6px",



  whiteSpace: "nowrap",



  padding:

    viewportWidth < 768

      ? "8px 14px"

      : "10px 18px",



  borderRadius: "30px",



  cursor: "pointer",



  background:

    selectedCategory === cat

      ? "var(--season-primary, #4B2E83)"

      : "#fff",



  color:

    selectedCategory === cat

      ? "#fff"

      : "#374151",



  fontWeight: "600",



  fontSize:

    viewportWidth < 768

      ? "12px"

      : "13px",



  border: "1px solid #ECECEC",



  boxShadow:

    selectedCategory === cat

      ? "0 6px 18px rgba(75,46,131,.18)"

      : "0 2px 8px rgba(0,0,0,.05)",



  transition: ".25s"

}}

        >



          <span>{cat}</span>



          <FaChevronRight

  style={{

    fontSize: "10px",

    opacity: 0.5,

  }}

/>



        </div>



      ))}



    </div>



  </div>



</div>



       {/* PRODUITS */}

<div
  style={{
    marginTop: "2px",
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    width: "100%",
    minWidth: 0,
  }}
>
  {isLoadingProducts || isSearchLoading ? (
    <div role="status" aria-live="polite" aria-label="Chargement des produits">
      <div className="konan-products-horizontal-row">
        {Array.from({ length: viewportWidth < 768 ? 4 : 6 }).map((_, index) => (
          <div className="konan-product-link" key={`boutique-initial-skeleton-${index}`}>
            <BoutiqueProductSkeleton />
          </div>
        ))}
      </div>
      <p style={{ margin: "4px 8px 0", color: "#6b7280", fontSize: "12px", fontWeight: 600 }}>
        {isSearchLoading ? "Recherche de vos articles..." : "Chargement de nos produits..."}
      </p>
    </div>
  ) : displayedProducts.length === 0 ? (
    products.length > 0 &&
    selectedCategory !== "Tous" &&
    !appliedSearch.trim() &&
    !selectedBrand ? (
      <div
        role="status"
        aria-live="polite"
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: viewportWidth < 600 ? "28px 16px" : "42px 28px",
          textAlign: "center",
          background: "linear-gradient(145deg,#ffffff,#f8faff)",
          borderRadius: "24px",
          color: "#374151",
          border: "1px solid #e3e9ff",
          boxShadow: "0 14px 35px rgba(30,41,59,.07)",
        }}
      >
        <div style={{
          width: "68px",
          height: "68px",
          margin: "0 auto 18px",
          borderRadius: "22px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg,#fff7ed,#ffedd5)",
          color: "#ea580c",
          fontSize: "30px",
          boxShadow: "0 8px 20px rgba(234,88,12,.10)",
        }}>
          <FaBoxOpen />
        </div>

        <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 12px",
          borderRadius: "30px",
          background: "#fff7ed",
          color: "#c2410c",
          fontSize: "11px",
          fontWeight: "800",
          letterSpacing: ".4px",
          textTransform: "uppercase",
          marginBottom: "12px",
        }}>
          Stock temporairement épuisé
        </span>

        <h3 style={{
          margin: "0 0 10px",
          color: "#111827",
          fontSize: viewportWidth < 600 ? "19px" : "23px",
          fontWeight: "900",
          lineHeight: 1.3,
        }}>
          La catégorie « {selectedCategory} » revient bientôt !
        </h3>

        <p style={{
          maxWidth: "560px",
          margin: "0 auto 16px",
          color: "#6b7280",
          fontSize: "14px",
          lineHeight: 1.7,
        }}>
          Tous les articles de cette catégorie sont momentanément indisponibles.
          Notre équipe travaille à leur réapprovisionnement afin de vous proposer
          à nouveau vos articles préférés.
        </p>

        <div style={{
          display: "inline-flex",
          flexDirection: "column",
          gap: "5px",
          padding: "12px 18px",
          marginBottom: "20px",
          borderRadius: "14px",
          background: "#f8fafc",
          border: "1px solid #e5e7eb",
        }}>
          <span style={{ color: "#6b7280", fontSize: "11px", fontWeight: "700" }}>
            DATE DE RÉAPPROVISIONNEMENT
          </span>
          <strong style={{ color: "#27346b", fontSize: "14px" }}>
            À confirmer auprès de notre service client
          </strong>
        </div>

        <p style={{
          margin: "0 auto 16px",
          color: "#6b7280",
          fontSize: "13px",
          lineHeight: 1.6,
        }}>
          Contactez-nous pour connaître la prochaine disponibilité ou être informé
          dès le retour des articles.
        </p>

        <a
          href={`https://wa.me/237694641329?text=${encodeURIComponent(
            `Bonjour KONAN SHOPPING, je souhaite connaître la date de réapprovisionnement de la catégorie : ${selectedCategory}.`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "9px",
            width: viewportWidth < 480 ? "100%" : "auto",
            maxWidth: "100%",
            boxSizing: "border-box",
            padding: "13px 20px",
            borderRadius: "14px",
            background: "linear-gradient(135deg,#16a34a,#15803d)",
            color: "#fff",
            textDecoration: "none",
            fontSize: "14px",
            fontWeight: "800",
            boxShadow: "0 9px 20px rgba(22,163,74,.20)",
          }}
        >
          <FaWhatsapp style={{ fontSize: "19px" }} />
          Contacter le service client
        </a>
      </div>
    ) : (
      <div style={{
        padding: "35px 18px", textAlign: "center", background: "#fff",
        borderRadius: "20px", color: "#6b7280", border: "1px solid #eef2ff",
      }}>
        Aucun produit ne correspond à votre recherche.
      </div>
    )
  ) : (
    productRows.map((row, rowIndex) => (
      <div key={`product-row-${rowIndex}`} className="konan-products-horizontal-row">
        {row.map((product) => (



  <Link

    key={product._id}

    className="konan-product-link"

    to={`/product/${product._id}`}



    style={{

      textDecoration: "none",

      color: "inherit",

    }}

  >



    <div
      className="konan-product-card"
      onClick={() => {
        playSound();

      }}



      onMouseEnter={(e) => {

  e.currentTarget.style.transform = "translateY(-8px)";

  e.currentTarget.querySelector("img").style.transform = "scale(1.06)";

}}



onMouseLeave={(e) => {

  e.currentTarget.style.transform = "translateY(0)";

  e.currentTarget.querySelector("img").style.transform = "scale(1)";

}}



     style={{

  background: "white",



  borderRadius: "18px",



  padding:

  viewportWidth < 768

    ? "10px"

    : "16px",



  transition: "0.35s",



  cursor: "pointer",



  position: "relative",



  overflow: "hidden",



  width: "100%",

boxSizing: "border-box",



  border:

    "1px solid #eef2ff",



  boxShadow:

    "0 10px 25px rgba(0,0,0,0.05)",



  display: "flex",



  flexDirection: "column",



height: "100%",

  minHeight: viewportWidth < 768 ? "390px" : "450px",

}}

    >



      <div
        className="konan-product-fav"
        role="button"
        tabIndex={0}
        aria-label={
          wishlist.some((item) => item._id === product._id)
            ? `Retirer ${product.name} des favoris`
            : `Ajouter ${product.name} aux favoris`
        }
        aria-pressed={wishlist.some((item) => item._id === product._id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product);
          }
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleWishlist(product);
        }}
        style={{
          position: "absolute",
          top: "12px",
          right: "12px",
          zIndex: 5,
          width: "46px",
          height: "46px",
          padding: 0,
          borderRadius: "50%",
          border: "1px solid rgba(226,232,240,.95)",
          background: "rgba(255,255,255,.96)",
          boxShadow: "0 6px 18px rgba(15,23,42,.16)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "22px",
          cursor: "pointer",
          WebkitTapHighlightColor: "transparent",
          touchAction: "manipulation",
        }}
      >
        {wishlist.some((item) => item._id === product._id)
          ? <FaHeart color="#2563eb" />
          : <FaHeart color="#9ca3af" />}
      </div>



  <div
  className="konan-product-image"
  style={{
    width: "100%",



    height:

      viewportWidth < 768

        ? "180px"

        : "240px",



    background: "#f8f8fb",



    borderRadius: "18px",



    overflow: "hidden",



    display: "flex",



    alignItems: "center",



    justifyContent: "center",

  }}

>

  <img

    src={product.image}
    loading="lazy"
    decoding="async"
     alt=""

    style={{

      width: "100%",



      height: "100%",



      objectFit: "cover",



      objectPosition: "center",



      display: "block",
      padding: 0,
      boxSizing: "border-box",



      transition: ".35s",

    }}

  />

</div>



              <div

                style={{
                  marginTop: "10px",
                  width: "100%",
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  flex: "1 1 auto",
                }}

              >



                <h3
                className="konan-product-name"
                style={{

  marginTop: "8px",



  marginBottom: "5px",



  fontSize: "17px",



  fontWeight: "700",



  color: "#111827",

}}

                >

                {product.name}

                </h3>



<div

  style={{

    display: "flex",



    alignItems: "center",



    gap: "5px",



    marginTop: "8px",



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

    fontSize: "11px",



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



    fontSize: "12px",



    fontWeight: "800",



    marginLeft: "4px",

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



    fontWeight: "600",

  }}

>



(



{product.reviews?.length || 0}



avis )



</span>



</div>





                <h2
                className="konan-product-price"

                style={{

  marginTop: "10px",



  marginBottom: "15px",



  fontSize: "24px",



  fontWeight: "900",



  color: "#111827",

}}

                >

                {product.price} FCFA

                </h2>



                <div
                  className="konan-product-actions"

                  style={{
                    display: "flex",
                    alignItems: "stretch",
                    gap: "8px",
                    marginTop: "auto",
                    paddingTop: "10px",
                    width: "100%",
                    minWidth: 0,
                  }}

                >



      <button

  onClick={(e) => {



  e.preventDefault();



  e.stopPropagation();



  playSound();



  addToCart(product);



}}



  onMouseEnter={(e) => {



    e.currentTarget.style.transform =

      "translateY(-3px) scale(1.03)";



    e.currentTarget.style.boxShadow =

      "0 10px 20px rgba(91,108,255,0.25)";



    e.currentTarget.style.background = addFeedbackProductId === product._id
      ? "linear-gradient(135deg,#22C55E,#15803D)"
      : "#f8faff";



  }}



  onMouseLeave={(e) => {



    e.currentTarget.style.transform =

      "translateY(0px) scale(1)";



    e.currentTarget.style.boxShadow =

      "none";



    e.currentTarget.style.background = addFeedbackProductId === product._id
      ? "linear-gradient(135deg,#22C55E,#15803D)"
      : "white";



  }}



  style={{

    flex: 1,



    padding: viewportWidth < 768 ? "10px" : "12px",



fontSize:

  viewportWidth < 768

    ? "12px"

    : "13px",



    borderRadius: "16px",



    border: addFeedbackProductId === product._id ? "1px solid #16A34A" : "1px solid #e5e7eb",



    background: addFeedbackProductId === product._id
      ? "linear-gradient(135deg,#22C55E,#15803D)"
      : "white",



    color: addFeedbackProductId === product._id ? "#FFFFFF" : "#111827",



    cursor: "pointer",



    fontWeight: "700",





    display: "flex",



    alignItems: "center",



    justifyContent: "center",



    gap: "8px",



    transition: "background 650ms ease, color 650ms ease, border-color 650ms ease, box-shadow 650ms ease, transform 650ms ease",

    boxShadow: addFeedbackProductId === product._id
      ? "0 8px 20px rgba(22,163,74,.24)"
      : "none",

  }}

>



  {addFeedbackProductId === product._id ? <span aria-hidden="true">✓</span> : <FaShoppingCart />}



  {addFeedbackProductId === product._id ? "Ajouté" : "Ajouter"}



</button>



<button



  onClick={(e) => {



    e.preventDefault();

    e.stopPropagation();



    playSound();



    const clientId = getClientStorageId();
    const currentCart = normalizeCart(readSafeArray(`cart_${clientId}`));
    const existing = currentCart.find((item) => item._id === product._id);
    const nextCart = existing
      ? currentCart.map((item) => item._id === product._id
          ? { ...item, quantity: Math.min(99, (Number(item.quantity) || 1) + 1) }
          : item)
      : normalizeCart([...currentCart, { ...product, quantity: 1 }]);

    writeSafeJSON(`cart_${clientId}`, nextCart);
    writeSafeJSON(`checkoutCart_${clientId}`, nextCart);
    setCart(nextCart);
    window.dispatchEvent(new Event("cartUpdated"));
    navigate("/checkout");



  }}



  style={{

    width: "100%",

    padding:

      viewportWidth < 768

        ? "10px"

        : "12px",



    fontSize:

      viewportWidth < 768

        ? "12px"

        : "13px",



    flex: 1,



    borderRadius: "16px",



    border: "none",



    background:

      "linear-gradient(135deg,#111827,#374151)",



    color: "white",



    cursor: "pointer",



    fontWeight: "800",



    display: "flex",



    alignItems: "center",



    justifyContent: "center",



    gap: "8px",



    transition: "0.3s",



    boxShadow:

      "0 6px 15px rgba(0,0,0,0.15)",

  }}

>



  <FaBolt />



  Acheter



</button>

                </div>



              </div>



            </div>



  </Link>
        ))}
      </div>
    ))
  )}
  {!isLoadingProducts && !isSearchLoading && displayedProducts.length > visibleProductCount && (
    <>
      {isLoadingMoreSkeletons && (
        <div className="konan-products-horizontal-row" role="status" aria-label="Chargement de produits supplémentaires">
          {Array.from({ length: Math.min(8, displayedProducts.length - visibleProductCount) }).map((_, index) => (
            <div className="konan-product-link" key={`boutique-more-skeleton-${visibleProductCount}-${index}`}>
              <BoutiqueProductSkeleton />
            </div>
          ))}
        </div>
      )}
      <div id="konan-boutique-load-more-sentinel" aria-hidden="true" style={{ width: "100%", height: "2px" }} />
    </>
  )}
      </div>
      </div>
      {/* POPUP */}



      {selectedProduct && (



        <div

          onClick={() =>

            setSelectedProduct(null)

          }

          style={{

            position: "fixed",

            top: 0,

            left: 0,

            width: "100%",

            height: "100%",

            background:

              "rgba(0,0,0,0.6)",

            display: "flex",

            justifyContent: "center",

            alignItems: "center",

            zIndex: 999,

          }}

        >



          <div

            onClick={(e) =>

              e.stopPropagation()

            }

            style={{

              width: "min(1000px, calc(100vw - 24px))",
              maxHeight: "90dvh",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
              boxSizing: "border-box",
              background: "white",
              borderRadius: viewportWidth < 600 ? "18px" : "30px",
              padding: viewportWidth < 600 ? "16px" : viewportWidth < 900 ? "24px" : "40px",

            }}

          >



            <div

              style={{

                display: "flex",
                flexDirection: viewportWidth < 768 ? "column" : "row",
                gap: viewportWidth < 600 ? "16px" : "40px",

              }}

            >



              <img

                src={selectedProduct.image}

                 alt=""

                style={{

                  width: viewportWidth < 768 ? "100%" : "min(400px, 42%)",
                  maxWidth: "100%",
                  height: viewportWidth < 600 ? "min(72vw, 320px)" : viewportWidth < 900 ? "320px" : "400px",
                  objectFit: "cover",
                  borderRadius: "20px",

                }}

              />



               {selectedProduct.video && (



                <video

                    controls

                    autoPlay

                    muted

                    loop

                    style={{

                    width: "100%",

                    marginTop: "20px",

                    borderRadius: "20px",

                    }}

                >



                    <source

                    src={selectedProduct.video}

                    type="video/mp4"

                    />



                </video>



                )}



              <div

                style={{

                  flex: 1,

                }}

              >



                <h1>

                  {selectedProduct.name}

                </h1>



                <h2

                  style={{

                    marginTop: "20px",

                    fontSize: "40px",

                  }}

                >

                  {selectedProduct.price} FCFA

                </h2>



                <p

                  style={{

                    marginTop: "20px",

                    color: "#666",

                    lineHeight: "30px",

                  }}

                >

                  Produit premium de haute qualité disponible chez KONAN SHOPPING CAMEROUN.

                </p>



                <div

                  style={{

                    display: "flex",

                    gap: "15px",

                    marginTop: "30px",

                  }}

                >



                  <button

                   onClick={() => {

                    playSound();

                    addToCart(selectedProduct);

                    }}

                    style={{

                      flex: 1,

                      padding: "18px",

                      borderRadius: "40px",

                      border:

                        "1px solid #ddd",

                      background: "white",

                      fontWeight: "bold",

                      cursor: "pointer",

                    }}

                  >

                    Ajouter au panier

                  </button>



                  <Link

                    to="/checkout"

                    state={{

                        cart: [selectedProduct],

                    }}

                    onClick={() => playSound()}

                    style={{

                      flex: 1,

                    }}

                  >



                    <button

                      style={{

                        width: "100%",

                        padding: "18px",

                        borderRadius: "40px",

                        border: "none",

                        background: "black",

                        color: "white",

                        fontWeight: "bold",

                        cursor: "pointer",

                      }}

                    >

                      Acheter

                    </button>



                  </Link>



                </div>



              </div>



            </div>



            {/* SIMILAIRES */}



            <div

              style={{

                marginTop: "50px",

              }}

            >



              <h2

                style={{

                  marginBottom: "20px",

                }}

              >

                Produits similaires

              </h2>



              <div

                style={{

                  display: "grid",
                  gridTemplateColumns: viewportWidth < 560
                    ? "repeat(1,minmax(0,1fr))"
                    : viewportWidth < 900
                      ? "repeat(2,minmax(0,1fr))"
                      : "repeat(3,minmax(0,1fr))",
                  gap: "20px",

                }}

              >



                {similarProducts

                  .slice(0, 3)

                  .map((item) => (



                    <div

                      key={item._id}



                      onClick={() =>

                        setSelectedProduct(item)

                      }



                      style={{

                        background: "#f7f7f7",

                        padding: "15px",

                        borderRadius: "20px",

                        cursor: "pointer",

                      }}

                    >



                      <img

                        src={item.image}
                        loading="lazy"
                        decoding="async"
                         alt=""

                        style={{

                          width: "100%",

                          height: "120px",

                          objectFit: "cover",

                          borderRadius: "15px",

                        }}

                      />



                      <h4

                        style={{

                          marginTop: "10px",

                          marginBottom: "5px",

                        }}

                      >

                        {item.name}

                      </h4>



                      <strong>

                        {item.price} FCFA

                      </strong>



                    </div>



                ))}



              </div>



            </div>



          </div>



        </div>



      )}



    </div>



    {/* PANIER FLOTTANT : masqué lorsque Mon Panier est visible, déplaçable */}
    {cart.length > 0 && !isCartSectionVisible && !isHeaderFullyVisible && (
      <>
        <style>{`
          /* Le bouton reste compact au repos, s'ouvre brièvement, puis se referme. */
          @keyframes konanCartIntro {
            0% { width: 58px; opacity: 0; transform: translateY(12px) scale(.92); }
            14% { opacity: 1; transform: translateY(0) scale(1); }
            34% { width: 208px; }
            58% { width: 208px; }
            82% { width: 58px; }
            100% { width: 58px; opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes konanCartCopyReveal {
            0%, 24% { opacity: 0; max-width: 0; transform: translateX(-7px); }
            38%, 62% { opacity: 1; max-width: 130px; transform: translateX(0); }
            80%, 100% { opacity: 0; max-width: 0; transform: translateX(-5px); }
          }
          @keyframes konanCartSoftGlow {
            0%, 100% { box-shadow: 0 8px 22px rgba(15,42,92,.20), 0 2px 7px rgba(15,42,92,.10); }
            50% { box-shadow: 0 11px 28px rgba(37,99,235,.27), 0 3px 10px rgba(15,42,92,.12); }
          }
          .konan-floating-cart {
            appearance: none;
            -webkit-appearance: none;
            position: fixed;
            z-index: 9999;
            width: 58px;
            height: 58px;
            min-width: 58px;
            min-height: 58px;
            box-sizing: border-box;
            padding: 7px;
            border: 1px solid rgba(255,255,255,.96);
            border-radius: 999px;
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 10px;
            overflow: visible;
            color: #142747;
            background: linear-gradient(145deg, #fff 0%, #f1f6ff 100%);
            box-shadow: 0 8px 22px rgba(15,42,92,.20), 0 2px 7px rgba(15,42,92,.10);
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
            cursor: grab;
            touch-action: none;
            user-select: none;
            -webkit-user-select: none;
            -webkit-tap-highlight-color: transparent;
            white-space: nowrap;
            animation: konanCartIntro 5s cubic-bezier(.22,.8,.24,1) both, konanCartSoftGlow 4.5s ease-in-out 5.1s infinite;
            transition: left .28s cubic-bezier(.2,.8,.2,1), right .28s cubic-bezier(.2,.8,.2,1), top .18s ease-out, box-shadow .2s ease, border-color .2s ease;
          }
          .konan-floating-cart:active { cursor: grabbing; }
          .konan-floating-cart-icon {
            position: relative;
            width: 42px;
            height: 42px;
            flex: 0 0 42px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #fff;
            border-radius: 50%;
            background: linear-gradient(145deg, #3979ed 0%, #2056c7 58%, #173f9c 100%);
            box-shadow: inset 0 1px 0 rgba(255,255,255,.28), 0 4px 10px rgba(29,78,216,.25);
          }
          .konan-floating-cart-copy {
            display: flex;
            flex: 0 0 auto;
            flex-direction: column;
            align-items: flex-start;
            justify-content: center;
            gap: 3px;
            line-height: 1.1;
            overflow: hidden;
            max-width: 0;
            opacity: 0;
            animation: konanCartCopyReveal 5s cubic-bezier(.22,.8,.24,1) both;
          }
          .konan-floating-cart-title { color: #142747; font-size: 13px; font-weight: 800; letter-spacing: -.2px; }
          .konan-floating-cart-subtitle { color: #718096; font-size: 10px; font-weight: 600; letter-spacing: .1px; }
          .konan-floating-cart-count {
            position: absolute;
            top: -3px;
            right: -3px;
            min-width: 22px;
            height: 22px;
            padding: 0 5px;
            box-sizing: border-box;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 2px solid #fff;
            border-radius: 999px;
            color: #fff;
            background: #e84b5b;
            font-size: 10px;
            line-height: 1;
            font-weight: 900;
            box-shadow: 0 2px 6px rgba(232,75,91,.24);
          }
          @media (max-width: 480px) {
            .konan-floating-cart { width: 56px; height: 56px; min-width: 56px; min-height: 56px; }
            .konan-floating-cart-icon { width: 40px; height: 40px; flex-basis: 40px; }
            @keyframes konanCartIntro {
              0% { width: 56px; opacity: 0; transform: translateY(12px) scale(.92); }
              14% { opacity: 1; transform: translateY(0) scale(1); }
              34% { width: min(208px, calc(100vw - 24px)); }
              58% { width: min(208px, calc(100vw - 24px)); }
              82%, 100% { width: 56px; opacity: 1; transform: translateY(0) scale(1); }
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .konan-floating-cart, .konan-floating-cart-copy { animation: none !important; }
            .konan-floating-cart-copy { max-width: 0; opacity: 0; }
          }
        `}</style>
        <button
          key={floatingCartAnimationKey}
          type="button"
          className="konan-floating-cart"
          aria-label={`Revenir à Mon Panier, ${cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)} article(s)`}
          title="Déplacer le panier ou revenir à Mon Panier"
          onPointerDown={(e) => {
            if (e.button !== undefined && e.button !== 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            setFloatingCartWasDragged(false);
            setFloatingCartDrag({
              pointerId: e.pointerId,
              offsetX: e.clientX - rect.left,
              offsetY: e.clientY - rect.top,
              startX: e.clientX,
              startY: e.clientY,
            });
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!floatingCartDrag || floatingCartDrag.pointerId !== e.pointerId) return;
            const dx = e.clientX - floatingCartDrag.startX;
            const dy = e.clientY - floatingCartDrag.startY;
            if (Math.abs(dx) + Math.abs(dy) > 5) setFloatingCartWasDragged(true);
            if (Math.abs(dx) + Math.abs(dy) > 5) {
              const width = e.currentTarget.offsetWidth;
              const height = e.currentTarget.offsetHeight;
              const x = Math.max(8, Math.min(window.innerWidth - width - 8, e.clientX - floatingCartDrag.offsetX));
              const y = Math.max(8, Math.min(window.innerHeight - height - 8, e.clientY - floatingCartDrag.offsetY));
              // Le bouton suit réellement le pointeur pendant le glissement.
              setFloatingCartPosition({ left: x, top: y });
            }
          }}
          onPointerUp={(e) => {
            if (floatingCartDrag?.pointerId === e.pointerId) {
              const rect = e.currentTarget.getBoundingClientRect();
              const dockLeft = rect.left + rect.width / 2 < window.innerWidth / 2;
              setFloatingCartPosition({ side: dockLeft ? "left" : "right", top: rect.top });
              setFloatingCartDrag(null);
            }
          }}
          onPointerCancel={() => setFloatingCartDrag(null)}
          onClick={() => {
            if (floatingCartWasDragged) {
              setFloatingCartWasDragged(false);
              return;
            }
            document.getElementById("section-mon-panier")?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }}
          style={{
            ...(floatingCartPosition
              ? (typeof floatingCartPosition.left === "number"
                  ? { left: floatingCartPosition.left, top: floatingCartPosition.top }
                  : { [floatingCartPosition.side]: viewportWidth < 480 ? "8px" : "12px", top: floatingCartPosition.top })
              : { right: viewportWidth < 480 ? "12px" : "24px", bottom: viewportWidth < 480 ? "16px" : "24px" }),
            cursor: floatingCartDrag ? "grabbing" : "grab",
            transition: floatingCartDrag ? "none" : undefined,
          }}
        >
          <span className="konan-floating-cart-icon">
            <FaShoppingCart size={19} />
          </span>
          <span className="konan-floating-cart-copy">
            <span className="konan-floating-cart-title">Mon panier</span>
            <span className="konan-floating-cart-subtitle">Voir ma sélection</span>
          </span>
          <span className="konan-floating-cart-count">
            {cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)}
          </span>
        </button>
      </>
    )}

   </>

);



}



export default Boutique;