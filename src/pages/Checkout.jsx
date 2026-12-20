import axios from "axios";

import {

  useState,

  useEffect,
  useRef,

} from "react";

import PhoneInput from "react-phone-number-input";

import "react-phone-number-input/style.css";

import emailjs from "@emailjs/browser";

import Confetti from "react-confetti";

import { useNavigate } from "react-router-dom";


import {

  FaShoppingCart,

  FaUser,

  FaPhone,

  FaEnvelope,

  FaMapMarkerAlt,

  FaCity,

  FaMoneyBillWave,

  FaTruck,

  FaLock,

  FaCheckCircle,

  FaBoxOpen,

  FaTag,

  FaTrash

} from "react-icons/fa";

import {

  FaCreditCard,

  FaRocket,

  FaSpinner

} from "react-icons/fa";

import {

  FaWallet,

  FaShieldAlt

} from "react-icons/fa";

// Le cookie de session est envoyé automatiquement. L'identité réelle
// doit toujours être vérifiée par le backend, jamais par le localStorage.
const safeParse = (value, fallback = null) => {
  try {
    if (!value) return fallback;
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const isValidObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const readStoredUser = () => {
  const stored = safeParse(localStorage.getItem("user"), null);
  return stored && typeof stored === "object" && isValidObjectId(String(stored._id || ""))
    ? stored
    : null;
};

const getStableGuestId = () => {
  try {
    let id = localStorage.getItem("guestId");
    if (!id || !/^guest_[a-zA-Z0-9_-]{8,100}$/.test(id)) {
      const randomPart =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      id = `guest_${randomPart}`;
      localStorage.setItem("guestId", id);
    }
    return id;
  } catch {
    return `guest_${Date.now()}`;
  }
};

const getClientStorageId = (user = readStoredUser(), guestId = getStableGuestId()) =>
  user?._id || guestId;

// Conserve les preuves de rattachement des commandes invitées dans la session
// courante. La preuve reste privée au navigateur et n'est jamais placée dans l'URL.
const saveGuestOrderClaim = ({ orderId, claimToken, paymentRef = null }) => {
  if (!orderId || typeof claimToken !== "string" || !/^[a-f0-9]{64}$/i.test(claimToken)) return false;
  try {
    const key = `konan_guest_order_claims_${getStableGuestId()}`;
    const current = safeParse(window.sessionStorage.getItem(key), []);
    const claims = Array.isArray(current) ? current.filter((entry) => entry && entry.orderId !== String(orderId)) : [];
    claims.push({ orderId: String(orderId), claimToken, ...(paymentRef ? { paymentRef: String(paymentRef) } : {}), savedAt: new Date().toISOString() });
    window.sessionStorage.setItem(key, JSON.stringify(claims.slice(-30)));
    return true;
  } catch (error) {
    console.warn("Impossible de conserver la preuve de rattachement de la commande.", error);
    return false;
  }
};

const normalizeCart = (value) => {
  const byId = new Map();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object" || !isValidObjectId(String(item._id || ""))) continue;
    const id = String(item._id);
    const quantity = Math.min(99, Math.max(1, Math.floor(Number(item.quantity) || 1)));
    const previous = byId.get(id);
    byId.set(id, {
      ...(previous || {}),
      ...item,
      _id: id,
      quantity: Math.min(99, (Number(previous?.quantity) || 0) + quantity),
    });
  }
  return [...byId.values()];
};

// Le compteur représente le nombre total d'articles, pas le nombre de lignes.
const getCartTotalQuantity = (items) =>
  (Array.isArray(items) ? items : []).reduce(
    (total, item) =>
      total + Math.min(99, Math.max(1, Math.floor(Number(item?.quantity) || 1))),
    0
  );

const mergeCarts = (...carts) => {
  const merged = new Map();
  carts.flat().forEach((item) => {
    if (!item?._id) return;
    const previous = merged.get(item._id);
    merged.set(item._id, {
      ...previous,
      ...item,
      quantity: Math.min(99, (Number(previous?.quantity) || 0) + (Number(item.quantity) || 1)),
    });
  });
  return [...merged.values()];
};

// Nettoyage des champs texte sans modifier les informations légitimes du client.
const normalizeCustomerText = (value, maxLength = 300) =>
  String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trimStart()
    .slice(0, maxLength);

const handleCustomerPaste = (event, setter, maxLength = 300, lowerCase = false) => {
  const target = event.currentTarget;
  const pasted = event.clipboardData?.getData("text");
  if (typeof pasted !== "string") return;
  event.preventDefault();
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? target.value.length;
  let next = normalizeCustomerText(
    `${target.value.slice(0, start)}${pasted}${target.value.slice(end)}`,
    maxLength
  );
  if (lowerCase) next = next.toLowerCase();
  setter(next);
};

axios.defaults.withCredentials = true;


// Villes et principaux centres urbains proposés dans le sélecteur.
// Les localités absentes peuvent être saisies librement grâce au datalist.
const CAMEROON_CITIES = [
  "Yaoundé",
  "Douala",
  "Bafoussam",
  "Garoua",
  "Maroua",
  "Bamenda",
  "Bertoua",
  "Ebolowa",
  "Ngaoundéré",
  "Buea",
  "Kribi",
  "Limbe",
  "Kumba",
  "Nkongsamba",
  "Edéa",
  "Loum",
  "Mbanga",
  "Melong",
  "Dschang",
  "Foumban",
  "Mbouda",
  "Bangangté",
  "Bafang",
  "Kékem",
  "Tonga",
  "Baham",
  "Bandjoun",
  "Batié",
  "Bazou",
  "Batcham",
  "Penka-Michel",
  "Garoua-Boulaï",
  "Meiganga",
  "Tibati",
  "Tcholliré",
  "Poli",
  "Rey-Bouba",
  "Guider",
  "Figuil",
  "Mokolo",
  "Yagoua",
  "Kousséri",
  "Mora",
  "Kaélé",
  "Mindif",
  "Méri",
  "Bogo",
  "Pitoa",
  "Lagdo",
  "Banyo",
  "Bankim",
  "Ngaoundal",
  "Yokadouma",
  "Abong-Mbang",
  "Batouri",
  "Kenzou",
  "Belabo",
  "Dimako",
  "Minta",
  "Nanga-Eboko",
  "Akonolinga",
  "Mbalmayo",
  "Sangmélima",
  "Ambam",
  "Lolodorf",
  "Campo",
  "Mvangan",
  "Bafia",
  "Ntui",
  "Obala",
  "Monatélé",
  "Mbandjock",
  "Eséka",
  "Ngoumou",
  "Ombessa",
  "Yabassi",
  "Manjo",
  "Tombel",
  "Bangem",
  "Fontem",
  "Mamfe",
  "Tiko",
  "Muyuka",
  "Idenau",
  "Akwaya",
  "Wum",
  "Kumbo",
  "Nkambe",
  "Ndop",
  "Fundong",
  "Bali",
  "Batibo",
  "Mbengwi",
  "Bafut",
  "Santa",
  "Touboro"
];

function Checkout() {
const user = readStoredUser();
const guestId = getStableGuestId();
const clientId = getClientStorageId(user, guestId);

const navigate = useNavigate();

    const [mobile, setMobile] = useState(

  window.innerWidth <= 768

);

useEffect(() => {

  const handleResize = () => {

    setMobile(window.innerWidth <= 768);

  };

  window.addEventListener(

    "resize",

    handleResize

  );

  return () =>

    window.removeEventListener(

      "resize",

      handleResize

    );

}, []);

const [location, setLocation] = useState(null);

  // =========================

  // STATES

  // ========================

  const [cart, setCart] =

    useState([]);

  // Indique que le panier a terminé son chargement depuis le stockage local.
  const [cartReady, setCartReady] = useState(false);
  // La synchronisation distante attend la lecture initiale de MongoDB.
  // Elle n'est activée qu'après lecture du panier serveur afin d'éviter
  // qu'un panier local vide écrase prématurément le panier MongoDB.
  const [cartServerReady, setCartServerReady] = useState(false);

  const [customerName,

    setCustomerName] =

    useState("");

  const [city, setCity] =

    useState("");

  // Le tarif reste en attente tant que le client modifie encore sa ville.
  const [cityConfirmed, setCityConfirmed] = useState(false);

  const [district,

    setDistrict] =

    useState("");

  const [phone, setPhone] =

    useState("");

  const [address,

    setAddress] =

    useState("");

  const [email, setEmail] =

    useState("");

  const [showConfetti,

    setShowConfetti] =

    useState(false);

  const [loading,

    setLoading] =

    useState(false);

  // Verrou synchrone : empêche les doubles soumissions avant le rendu React.
  const orderInProgress = useRef(false);
  // Verrou synchrone du coupon : bloque les clics répétés avant le rendu React.
  const couponInProgress = useRef(false);
  const [couponApplying, setCouponApplying] = useState(false);

  const [notification, setNotification] = useState(null);

  const notify = (type, message) => {
    setNotification({ type, message, id: Date.now() });
  };

  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notification]);

  // Le reçu est conservé dans la session du navigateur pour survivre à un
  // remontage du composant ou à un rechargement accidentel de Checkout.
  // Il est isolé par client et supprimé lorsque le client choisit Continuer.
  const receiptStorageKey = `konan_checkout_receipt_${clientId}`;
  const readSessionReceipt = () => {
    try {
      const rawReceipt = window.sessionStorage.getItem(receiptStorageKey);
      if (!rawReceipt) return null;
      const parsedReceipt = JSON.parse(rawReceipt);
      if (!parsedReceipt || !Array.isArray(parsedReceipt.items)) return null;
      return parsedReceipt;
    } catch (error) {
      console.warn("Impossible de restaurer le reçu de commande :", error);
      return null;
    }
  };
  const [receipt, setReceipt] = useState(() => readSessionReceipt());
  const [showReceipt, setShowReceipt] = useState(false);
  const [success, setSuccess] = useState(false);
  // Écran intermédiaire affiché après la réponse du serveur (acceptation/rejet).
  const [orderVerification, setOrderVerification] = useState(null);
  const [showOrderVerification, setShowOrderVerification] = useState(false);

  // Retour Monetbil : la référence URL n'est jamais considérée comme une preuve.
  // Seul le statut renvoyé par le backend, protégé par le jeton de session, fait foi.
  const paymentReturnStarted = useRef(false);
  const [paymentReturnState, setPaymentReturnState] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("payment_return") !== "1") return;

    const paymentRef = String(params.get("payment_ref") || "").trim();
    if (!/^KS-[0-9]{10,}-[a-f0-9]{24,64}$/i.test(paymentRef)) {
      setPaymentReturnState({ type: "error", message: "Référence de paiement invalide. Contacte notre service client avant de recommencer." });
      return;
    }

    if (paymentReturnStarted.current) return;
    paymentReturnStarted.current = true;

    let cancelled = false;
    const storageKey = `konan_payment_${paymentRef}`;

    const verifyPayment = async () => {
      let stored = null;
      try { stored = JSON.parse(window.sessionStorage.getItem(storageKey) || "null"); } catch { stored = null; }
      const accessToken = typeof stored?.accessToken === "string" ? stored.accessToken : "";

      if (!accessToken || !/^[a-f0-9]{64}$/i.test(accessToken)) {
        setPaymentReturnState({ type: "error", message: "La session sécurisée de paiement est introuvable sur cet appareil. Contacte le service client avec ta référence de paiement." });
        return;
      }

      setPaymentReturnState({ type: "pending", message: "Nous vérifions la confirmation de Monetbil. Ne ferme pas cette page." });
      // Retirer les paramètres de retour de l'historique ; le jeton reste uniquement en sessionStorage.
      try { window.history.replaceState({}, document.title, window.location.pathname); } catch { /* navigation non critique */ }

      for (let attempt = 0; attempt < 24 && !cancelled; attempt += 1) {
        try {
          const statusResponse = await axios.get(
            `https://konanshopping.com/api/payment/status/${encodeURIComponent(paymentRef)}`,
            { withCredentials: true, headers: { "x-payment-access-token": accessToken }, timeout: 12000 }
          );
          const statusData = statusResponse?.data || {};
          const paymentStatus = String(statusData.paymentStatus || "").toLowerCase();

          if (paymentStatus === "paid" && statusData.orderId) {
            const receiptResponse = await axios.get(
              `https://konanshopping.com/api/payment/receipt/${encodeURIComponent(paymentRef)}`,
              { withCredentials: true, headers: { "x-payment-access-token": accessToken }, timeout: 12000 }
            );
            const order = receiptResponse?.data?.order;
            if (!order || order.paymentStatus !== "paid" || String(order._id) !== String(statusData.orderId)) {
              throw new Error("Reçu de paiement non confirmé");
            }

            // Pour un visiteur, le jeton d'accès Monetbil sert aussi de preuve
            // de rattachement à usage unique : le backend en stocke uniquement le hash.
            if (!user?._id) {
              saveGuestOrderClaim({ orderId: order._id, claimToken: accessToken, paymentRef });
            }

            const receiptSnapshot = {
              orderId: order._id, orderNumber: order.orderNumber, createdAt: order.createdAt || new Date().toISOString(),
              customerName: order.customerName || "", phone: order.phone || "", email: order.email || "",
              address: order.address || "", city: order.city || "", district: order.district || "",
              paymentMethod: order.paymentMethod || "Paiement mobile", paymentStatus: "paid",
              items: Array.isArray(order.items) ? order.items.map((item) => ({
                name: item.name || "Article", quantity: Number(item.quantity) || 1, price: Number(item.price) || 0,
              })) : [],
              subtotal: Number(order.subtotal) || 0, discount: Number(order.discount) || 0,
              shipping: Number(order.shipping) || 0, total: Number(order.total) || 0,
              status: "Paiement confirmé — commande enregistrée",
            };

            try {
              window.sessionStorage.setItem(receiptStorageKey, JSON.stringify(receiptSnapshot));
              window.sessionStorage.setItem(`konan_paid_payment_${paymentRef}`, JSON.stringify({ paymentRef, accessToken }));
            } catch (storageError) {
              console.warn("Impossible de conserver la session du reçu.", storageError);
            }

            // Vider le panier uniquement après preuve backend de paiement et reçu payé.
            if (user?._id) {
              await axios.post("https://konanshopping.com/api/cart-sync", { items: [] }, { withCredentials: true }).catch((error) => {
                console.warn("Panier serveur non vidé après paiement confirmé.", error);
              });
            }
            ["cart", `cart_${clientId}`, `checkoutCart_${clientId}`, `checkoutProduct_${clientId}`].forEach((key) => localStorage.removeItem(key));
            localStorage.setItem("cartCount", "0");
            window.dispatchEvent(new Event("cartUpdated"));
            if (cancelled) return;
            setCart([]);
            setReceipt(receiptSnapshot);
            setSuccess(true);
            setPaymentReturnState({ type: "success", message: "Paiement confirmé. Ta commande a bien été enregistrée." });
            navigate("/success", { replace: true, state: { paymentRef } });
            return;
          }

          if (["failed", "cancelled", "expired"].includes(paymentStatus)) {
            if (!cancelled) setPaymentReturnState({ type: "error", message: paymentStatus === "cancelled" ? "Le paiement a été annulé. Ton panier est conservé." : paymentStatus === "expired" ? "Cette tentative de paiement a expiré. Ton panier est conservé." : "Le paiement n'a pas été confirmé. Ton panier est conservé." });
            return;
          }
        } catch (error) {
          // Une erreur réseau n'est pas une preuve d'échec : continuer les vérifications.
          if (attempt === 23 && !cancelled) {
            setPaymentReturnState({ type: "pending", message: "La confirmation prend plus de temps que prévu. Ton paiement n'est pas déclaré échoué ; actualise cette page dans quelques instants ou contacte le service client." });
          }
        }

        if (attempt < 23 && !cancelled) await new Promise((resolve) => window.setTimeout(resolve, 5000));
      }
    };

    verifyPayment();
    return () => {
      cancelled = true;
      paymentReturnStarted.current = false;
    };
  }, [clientId, navigate, receiptStorageKey, user?._id]);

  // Génère un vrai fichier PDF côté navigateur, sans dépendance externe
  // et sans ouvrir la boîte de dialogue d'impression.
  const downloadReceiptPdf = () => {
    if (!receipt) return;

    const money = (value) => `${Number(value || 0).toLocaleString("fr-FR")} FCFA`;
    const clean = (value) => String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const lines = [
      "KONAN SHOPPING CAMEROUN",
      "RECU DE COMMANDE",
      "",
      `Date : ${new Date(receipt.createdAt).toLocaleString("fr-FR")}`,
      `Numero de commande : ${receipt.orderNumber || "En cours d'attribution"}`,
      `Statut : ${receipt.status}`,
      "",
      "INFORMATIONS CLIENT",
      `Client : ${receipt.customerName}`,
      `Telephone : ${receipt.phone}`,
      `Email : ${receipt.email || "Non renseigne"}`,
      `Livraison : ${receipt.address}, ${receipt.district}, ${receipt.city}`,
      `Paiement : ${receipt.paymentMethod}`,
      "",
      "DETAIL DES ARTICLES",
      ...receipt.items.map((item) => `${item.name} | Qte: ${item.quantity} | ${money(item.price * item.quantity)}`),
      "",
      `Sous-total : ${money(receipt.subtotal)}`,
      `Reduction : - ${money(receipt.discount)}`,
      `Livraison : ${money(receipt.shipping)}`,
      `TOTAL : ${money(receipt.total)}`,
      "",
      "Merci pour votre confiance !",
      "Ce document confirme l'enregistrement de la commande.",
      "Il ne constitue pas une preuve de paiement."
    ].map(clean);

    const escapePdf = (value) => value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    let y = 790;
    const commands = ["BT", "/F1 10 Tf", "50 790 Td"];
    lines.forEach((line, index) => {
      if (index === 0) commands.push("/F1 16 Tf");
      else if (index === 1) commands.push("/F1 13 Tf");
      else if ([7, 15].includes(index)) commands.push("/F1 11 Tf");
      else commands.push("/F1 9 Tf");
      if (index > 0) commands.push("0 -18 Td");
      commands.push(`(${escapePdf(line)}) Tj`);
    });
    commands.push("ET");
    const stream = commands.join("\n");
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(new TextEncoder().encode(pdf).length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xrefOffset = new TextEncoder().encode(pdf).length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeOrderNumber = clean(receipt.orderNumber || `commande-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "-");
    link.href = url;
    link.download = `Konan-Shopping-Recu-${safeOrderNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };


  const [paymentMethod,

    setPaymentMethod] =

    useState(

      "Paiement à la livraison"

    );

  const [coupon,

    setCoupon] =

    useState("");

  const [discount,

    setDiscount] =

    useState(0);

useEffect(() => {
  // Priorité au panier du compte. À la connexion, le panier invité est
  // fusionné une seule fois avec celui du compte pour éviter les doublons.
  const accountCartKey = `cart_${clientId}`;
  const accountCheckoutKey = `checkoutCart_${clientId}`;
  const guestCartKey = `cart_${guestId}`;
  const guestCheckoutKey = `checkoutCart_${guestId}`;

  const accountCheckout = normalizeCart(safeParse(localStorage.getItem(accountCheckoutKey), []));
  const accountCart = normalizeCart(safeParse(localStorage.getItem(accountCartKey), []));
  const guestCheckout = normalizeCart(safeParse(localStorage.getItem(guestCheckoutKey), []));
  const guestCart = normalizeCart(safeParse(localStorage.getItem(guestCartKey), []));
  const directProduct = safeParse(localStorage.getItem(`checkoutProduct_${clientId}`), null);

  const accountItems = accountCheckout.length ? accountCheckout : accountCart;
  const guestItems = guestCheckout.length ? guestCheckout : guestCart;
  let selectedCart = [];

  if (user?._id && guestId !== clientId && guestItems.length) {
    selectedCart = mergeCarts(guestItems, accountItems);
    try {
      localStorage.setItem(accountCartKey, JSON.stringify(selectedCart));
      localStorage.setItem(accountCheckoutKey, JSON.stringify(selectedCart));
      localStorage.removeItem(guestCartKey);
      localStorage.removeItem(guestCheckoutKey);
    } catch (error) {
      console.warn("Impossible de synchroniser le panier local.", error);
    }
  } else {
    selectedCart = accountItems.length
      ? accountItems
      : guestItems.length
      ? guestItems
      : directProduct
      ? normalizeCart([{ ...directProduct, quantity: 1 }])
      : [];
  }

  setCart(selectedCart);
  setCartReady(true);
}, [clientId, guestId]);

// Persistance partagée avec l'accueil et la boutique.
useEffect(() => {
  if (!cartReady) return;
  try {
    const normalized = normalizeCart(cart);
    localStorage.setItem(`cart_${clientId}`, JSON.stringify(normalized));
    localStorage.setItem(`checkoutCart_${clientId}`, JSON.stringify(normalized));
    localStorage.setItem("cartCount", String(getCartTotalQuantity(normalized)));
    window.dispatchEvent(new Event("cartUpdated"));
  } catch (error) {
    console.warn("La synchronisation locale du panier a échoué.", error);
  }
}, [cart, cartReady, clientId]);

// Les modifications effectuées dans un autre onglet sont immédiatement reprises.
useEffect(() => {
  if (!cartReady) return;

  const refreshCartFromStorage = (event) => {
    const cartKey = `cart_${clientId}`;
    const checkoutKey = `checkoutCart_${clientId}`;
    if (event?.key && event.key !== cartKey && event.key !== checkoutKey) return;

    const storedCart = normalizeCart(
      safeParse(
        localStorage.getItem(cartKey) || localStorage.getItem(checkoutKey),
        []
      )
    );

    setCart((previous) =>
      JSON.stringify(normalizeCart(previous)) === JSON.stringify(storedCart)
        ? previous
        : storedCart
    );
  };

  window.addEventListener("cartUpdated", refreshCartFromStorage);
  window.addEventListener("storage", refreshCartFromStorage);
  return () => {
    window.removeEventListener("cartUpdated", refreshCartFromStorage);
    window.removeEventListener("storage", refreshCartFromStorage);
  };
}, [cartReady, clientId]);

// =========================
// SYNCHRONISATION PANIER MONGODB
// =========================
useEffect(() => {
  let cancelled = false;

  const loadAccountCart = async () => {
    if (!cartReady) return;

    // Les visiteurs continuent à utiliser leur panier local.
    if (!user?._id) {
      setCartServerReady(false);
      return;
    }

    try {
      const response = await axios.get(
        `https://konanshopping.com/api/cart/${encodeURIComponent(user._id)}`,
        { withCredentials: true }
      );

      if (cancelled) return;

      const serverRows = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.cart)
        ? response.data.cart
        : [];

      const serverItems = normalizeCart(
        serverRows
          .map((row) => {
            const product =
              row?.productId && typeof row.productId === "object"
                ? row.productId
                : row?.product && typeof row.product === "object"
                ? row.product
                : null;

            if (!product?._id) return null;

            return {
              ...product,
              _id: String(product._id),
              quantity: row.quantity,
            };
          })
          .filter(Boolean)
      );

      // Le miroir local et le panier serveur ne doivent pas être additionnés :
      // on conserve la quantité la plus élevée pour chaque produit.
      const localItems = normalizeCart(cart);
      const byId = new Map();

      [...serverItems, ...localItems].forEach((item) => {
        const id = String(item._id);
        const previous = byId.get(id);
        byId.set(id, {
          ...previous,
          ...item,
          quantity: Math.min(
            99,
            Math.max(
              Number(previous?.quantity) || 0,
              Number(item.quantity) || 1
            )
          ),
        });
      });

      if (cancelled) return;
      setCart([...byId.values()]);
      setCartServerReady(true);
    } catch (error) {
      // Ne jamais remplacer le panier local par un panier vide en cas de panne.
      console.warn("Lecture du panier serveur impossible ; panier local conservé.", error);
      if (!cancelled) setCartServerReady(false);
    }
  };

  loadAccountCart();
  return () => {
    cancelled = true;
  };
}, [cartReady, user?._id]);

// Envoi des quantités exactes au serveur après lecture réussie.
// Le backend doit toujours déduire l'identité du cookie HttpOnly.
useEffect(() => {
  if (!user?._id || !cartReady || !cartServerReady) return;

  const items = normalizeCart(cart)
    .filter((item) => /^[a-f\d]{24}$/i.test(String(item._id || "")))
    .map((item) => ({
      productId: String(item._id),
      quantity: Math.min(99, Math.max(1, Number(item.quantity) || 1)),
    }));

  axios.post(
    "https://konanshopping.com/api/cart-sync",
    { items },
    { withCredentials: true }
  ).catch((error) => {
    console.warn("Synchronisation du panier MongoDB impossible.", error);
  });
}, [cart, cartReady, cartServerReady, user?._id]);

  // =========================

  // TOTALS

  // =========================

  const total = cart.reduce(

  (acc, item) =>

    acc +

    (Number(item.price) || 0) *

    (Number(item.quantity) || 1),

  0

);

  // =========================

// LIVRAISON

// =========================

const shipping =

  !cityConfirmed || !city.trim()

    ? 0

    : total >= 50000

    ? 0

    : city.trim() === "Douala"

    ? 2000

    : city.trim() === "Yaoundé"

    ? 1500

    : city.trim() === "Bafoussam"

    ? 2500

    : 3000;

  const finalTotal =

  total +

  shipping -

  discount;

  // =========================

  // REMOVE ITEM

  // =========================

  const removeItem = (id) => {

  const updated =

    cart.filter(

      (item) =>

        item._id !== id

    );

  setCart([...updated]);

  // =====================

  // CLIENT CONNECTÉ

  // =====================

  // =====================

  // PANIER PRIVÉ CLIENT

  // =====================

  const clientCartKey =

    `cart_${clientId}`;

  localStorage.setItem(

    clientCartKey,

    JSON.stringify(updated)

  );

  localStorage.setItem(

  `checkoutCart_${clientId}`,

  JSON.stringify(updated)

);

  // =====================

  // UPDATE COUNT

  // =====================

  localStorage.setItem("cartCount", String(getCartTotalQuantity(updated)));

  // =====================

  // EVENT UPDATE

  // =====================

  window.dispatchEvent(

    new Event("cartUpdated")

  );

};

  // =========================

  // UPDATE QUANTITY

  // =========================

  const updateQuantity = (

    id,

    type

  ) => {

    const updated =

      cart.map((item) => {

        if (

          item._id === id

        ) {

          return {

            ...item,

            quantity:

  type === "plus"

    ? Math.min(99, Number(item.quantity || 1) + 1)

    : Math.max(

        1,

        Number(item.quantity || 1) - 1

      )

          };

        }

        return item;

      });

    setCart([...updated]);

localStorage.setItem(

  `cart_${clientId}`,

  JSON.stringify(updated)

);

localStorage.setItem(

  `checkoutCart_${clientId}`,

  JSON.stringify(updated)

);

localStorage.setItem(
  "cartCount",
  String(getCartTotalQuantity(updated))
);
window.dispatchEvent(new Event("cartUpdated"));

  };

  // =========================

  // COUPON

  // =========================

  const applyCoupon = async () => {
    if (couponInProgress.current || !coupon.trim()) return;

    couponInProgress.current = true;
    setCouponApplying(true);

    try {
      const res = await axios.post(
        "https://konanshopping.com/api/apply-coupon",
        {
          code: coupon.trim(),
          total,
        },
        {
          withCredentials: true,
        }
      );

      setDiscount(res.data.discount);
      setCoupon(res.data.coupon.code);
      notify("success", "Code promotionnel appliqué avec succès.");
    } catch (err) {
      // Ne jamais exposer au client les détails techniques renvoyés par le serveur.
      notify("error", "Impossible d’appliquer ce code promotionnel. Vérifie le code puis réessaie.");
    } finally {
      couponInProgress.current = false;
      setCouponApplying(false);
    }
  };

  // =========================

  // PLACE ORDER

  // =========================

  const placeOrder = async () => {
    // Bloque aussi les doubles clics avant le prochain rendu React.
    if (loading || orderInProgress.current) return;

    // VALIDATION

    if (

      !customerName ||

      !phone ||

      !email ||

      !address ||

      !city ||

      !cityConfirmed ||

      !district ||

      cart.length === 0 ||

      !Number.isFinite(finalTotal) ||

      finalTotal <= 0

    ) {

      notify("warning", "Complète les informations obligatoires et confirme ta ville avant de continuer.");

      return;

    }

    orderInProgress.current = true;

    try {

      setLoading(true);

      // =====================

      // AUTHENTIFICATION COMMANDE

      // =====================

      const orderHeaders = {};

// =====================

// PAIEMENT MONETBIL

// =====================

if (

  paymentMethod === "Orange Money" ||

  paymentMethod === "MTN Mobile Money"

) {

  const phoneNumber = phone.replace("+", "");

  const res = await axios.post(
    "https://konanshopping.com/api/payment/create",
    {
      amount: finalTotal,
      phone: phoneNumber,
      name: customerName,
      email,
      address,
      city,
      district,
      paymentMethod,
      shipping,
      total: finalTotal,
      items: cart,
      couponCode: coupon || null,
      // Position facultative ; elle sera validée côté serveur.
      lat: location?.lat,
      lng: location?.lng,
    },
    {
      withCredentials: true,
      headers: orderHeaders,
    }
  );

  // Ne jamais créer une commande à la livraison si l'initialisation
  // du paiement mobile ne renvoie pas de lien : cela éviterait un doublon.
  const paymentUrl = res?.data?.payment_url;
  const paymentRef = String(res?.data?.payment_ref || "").trim();
  const paymentAccessToken = String(res?.data?.payment_access_token || "").trim();
  if (typeof paymentUrl !== "string" || !paymentUrl.trim() || !paymentRef || !/^[a-f0-9]{64}$/i.test(paymentAccessToken)) {
    notify(
      "error",
      "Le paiement sécurisé n’a pas pu être initialisé correctement. Aucune commande à la livraison n’a été créée. Réessaie dans quelques instants."
    );
    return;
  }

  // Le jeton d'accès n'est jamais placé dans l'URL ni dans localStorage.
  try {
    window.sessionStorage.setItem(`konan_payment_${paymentRef}`, JSON.stringify({ accessToken: paymentAccessToken }));
  } catch {
    notify("error", "Impossible de sécuriser cette session de paiement. Autorise le stockage de session puis réessaie.");
    return;
  }

  let parsedPaymentUrl;
  try {
    parsedPaymentUrl = new URL(paymentUrl);
  } catch {
    notify("error", "Le lien de paiement reçu est invalide. Réessaie.");
    return;
  }

  if (parsedPaymentUrl.protocol !== "https:") {
    notify("error", "Le lien de paiement n’est pas sécurisé. Réessaie.");
    return;
  }

  window.location.assign(parsedPaymentUrl.href);
  return;
}

      // SAVE ORDER

const orderResponse = await axios.post(

  "https://konanshopping.com/api/orders",

  {


    couponCode: coupon || null,

    customerName,

    phone,

    email,

    address,

    city,

    district,

    lat: location?.lat,

    lng: location?.lng,

    paymentMethod,

    items: cart,

    total: finalTotal,

    shipping,

    status: "En attente",

  },

  {
        withCredentials: true,
        headers: orderHeaders,
      }

);

      // Un refus explicite du backend ne doit jamais être présenté comme une commande acceptée.
      const serverResult = orderResponse?.data || {};
      if (serverResult.success === false || serverResult.accepted === false || serverResult.status === "rejected") {
        const rejection = new Error(serverResult.message || serverResult.error || "Le serveur a refusé la commande.");
        rejection.serverRejected = true;
        rejection.serverMessage = serverResult.message || serverResult.error;
        throw rejection;
      }

      // Le reçu n'est préparé qu'après la réponse positive du backend.
      const savedOrder = serverResult.order || serverResult;
      const savedOrderId = savedOrder._id || savedOrder.order?._id;
      if (!user?._id && savedOrderId && savedOrder.claimToken) {
        saveGuestOrderClaim({ orderId: savedOrderId, claimToken: savedOrder.claimToken });
      }
      const confirmedAt = savedOrder.createdAt || savedOrder.created_at || new Date().toISOString();
      const receiptSnapshot = {
        orderNumber: savedOrder.orderNumber || savedOrder.order?.orderNumber || savedOrder._id || savedOrder.order?._id || null,
        orderId: savedOrder._id || savedOrder.order?._id || null,
        createdAt: confirmedAt,
        customerName, phone, email, address, city, district, paymentMethod,
        items: cart.map((item) => ({
          name: item.name || item.title || "Article",
          quantity: Number(item.quantity) || 1,
          price: Number(item.price) || 0,
          image: item.image || item.imageUrl || item.imageURL || item.thumbnail || item.productImage || item.images?.[0] || item.photo || null,
        })),
        subtotal: Number(total) || 0,
        discount: Number(discount) || 0,
        shipping: Number(shipping) || 0,
        total: Number(finalTotal) || 0,
        status: paymentMethod === "Paiement à la livraison"
          ? "Commande enregistrée — paiement à la livraison"
          : "Commande enregistrée — paiement en attente de confirmation",
      };
      // Sauvegarde uniquement après acceptation explicite du serveur.
      // En cas d'indisponibilité du stockage, le reçu reste visible en mémoire.
      try {
        window.sessionStorage.setItem(receiptStorageKey, JSON.stringify(receiptSnapshot));
      } catch (storageError) {
        console.warn("Le reçu ne peut pas être conservé dans cette session :", storageError);
      }
      setReceipt(receiptSnapshot);
      setSuccess(true);
      setOrderVerification({
        type: "accepted",
        title: "Commande confirmée",
        message: "Votre commande a bien été enregistrée.",
      });
      // Afficher réellement la confirmation après l'acceptation serveur.
      setShowOrderVerification(true);
      setShowConfetti(true);
      // Le reçu est consultable uniquement sur /success après acceptation serveur.
      setShowReceipt(false);

      // Laisser la confirmation et les paillettes visibles avant de changer de page.
      await new Promise((resolve) => window.setTimeout(resolve, 2800));
      setShowOrderVerification(false);
      setShowConfetti(false);
      navigate("/success", { replace: true });

      // Les coordonnées sont déjà sauvegardées dans le reçu (snapshot ci-dessus).
      // Le formulaire est ainsi prêt pour une prochaine commande sans perdre le reçu.
      setCustomerName("");
      setPhone("");
      setEmail("");
      setAddress("");
      setCity("");
      setCityConfirmed(false);
      setDistrict("");

      // EMAIL
      // L'envoi de l'e-mail est secondaire : une panne EmailJS ne doit
      // jamais faire croire au client que la commande enregistrée a échoué.
      try {
        await emailjs.send(
          "service_0jsiozi",
          "template_tq69cv9",
          {
            name: customerName,
            email: email,
            order_id: Date.now(),
            payment: paymentMethod,
            products: cart
              .map(
                (item) =>
                  `${item.name} x${item.quantity} - ${item.price} FCFA`
              )
              .join("\\n"),
            subtotal: total,
            shipping: shipping,
            total: finalTotal,
          },
          "IwYaZmIgiiz6YIWck"
        );
      } catch (emailError) {
        console.warn(
          "Commande enregistrée, mais l'e-mail de confirmation n'a pas pu être envoyé.",
          emailError
        );
      }

      // Après l'enregistrement confirmé de la commande, vider aussi le panier
      // MongoDB du compte connecté. Une panne de nettoyage ne doit pas annuler
      // une commande déjà enregistrée.
      if (user?._id) {
        try {
          await axios.post(
            "https://konanshopping.com/api/cart-sync",
            { items: [] },
            { withCredentials: true }
          );
        } catch (cartClearError) {
          console.warn("Commande enregistrée, mais panier serveur non vidé.", cartClearError);
        }
      }

      // La confirmation est déjà affichée après la réponse positive du backend.

      localStorage.removeItem(

  "cart"

);

localStorage.removeItem(

  `checkoutCart_${clientId}`

);

localStorage.removeItem(

  `checkoutProduct_${clientId}`

);

localStorage.removeItem(

  `cart_${clientId}`

);

setCart([]);

localStorage.removeItem(`checkoutCart_${clientId}`);

    }

   catch (err) {

      const explicitlyRejected = err?.serverRejected || (
        !!err?.response && (
          err.response.status >= 400 ||
          err.response.data?.success === false ||
          err.response.data?.accepted === false ||
          err.response.data?.status === "rejected"
        )
      );
      setOrderVerification({
        type: explicitlyRejected ? "rejected" : "error",
        title: explicitlyRejected ? "Commande non validée" : "Confirmation en attente",
        message: explicitlyRejected
          ? "Vérifiez les informations puis réessayez."
          : "Votre commande n’est pas encore confirmée. Contactez notre service client avant de recommencer.",
      });
      setShowOrderVerification(true);
      await new Promise((resolve) => window.setTimeout(resolve, 2200));
      setShowOrderVerification(false);
      notify("error", explicitlyRejected
        ? "Commande non validée. Vérifiez vos informations."
        : "Confirmation en attente. Contactez le service client.");

}

    finally {
      orderInProgress.current = false;
      setLoading(false);
    }

  };

const cardStyle = {

  background: "#fff",

  width: "100%",

  maxWidth: "100%",

  overflow: "hidden",

  boxSizing: "border-box",

  padding: mobile ? "18px" : "30px",

  borderRadius: mobile ? "20px" : "26px",

  boxShadow:

    "0 10px 30px rgba(0,0,0,0.06)",

  border:

    "1px solid rgba(0,0,0,0.04)",

};

if (!Array.isArray(cart)) {

  return <h1>Erreur panier</h1>;

}

  // =========================

  // UI

  // =========================

return (

  <>

    {showConfetti && (

      <Confetti
        numberOfPieces={500}
        recycle={false}
        style={{ position: "fixed", inset: 0, zIndex: 100002, pointerEvents: "none" }}
        onConfettiComplete={() => setShowConfetti(false)}
      />

    )}

    {notification && (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: "fixed", top: "max(16px, env(safe-area-inset-top))", right: 16, zIndex: 99999,
          width: "min( calc(100vw - 32px), 390px)", padding: "15px 17px", borderRadius: 16,
          display: "flex", alignItems: "center", gap: 12, color: "#111827", background: "#fff",
          border: `1px solid ${notification.type === "error" ? "#fecaca" : notification.type === "warning" ? "#fde68a" : "#bfdbfe"}`,
          boxShadow: "0 18px 50px rgba(15,23,42,.18)", fontSize: 14, fontWeight: 650,
          animation: "checkoutNoticeIn .24s ease-out"
        }}
      >
        <span style={{ width: 9, height: 9, flex: "0 0 9px", borderRadius: "50%", background: notification.type === "error" ? "#dc2626" : notification.type === "warning" ? "#d97706" : "#2563eb" }} />
        <span style={{ flex: 1 }}>{notification.message}</span>
        <button type="button" onClick={() => setNotification(null)} aria-label="Fermer la notification" style={{ border: 0, background: "transparent", color: "#64748b", fontSize: 20, cursor: "pointer" }}>×</button>
      </div>
    )}
    {paymentReturnState && (
      <div role="status" aria-live="polite" style={{ position: "fixed", top: "max(76px, calc(env(safe-area-inset-top) + 76px))", left: "50%", transform: "translateX(-50%)", zIndex: 99998, width: "min(calc(100vw - 28px), 520px)", padding: "16px 18px", borderRadius: 16, background: "#fff", border: `1px solid ${paymentReturnState.type === "error" ? "#fecaca" : paymentReturnState.type === "success" ? "#bbf7d0" : "#bfdbfe"}`, boxShadow: "0 18px 50px rgba(15,23,42,.16)", color: "#172033", fontSize: 14, fontWeight: 650 }}>
        {paymentReturnState.message}
      </div>
    )}
    <div
      className="checkout-ios-root"
      style={{

        minHeight: "100dvh",

        background:

          "linear-gradient(135deg,#f9fafb,color-mix(in srgb, var(--season-primary, #2563eb) 9%, white))",

        padding: mobile ? "0" : "50px",

        maxWidth: mobile ? "100%" : "1600px",

        margin: mobile ? "0" : "0 auto",

        overflowX: "hidden",

        width: "100%",

        boxSizing: "border-box",

        fontFamily: "Arial",

      }}

    >
      <style>{`
        @keyframes checkoutNoticeIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        .checkout-ios-root,
        .checkout-ios-root * {
          box-sizing: border-box;
          -webkit-tap-highlight-color: transparent;
        }

        .checkout-ios-root {
          width: 100%;
          min-height: 100vh;
          min-height: 100svh;
          min-height: 100dvh;
          padding-left: max(0px, env(safe-area-inset-left));
          padding-right: max(0px, env(safe-area-inset-right));
          -webkit-text-size-adjust: 100%;
          overflow-x: clip;
        }

        .checkout-ios-root input,
        .checkout-ios-root select,
        .checkout-ios-root .PhoneInputInput {
          min-width: 0;
          min-height: 56px;
          height: 56px;
          font-size: 16px !important;
          line-height: 1.25;
          border-radius: 14px;
          -webkit-appearance: none;
          appearance: none;
        }

        .checkout-ios-root .checkout-coupon-input::placeholder {
          color: #9ca3af;
          opacity: 0.62;
          font-weight: 400;
        }

        .checkout-ios-root input:focus,
        .checkout-ios-root select:focus,
        .checkout-ios-root .PhoneInput:focus-within {
          outline: none;
          border-color: var(--season-primary, #2563eb);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--season-primary, #2563eb) 12%, transparent);
        }

        .checkout-ios-root .PhoneInput {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          min-width: 0;
          height: 56px;
          min-height: 56px;
          padding: 0 12px;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(0,0,0,.03);
        }

        .checkout-ios-root .PhoneInputCountry {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          flex: 0 0 auto;
          height: 100%;
          margin: 0;
          position: relative;
          width: 34px;
          min-width: 34px;
        }

        .checkout-ios-root .PhoneInputCountrySelect {
          cursor: pointer;
          width: 28px;
          min-width: 28px;
          min-height: 42px;
          opacity: 0;
          position: absolute;
          inset: 0 auto 0 0;
          z-index: 2;
        }

        .checkout-ios-root .PhoneInputCountryIcon {
          width: 24px;
          height: 18px;
          overflow: hidden;
          border-radius: 3px;
          box-shadow: 0 0 0 1px rgba(15,23,42,.12);
        }

        .checkout-ios-root .PhoneInputCountryIcon img,
        .checkout-ios-root .PhoneInputCountryIcon--border {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .checkout-ios-root .PhoneInputInput {
          flex: 1 1 auto;
          width: 100%;
          min-width: 0;
          padding: 0 4px !important;
          margin: 0 !important;
          border: 0 !important;
          outline: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          color: #111827 !important;
          -webkit-text-fill-color: #111827;
        }

        .checkout-ios-root button,
        .checkout-ios-root a {
          touch-action: manipulation;
        }

        .checkout-product-card {
          position: relative;
          display: grid;
          grid-template-columns: 132px minmax(0, 1fr);
          align-items: stretch;
          gap: 18px;
          width: 100%;
          min-width: 0;
          margin-top: 16px;
          padding: 16px;
          border: 1px solid color-mix(in srgb, var(--season-primary, #2563eb) 12%, white);
          border-radius: 20px;
          background: #fff;
          box-shadow: 0 8px 24px rgba(15,23,42,.055);
          transition: box-shadow .2s ease, border-color .2s ease, transform .2s ease;
        }

        .checkout-product-card:hover {
          border-color: color-mix(in srgb, var(--season-primary, #2563eb) 28%, white);
          box-shadow: 0 14px 30px rgba(15,23,42,.09);
          transform: translateY(-1px);
        }

        .checkout-product-image-button {
          display: block;
          width: 132px;
          min-width: 0;
          height: 150px;
          padding: 0;
          overflow: hidden;
          border: 0;
          border-radius: 15px;
          background: #f3f6fb;
          cursor: pointer;
        }

        .checkout-product-image-button img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          padding: 0;
          transition: transform .25s ease;
        }

        .checkout-product-image-button:hover img {
          transform: scale(1.045);
        }

        .checkout-product-content {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          padding-right: 42px;
        }

        .checkout-product-title {
          display: inline-block;
          width: fit-content;
          max-width: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          color: #111827;
          text-align: left;
          font-size: 17px;
          line-height: 1.4;
          font-weight: 800;
          cursor: pointer;
          overflow-wrap: anywhere;
        }

        .checkout-product-title:hover {
          color: var(--season-primary, #2563eb);
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .checkout-product-price {
          margin: 7px 0 9px;
          color: var(--season-primary, #2563eb);
          font-size: 16px;
          font-weight: 800;
        }

        .checkout-product-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          min-width: 0;
        }

        .checkout-product-quantity {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin-top: 13px;
        }

        .checkout-product-quantity button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 38px;
          height: 38px;
          min-width: 38px;
          min-height: 38px;
          padding: 0;
          line-height: 1;
          flex: 0 0 38px;
        }

        .checkout-skeleton {
          position: relative;
          overflow: hidden;
          background: #edf1f7;
          border-radius: 20px;
        }
        .checkout-skeleton::after {
          content: "";
          position: absolute;
          inset: 0;
          transform: translateX(-100%);
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.82), transparent);
          animation: checkoutShimmer 1.35s infinite;
        }
        @keyframes checkoutShimmer { to { transform: translateX(100%); } }
        .checkout-skeleton-card {
          display: grid; grid-template-columns: 132px minmax(0,1fr); gap: 18px;
          margin-top: 16px; padding: 16px; border: 1px solid #edf0f5;
          border-radius: 20px; background: white;
        }
        .checkout-skeleton-image { width: 132px; height: 150px; }
        .checkout-skeleton-line { height: 13px; margin: 10px 0; border-radius: 99px; }
        @media (max-width: 600px) {
          .checkout-skeleton-card { grid-template-columns: 112px minmax(0,1fr); gap: 13px; padding: 12px; }
          .checkout-skeleton-image { width: 112px; height: 132px; }
        }
        @media (prefers-reduced-motion: reduce) { .checkout-skeleton::after { animation: none; } }

        .checkout-product-remove {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 38px;
          height: 38px;
          min-width: 38px;
          min-height: 38px;
          padding: 0;
          line-height: 1;
        }

        @media (max-width: 900px) {
          .checkout-ios-root {
            padding-top: env(safe-area-inset-top);
            padding-bottom: env(safe-area-inset-bottom);
          }
        }

        @media (max-width: 600px) {
          .checkout-product-card {
            grid-template-columns: 112px minmax(0, 1fr);
            gap: 13px;
            padding: 12px;
            border-radius: 17px;
          }

          .checkout-product-image-button {
            width: 112px;
            height: 132px;
            align-self: center;
          }

          .checkout-product-content {
            padding-right: 30px;
          }

          .checkout-product-title {
            font-size: 15px;
            line-height: 1.35;
          }

          .checkout-product-price {
            font-size: 14px;
            margin: 5px 0 7px;
          }

          .checkout-product-quantity {
            gap: 8px;
            margin-top: 10px;
          }

          .checkout-product-quantity button {
            width: 36px;
            height: 36px;
            min-width: 36px;
            min-height: 36px;
            flex-basis: 36px;
          }
        }

        @media (max-width: 380px) {
          .checkout-product-card {
            grid-template-columns: 88px minmax(0, 1fr);
            gap: 10px;
            padding: 10px;
          }

          .checkout-product-image-button {
            width: 88px;
            height: 112px;
          }

          .checkout-product-content {
            padding-right: 26px;
          }

          .checkout-product-title {
            font-size: 14px;
          }

          .checkout-product-price {
            font-size: 13px;
          }

          .checkout-product-remove {
            top: 8px !important;
            right: 8px !important;
            width: 30px !important;
            height: 30px !important;
            min-width: 30px;
            min-height: 30px;
          }
        }

        @media (hover: none) {
          .checkout-product-card:hover {
            transform: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .checkout-ios-root *,
          .checkout-ios-root *::before,
          .checkout-ios-root *::after {
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
            animation-duration: .01ms !important;
          }
        }

        /* KONAN SHOPPING — finition professionnelle du checkout */
        .checkout-summary-card {
          align-self: start;
        }
        .checkout-summary-card > h2 {
          padding-bottom: 16px;
          border-bottom: 1px solid color-mix(in srgb, var(--season-primary, #2563eb) 9%, white);
        }
        .checkout-order-summary {
          border: 1px solid color-mix(in srgb, var(--season-primary, #2563eb) 12%, white) !important;
          background: #fff !important;
          box-shadow: 0 12px 32px rgba(15,23,42,.07) !important;
          padding: 22px !important;
          border-radius: 22px !important;
        }
        .checkout-delivery-info {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          margin: -5px 0 17px;
          padding: 13px 15px;
          border: 1px solid color-mix(in srgb, var(--season-primary, #2563eb) 22%, white);
          border-radius: 14px;
          background: color-mix(in srgb, var(--season-primary, #2563eb) 5%, white);
          color: #1e40af;
          font-size: 13px;
          line-height: 1.45;
        }
        .checkout-delivery-info > svg {
          flex: 0 0 auto;
          margin-top: 2px;
          font-size: 17px;
        }
        .checkout-delivery-info div {
          display: grid;
          gap: 3px;
          min-width: 0;
        }
        .checkout-delivery-info strong {
          color: #1e3a8a;
          font-size: 13px;
          font-weight: 800;
        }
        .checkout-delivery-info span {
          color: #52627a;
        }
        .checkout-ios-root input[list] {
          padding-right: 14px;
        }
        @media (min-width: 901px) {
          .checkout-summary-card {
            position: sticky;
            top: 24px;
          }
        }
        @media (max-width: 600px) {
          .checkout-summary-card {
            margin-top: 18px;
          }
          .checkout-order-summary {
            margin-top: 18px !important;
            padding: 17px !important;
            border-radius: 18px !important;
          }
          .checkout-delivery-info {
            margin-top: -7px;
            padding: 11px 12px;
          }
        }
      `}</style>

      {/***** TITLE *****/}

      <div

        style={{

          display: "flex",

          alignItems: "center",

          gap: "15px",

          flexWrap: "wrap",

          marginBottom: mobile ? "0" : "35px",

          padding: mobile ? "20px" : "0",

        }}

      >

        <FaShoppingCart

          style={{

            fontSize: mobile ? "32px" : "58px",

            lineHeight: "1",

            color: "var(--season-primary, #2563eb)",

          }}

        />

        <h1

          style={{

            fontSize:

              mobile ? "28px" : "58px",

            margin: 0,

            color: "#111827",

            fontWeight: "900",

            lineHeight: "1",

            maxWidth: "100%",

            wordBreak: "break-word",

          }}

        >

          Validation Commande

        </h1>

      </div>

      <div

        style={{

          display: "grid",

          gridTemplateColumns:

            mobile

              ? "1fr"

              : "minmax(0,1.2fr) minmax(0,0.8fr)",

          gap: mobile ? "0" : "30px",

          width: "100%",

        }}

      >

        {/***** LEFT *****/}

        <div

          style={cardStyle}

        >

          <h2

            style={{

              display: "flex",

              alignItems: "center",

              gap: "12px",

              marginBottom: "25px",

              color: "#111827",

            }}

          >

            <FaUser

              style={{

                color: "var(--season-primary, #2563eb)",

              }}

            />

            Informations client

          </h2>

<div

  style={{

    position: "relative",

    width: "100%",

  }}

>

  <FaUser

    style={{

      position: "absolute",

      top: "50%",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      fontSize: "15px",

      zIndex: 1,

    }}

  />

  <input

    type="text"

    placeholder="Nom complet"

    required

    value={customerName}

    maxLength={120}
    autoComplete="name"
    onChange={(e) => setCustomerName(normalizeCustomerText(e.target.value, 120))}
    onPaste={(e) => handleCustomerPaste(e, setCustomerName, 120)}
    onBlur={() => setCustomerName((value) => normalizeCustomerText(value, 120).trim())}

    style={{

      ...inputStyle,

      paddingLeft: "45px",

      width: "100%",

      boxSizing: "border-box",

    }}

  />

</div>

<div

  style={{

    position: "relative",

    marginBottom: "20px",

    width: "100%",

  }}

>

  <PhoneInput

    international

    defaultCountry="CM"

    value={phone}

    onChange={setPhone}

    placeholder="Numéro de téléphone"

    style={{

      ...inputStyle,

      paddingLeft: "45px",

      display: "flex",

      alignItems: "center",

      width: "100%",

      boxSizing: "border-box",

    }}

    numberInputProps={{

      style: {

        border: "none",

        outline: "none",

        width: "100%",

        background: "transparent",

        fontSize: mobile ? "15px" : "16px",

        color: "#111827",

      },

    }}

  />

</div>

<div

  style={{

    position: "relative",

    width: "100%",

  }}

>

  <FaEnvelope

    style={{

      position: "absolute",

      top: "50%",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      zIndex: 1,

    }}

  />

  <input

    type="email"

    placeholder="Votre email"

    required

    value={email}

    maxLength={254}
    autoComplete="email"
    onChange={(e) => setEmail(normalizeCustomerText(e.target.value, 254).toLowerCase())}
    onPaste={(e) => handleCustomerPaste(e, setEmail, 254, true)}
    onBlur={() => setEmail((value) => normalizeCustomerText(value, 254).trim().toLowerCase())}

    style={{

      ...inputStyle,

      paddingLeft: "45px",

      width: "100%",

      boxSizing: "border-box",

    }}

  />

</div>

<div

  style={{

    position: "relative",

    width: "100%",

  }}

>

  <FaMapMarkerAlt

    style={{

      position: "absolute",

      top: "50%",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      zIndex: 1,

    }}

  />

  <input

    type="text"

    placeholder="Adresse livraison"

    required

    value={address}

    maxLength={300}
    autoComplete="street-address"
    onChange={(e) => setAddress(normalizeCustomerText(e.target.value, 300))}
    onPaste={(e) => handleCustomerPaste(e, setAddress, 300)}
    onBlur={() => setAddress((value) => normalizeCustomerText(value, 300).trim())}

    style={{

      ...inputStyle,

      paddingLeft: "45px",

      width: "100%",

      boxSizing: "border-box",

    }}

  />

</div>

<div

  style={{

    position: "relative",

    marginBottom: "20px",

    width: "100%",

  }}

>

  <FaCity

    style={{

      position: "absolute",

      top: "50%",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      fontSize: "15px",

      zIndex: 1,

    }}

  />

  <input
    type="text"
    list="konan-cameroon-cities"
    required
    value={city}
    maxLength={100}
    onChange={(e) => {
      setCity(normalizeCustomerText(e.target.value, 100));
      setCityConfirmed(false);
    }}
    onPaste={(e) => {
      handleCustomerPaste(e, (value) => { setCity(value); setCityConfirmed(false); }, 100);
    }}
    onBlur={() => setCityConfirmed(Boolean(city.trim()))}
    placeholder="Choisir ou saisir une ville"
    autoComplete="address-level2"
    style={{
      ...inputStyle,
      width: "100%",
      boxSizing: "border-box",
      paddingLeft: "45px",
      background: "linear-gradient(135deg,#ffffff,#f9fafb)",
      border: "1px solid #e5e7eb",
      borderRadius: "16px",
      boxShadow: "0 4px 10px rgba(0,0,0,0.03)",
      fontWeight: "500",
    }}
  />
  <datalist id="konan-cameroon-cities">
    {CAMEROON_CITIES.map((cityName) => (
      <option key={cityName} value={cityName} />
    ))}
  </datalist>

</div>

{cityConfirmed && city.trim() && (
  <div className="checkout-delivery-info" role="status" aria-live="polite">
    <FaTruck />
    <div>
      <strong>
        {shipping === 0
          ? "Livraison offerte"
          : city === "Yaoundé"
          ? "Zone Yaoundé"
          : city === "Douala"
          ? "Zone Douala"
          : city === "Bafoussam"
          ? "Zone Bafoussam"
          : "Zone nationale"}
      </strong>
      <span>
        {shipping === 0
          ? "Votre panier bénéficie de la livraison gratuite."
          : `Frais de livraison : ${shipping.toLocaleString("fr-FR")} FCFA. Le tarif est calculé automatiquement selon la zone.`}
      </span>
    </div>
  </div>
)}

<div

  style={{

    position: "relative",

    width: "100%",

  }}

>

  <FaCity

    style={{

      position: "absolute",

      top: "50%",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      fontSize: "15px",

      zIndex: 1,

    }}

  />

  <input

    type="text"

    placeholder="Votre quartier"

    required

    value={district}

    maxLength={150}
    autoComplete="address-level3"
    onChange={(e) => setDistrict(normalizeCustomerText(e.target.value, 150))}
    onPaste={(e) => handleCustomerPaste(e, setDistrict, 150)}
    onBlur={() => setDistrict((value) => normalizeCustomerText(value, 150).trim())}

    style={{

      ...inputStyle,

      width: "100%",

      boxSizing: "border-box",

      paddingLeft: "45px",

      background:

        "linear-gradient(135deg,#ffffff,#f9fafb)",

      border:

        "1px solid #e5e7eb",

      borderRadius: "16px",

      boxShadow:

        "0 4px 10px rgba(0,0,0,0.03)",

      transition: "0.3s",

    }}

  />

</div>

           {/* PAYMENT */}

<div

  style={{

    position: "relative",

    marginBottom: "20px",

    width: "100%",

  }}

>

  <FaMoneyBillWave

    style={{

      position: "absolute",

      top: "28px",

      left: "15px",

      transform: "translateY(-50%)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      color: "#6b7280",

      fontSize: "15px",

      zIndex: 1,

    }}

  />

  <select
    aria-label="Mode de paiement"
    value={paymentMethod}

    onChange={(e) =>

      setPaymentMethod(

        e.target.value

      )

    }

    style={{

      ...inputStyle,

      width: "100%",

      boxSizing: "border-box",

      paddingLeft: "45px",

      background:

        "linear-gradient(135deg,#ffffff,#f9fafb)",

      border:

        "1px solid #e5e7eb",

      borderRadius: "16px",

      boxShadow:

        "0 4px 10px rgba(0,0,0,0.03)",

      appearance: "none",

      cursor: "pointer",

    }}

  >

    <option>

      Paiement à la livraison

    </option>

    <option>

      Orange Money

    </option>

    <option>

      MTN Mobile Money

    </option>

  </select>

  {/* Indicateur discret du moyen de paiement sélectionné */}
  <div
    key={paymentMethod}
    aria-live="polite"
    style={{
      display: "flex",
      alignItems: "center",
      gap: 10,
      width: "100%",
      minWidth: 0,
      boxSizing: "border-box",
      marginTop: 8,
      padding: "8px 10px",
      borderRadius: 10,
      border: "1px solid #edf0f4",
      background: "#fff",
      animation: "checkoutPaymentFade .2s ease both",
    }}
  >
    {paymentMethod === "Orange Money" ? (
      <div style={{ width: 36, height: 26, flex: "0 0 36px", borderRadius: 6, background: "#ff7900", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff" }}>
        <span style={{ fontSize: 10, lineHeight: 1, fontWeight: 900, letterSpacing: -.4 }}>orange</span>
        <span style={{ fontSize: 6, lineHeight: 1.2, fontWeight: 800, letterSpacing: .6 }}>MONEY</span>
      </div>
    ) : paymentMethod === "MTN Mobile Money" ? (
      <div style={{ width: 36, height: 26, flex: "0 0 36px", borderRadius: 6, background: "#ffcc00", display: "grid", placeItems: "center" }}>
        <span style={{ color: "#171717", fontSize: 11, fontWeight: 950, letterSpacing: -.5 }}>MTN</span>
      </div>
    ) : (
      <div style={{ width: 36, height: 26, flex: "0 0 36px", borderRadius: 6, background: "#eef4ff", color: "#2457a7", display: "grid", placeItems: "center" }}>
        <FaTruck style={{ fontSize: 15 }} />
      </div>
    )}
    <div style={{ minWidth: 0, flex: 1, color: "#475569", fontSize: 12, lineHeight: 1.35 }}>
      <span style={{ fontWeight: 750, color: "#253247" }}>{paymentMethod}</span>
      <span style={{ color: "#94a3b8" }}> · Moyen de paiement sélectionné</span>
    </div>
    <span aria-hidden="true" style={{ color: "#16a34a", fontSize: 14, fontWeight: 800 }}>✓</span>
  </div>
  <style>{`@keyframes checkoutPaymentFade { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }`}</style>

</div>

{/* COUPON */}

<div

  style={{

    display: "flex",

    flexDirection: mobile ? "column" : "row",

    gap: "12px",

    marginTop: "10px",

    width: "100%",

  }}

>

  <div

    style={{

      position: "relative",

      flex: 1,

      width: "100%",

      boxSizing: "border-box",

    }}

  >

    <FaTag

      style={{

        position: "absolute",

        top: "50%",

        left: "15px",

        transform: "translateY(-50%)",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        color: "#6b7280",

        fontSize: "15px",

        zIndex: 1,

      }}

    />

    <input

      type="text"

      className="checkout-coupon-input"

      placeholder="Code promo"

      value={coupon}

      onChange={(e) =>

        setCoupon(

          e.target.value

        )

      }

      style={{

        width: "100%",

        boxSizing: "border-box",

        padding: "15px 15px 15px 45px",

        borderRadius: "16px",

        border: "1px solid #e5e7eb",

        background:

          "linear-gradient(135deg,#ffffff,#f9fafb)",

        boxShadow:

          "0 4px 10px rgba(0,0,0,0.03)",

        outline: "none",

        fontSize: "15px",

        color: "#111827",

        WebkitTextFillColor: "#111827",

        caretColor: "var(--season-primary, #2563eb)",

        fontWeight: "600",

      }}

    />

  </div>

  <button

    type="button"

    onClick={applyCoupon}

    disabled={couponApplying || !coupon.trim()}

    style={{

      padding: "0 22px",

      minHeight: "56px",

      display: "inline-flex",

      alignItems: "center",

      justifyContent: "center",

      gap: "8px",

      border: "none",

      borderRadius: "16px",

      background:

        "linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",

      color: "white",

      width: mobile ? "100%" : "auto",

      fontWeight: "800",

      cursor: couponApplying || !coupon.trim() ? "not-allowed" : "pointer",

      opacity: couponApplying || !coupon.trim() ? 0.72 : 1,

      boxShadow:

        "0 8px 18px color-mix(in srgb, var(--season-primary, #2563eb) 25%, transparent)",

      transition: "0.3s",

      whiteSpace: "nowrap",

      boxSizing: "border-box",

    }}

    onMouseEnter={(e) => {

      e.currentTarget.style.transform =

        "translateY(-2px)";

    }}

    onMouseLeave={(e) => {

      e.currentTarget.style.transform =

        "translateY(0px)";

    }}

  >

    {couponApplying ? "Application..." : "🎁 Appliquer"}

  </button>

</div>

         </div>

{/* RIGHT */}

<div

  className="checkout-summary-card"
  style={cardStyle}

>

  <h2

    style={{

      display: "flex",

      alignItems: "center",

      gap: "12px",

      marginBottom: "25px",

      color: "#111827",

      fontSize: mobile ? "22px" : "28px",

      fontWeight: "800",

      flexWrap: "wrap",

    }}

  >

    <FaBoxOpen

      style={{

        color: "var(--season-primary, #2563eb)",

        fontSize: mobile ? "24px" : "28px",

        flexShrink: 0,

      }}

    />

    Votre commande

  </h2>

  {cart.length === 0 ? (

    <div

      style={{

        marginTop: "25px",

        padding: mobile ? "30px 20px" : "40px 25px",

        borderRadius: mobile ? "20px" : "24px",

        background:

          "linear-gradient(135deg,#ffffff,#f8fafc)",

        border: "1px solid #e5e7eb",

        textAlign: "center",

        boxShadow:

          "0 10px 25px rgba(0,0,0,0.05)",

        width: "100%",

        boxSizing: "border-box",

      }}

    >

      <FaShoppingCart

        style={{

          fontSize: mobile ? "50px" : "60px",

          color: "#cbd5e1",

          marginBottom: "15px",

        }}

      />

      <h2

        style={{

          margin: 0,

          color: "#111827",

          fontSize: mobile ? "22px" : "24px",

          fontWeight: "800",

          wordBreak: "break-word",

        }}

      >

        Votre panier est vide

      </h2>

      <p

        style={{

          marginTop: "12px",

          color: "#6b7280",

          fontSize: mobile ? "14px" : "15px",

          lineHeight: "1.6",

          maxWidth: "100%",

          wordBreak: "break-word",

          overflowWrap: "break-word",

        }}

      >

        Aucun produit n'est actuellement dans votre panier.

        Découvrez nos meilleures offres et ajoutez vos articles préférés.

      </p>

      <button

        onClick={() => navigate("/")}

        style={{

          marginTop: "20px",

          padding: "14px 25px",

          border: "none",

          borderRadius: "14px",

          background:

            "linear-gradient(135deg,var(--season-primary, #2563eb),var(--season-secondary, #3b82f6))",

          color: "white",

          fontWeight: "700",

          cursor: "pointer",

          width: mobile ? "100%" : "auto",

          boxSizing: "border-box",

        }}

      >

        Continuer mes achats

      </button>

    </div>

) : (

  <>

    {!cartReady ? (
      <div aria-label="Chargement du panier" aria-busy="true">
        {[0, 1].map((index) => (
          <div className="checkout-skeleton-card" key={`checkout-skeleton-${index}`}>
            <div className="checkout-skeleton checkout-skeleton-image" />
            <div style={{ minWidth: 0, paddingTop: 8 }}>
              <div className="checkout-skeleton checkout-skeleton-line" style={{ width: "78%" }} />
              <div className="checkout-skeleton checkout-skeleton-line" style={{ width: "48%", height: 17, marginTop: 18 }} />
              <div className="checkout-skeleton checkout-skeleton-line" style={{ width: "62%", marginTop: 20 }} />
            </div>
          </div>
        ))}
      </div>
    ) : cart.map((item) => (
      <article
        key={item._id}
        className="checkout-product-card"
      >
        <button
          type="button"
          className="checkout-product-image-button"
          onClick={() => navigate(`/product/${item._id}`)}
          aria-label={`Voir le produit ${item.name || ""}`}
          title="Voir la fiche produit"
        >
          <img
            src={item.image}
            alt={item.name || "Produit Konan Shopping"}
            loading="lazy"
            decoding="async"
          />
        </button>

        <div className="checkout-product-content">
          <button
            type="button"
            className="checkout-product-title"
            onClick={() => navigate(`/product/${item._id}`)}
            title="Ouvrir la fiche produit"
          >
            {item.name}
          </button>

          <p className="checkout-product-price">
            {item.price} FCFA
          </p>

          <div className="checkout-product-meta">
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "26px",
                padding: "4px 9px",
                borderRadius: "999px",
                background: "color-mix(in srgb, var(--season-primary, #2563eb) 9%, white)",
                color: "var(--season-primary, #2563eb)",
                fontSize: "11px",
                lineHeight: 1,
                fontWeight: 800,
              }}
            >
              <FaCheckCircle style={{ marginRight: "5px", flexShrink: 0 }} />
              Produit konanshopping
            </span>
          </div>

          <div className="checkout-product-quantity">
            <button
              type="button"
              onClick={() => updateQuantity(item._id, "minus")}
              aria-label={`Diminuer la quantité de ${item.name || "ce produit"}`}
              style={{
                borderRadius: "50%",
                border: "none",
                background: "color-mix(in srgb, var(--season-primary, #2563eb) 9%, white)",
                color: "var(--season-primary, #2563eb)",
                fontSize: "19px",
                fontWeight: "bold",
                cursor: "pointer",
              }}
            >
              −
            </button>

            <span
              style={{
                minWidth: "22px",
                textAlign: "center",
                fontWeight: 800,
                fontSize: "15px",
                color: "#111827",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {item.quantity}
            </span>

            <button
              type="button"
              onClick={() => updateQuantity(item._id, "plus")}
              aria-label={`Augmenter la quantité de ${item.name || "ce produit"}`}
              style={{
                borderRadius: "50%",
                border: "none",
                background: "linear-gradient(135deg,var(--season-primary, #2563eb),var(--season-secondary, #3b82f6))",
                color: "white",
                fontSize: "19px",
                fontWeight: "bold",
                cursor: "pointer",
              }}
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          className="checkout-product-remove"
          onClick={() => removeItem(item._id)}
          aria-label={`Retirer ${item.name || "ce produit"} du panier`}
          title="Retirer du panier"
          style={{
            position: "absolute",
            top: mobile ? "10px" : "14px",
            right: mobile ? "10px" : "14px",
            border: "none",
            background: "linear-gradient(135deg,#ef4444,#dc2626)",
            color: "white",
            borderRadius: "11px",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "15px",
            boxShadow: "0 4px 10px rgba(239,68,68,.18)",
          }}
        >
          <FaTrash style={{ fontSize: "13px" }} />
        </button>
      </article>
    ))}

{/* TOTAL */}

<div
  className="checkout-order-summary"
  style={{

    marginTop: "24px",

    background:

      "linear-gradient(135deg,#ffffff,color-mix(in srgb, var(--season-primary, #2563eb) 9%, white))",

    padding: mobile ? "22px" : "30px",

    borderRadius: mobile ? "22px" : "28px",

    boxShadow:

      "0 15px 35px color-mix(in srgb, var(--season-primary, #2563eb) 10%, transparent)",

    border:

      "1px solid rgba(255,255,255,0.8)",

    backdropFilter: "blur(12px)",

    position: "relative",

    overflow: "hidden",

    width: "100%",

    boxSizing: "border-box",

  }}

>

  {/* TOP LIGHT */}

  <div

    style={{

      position: "absolute",

      top: "-60px",

      right: "-60px",

      width: mobile ? "140px" : "180px",

      height: mobile ? "140px" : "180px",

      borderRadius: "50%",

      background:

        "color-mix(in srgb, var(--season-primary, #2563eb) 10%, transparent)",

      filter: "blur(10px)",

    }}

  />

  {/* HEADER */}

  <div

    style={{

      display: "flex",

      alignItems: "center",

      justifyContent: "space-between",

      gap: "15px",

      marginBottom: "25px",

      flexWrap: mobile ? "wrap" : "nowrap",

    }}

  >

    <div

      style={{

        flex: 1,

        minWidth: 0,

      }}

    >

      <p

        style={{

          margin: 0,

          color: "#6b7280",

          fontSize: mobile ? "12px" : "13px",

          fontWeight: "600",

        }}

      >

        💳 Résumé de la commande

      </p>

      <h2

        style={{

          margin: 0,

          marginTop: "4px",

          color: "#111827",

          fontSize: mobile ? "24px" : "30px",

          fontWeight: "900",

          wordBreak: "break-word",

        }}

      >

        Paiement sécurisé

      </h2>

    </div>

    <div

      style={{

        background:

          "linear-gradient(135deg,var(--season-primary, #2563eb),var(--season-secondary, #3b82f6))",

        width: mobile ? "55px" : "65px",

        height: mobile ? "55px" : "65px",

        borderRadius: "20px",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        flexShrink: 0,

        boxShadow:

          "0 10px 25px color-mix(in srgb, var(--season-primary, #2563eb) 25%, transparent)",

      }}

    >

      <FaWallet

        style={{

          color: "white",

          fontSize: mobile ? "24px" : "28px",

        }}

      />

    </div>

  </div>

  {/* SOUS TOTAL */}

<div

  style={{

    display: "flex",

    flexDirection: mobile ? "column" : "row",

    gap: "15px",

    justifyContent: "space-between",

    alignItems: mobile ? "flex-start" : "center",

    padding: "14px 0",

    borderBottom: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 22%, white)",

    width: "100%",

  }}

>

  <div

    style={{

      minWidth: 0,

    }}

  >

    <h3

      style={{

        margin: 0,

        color: "#374151",

        fontSize: "16px",

        fontWeight: "700",

        wordBreak: "break-word",

      }}

    >

      Sous-total

    </h3>

    <p

      style={{

        margin: 0,

        marginTop: "3px",

        fontSize: "12px",

        color: "#9ca3af",

      }}

    >

      Articles sélectionnés

    </p>

  </div>

  <h3

    style={{

      margin: 0,

      color: "#111827",

      fontWeight: "900",

      wordBreak: "break-word",

    }}

  >

    {total} FCFA

  </h3>

</div>

{/* LIVRAISON */}

<div

  style={{

    display: "flex",

    flexDirection: mobile ? "column" : "row",

    gap: "15px",

    justifyContent: "space-between",

    alignItems: mobile ? "flex-start" : "center",

    padding: "14px 0",

    borderBottom: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 22%, white)",

    width: "100%",

  }}

>

  <div

    style={{

      minWidth: 0,

    }}

  >

    <h3

      style={{

        margin: 0,

        color: "#374151",

        fontSize: "16px",

        fontWeight: "700",

        wordBreak: "break-word",

      }}

    >

      Livraison

    </h3>

    <p

      style={{

        margin: 0,

        marginTop: "3px",

        fontSize: "12px",

        color: "#9ca3af",

      }}

    >

      Expédition rapide Cameroun 🚚

    </p>

  </div>

  <h3

    style={{

      margin: 0,

      fontWeight: "900",

      color:

        shipping === 0

          ? "#16a34a"

          : "#111827",

      wordBreak: "break-word",

    }}

  >

      {!cityConfirmed || !city.trim()

        ? "En attente"

        : shipping === 0
        ? "Gratuite 🎉"
        : `${shipping.toLocaleString("fr-FR")} FCFA`}

  </h3>

</div>

  {/* RÉDUCTION */}

{discount > 0 && (

  <div

    style={{

      display: "flex",

      flexDirection: mobile ? "column" : "row",

      gap: "15px",

      justifyContent: "space-between",

      alignItems: mobile ? "flex-start" : "center",

      padding: "14px 0",

      borderBottom: "1px solid color-mix(in srgb, var(--season-primary, #2563eb) 22%, white)",

      width: "100%",

    }}

  >

    <div

      style={{

        minWidth: 0,

      }}

    >

      <h3

        style={{

          margin: 0,

          color: "#16a34a",

          fontSize: "16px",

          fontWeight: "700",

          wordBreak: "break-word",

        }}

      >

        Réduction

      </h3>

      <p

        style={{

          margin: 0,

          marginTop: "3px",

          fontSize: "12px",

          color: "#86efac",

        }}

      >

        Coupon appliqué ✅

      </p>

    </div>

    <h3

      style={{

        margin: 0,

        color: "#16a34a",

        fontWeight: "900",

        wordBreak: "break-word",

      }}

    >

      -{discount} FCFA

    </h3>

  </div>

)}

{/* TOTAL FINAL */}

<div

  style={{

    marginTop: "22px",

    padding: mobile ? "16px" : "22px",

    borderRadius: mobile ? "18px" : "22px",

    background:

      "linear-gradient(135deg,var(--season-primary, #2563eb),var(--season-secondary, #3b82f6))",

    display: "flex",

    justifyContent: "space-between",

    alignItems: "center",

    gap: "16px",

    width: "100%",

    boxSizing: "border-box",

    boxShadow:

      "0 12px 25px color-mix(in srgb, var(--season-primary, #2563eb) 22%, transparent)",

  }}

>

  {/* TEXTE */}

  <div

    style={{

      flex: 1,

      minWidth: 0,

    }}

  >

    <p

      style={{

        margin: 0,

        color: "rgba(255,255,255,0.75)",

        fontSize: "13px",

        fontWeight: "500",

      }}

    >

      Montant total

    </p>

    <h2

      style={{

        margin: "6px 0 0",

        color: "white",

        fontSize: mobile ? "24px" : "32px",

        fontWeight: "900",

        wordBreak: "break-word",

      }}

    >

      {finalTotal} FCFA

    </h2>

  </div>

  {/* ICÔNE */}

  <div

    style={{

      width: mobile ? "52px" : "62px",

      height: mobile ? "52px" : "62px",

      borderRadius: "16px",

      background: "rgba(255,255,255,0.18)",

      display: "flex",

      alignItems: "center",

      justifyContent: "center",

      flexShrink: 0,

    }}

  >

    <FaShieldAlt

      style={{

        color: "#fff",

        fontSize: mobile ? "24px" : "30px",

      }}

    />

  </div>

</div>

</div>

{/* RESULTAT DE LA VERIFICATION SERVEUR : visible pendant environ 3,5 secondes */}
{showOrderVerification && orderVerification && (
  <div
    role="alertdialog"
    aria-modal="true"
    aria-live="assertive"
    style={{ position: "fixed", inset: 0, zIndex: 100001, display: "grid", placeItems: "center", padding: "24px", background: "rgba(15,23,42,.78)", backdropFilter: "blur(7px)", boxSizing: "border-box" }}
  >
    <div style={{ width: "min(100%, 470px)", padding: mobile ? "28px 22px" : "36px", borderRadius: 24, background: "#fff", textAlign: "center", boxShadow: "0 24px 70px rgba(0,0,0,.24)", boxSizing: "border-box" }}>
      <div style={{ width: 76, height: 76, margin: "0 auto 18px", borderRadius: "50%", display: "grid", placeItems: "center", background: orderVerification.type === "accepted" ? "#dcfce7" : orderVerification.type === "rejected" ? "#fee2e2" : "#fef3c7", color: orderVerification.type === "accepted" ? "#15803d" : orderVerification.type === "rejected" ? "#b91c1c" : "#b45309", fontSize: 42, fontWeight: 900 }}>
        {orderVerification.type === "accepted" ? "✓" : orderVerification.type === "rejected" ? "×" : "!"}
      </div>
      <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1.5, color: "#64748b" }}>KONAN SHOPPING CAMEROUN</div>
      <h2 style={{ margin: "12px 0 9px", color: "#172033", fontSize: mobile ? 23 : 27, fontWeight: 900 }}>{orderVerification.title}</h2>
      <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.7 }}>{orderVerification.message}</p>
      <div style={{ width: "100%", height: 5, marginTop: 24, borderRadius: 99, background: "#e2e8f0", overflow: "hidden" }}>
        <div style={{ height: "100%", width: "100%", borderRadius: 99, background: orderVerification.type === "accepted" ? "#16a34a" : orderVerification.type === "rejected" ? "#dc2626" : "#d97706", animation: "checkoutVerificationProgress 3.5s linear forwards" }} />
      </div>
      <style>{`@keyframes checkoutVerificationProgress { from { transform: scaleX(1); transform-origin: left; } to { transform: scaleX(0); transform-origin: left; } }`}</style>
    </div>
  </div>
)}

{/* SUCCESS */}

{success && !showReceipt && (

  <div

    style={{

      background:

        "linear-gradient(135deg,#dcfce7,#bbf7d0)",

      color: "#166534",

      padding: mobile ? "18px" : "20px",

      borderRadius: "18px",

      marginTop: "25px",

      display: "flex",

      alignItems: mobile ? "flex-start" : "center",

      gap: "12px",

      fontWeight: "700",

      boxShadow:

        "0 8px 20px rgba(34,197,94,0.15)",

      width: "100%",

      boxSizing: "border-box",

    }}

  >

    <FaCheckCircle

      style={{

        fontSize: mobile ? "20px" : "22px",

        flexShrink: 0,

      }}

    />

    <span

      style={{

        wordBreak: "break-word",

      }}

    >

      Commande envoyée avec succès

    </span>

  </div>

)}

<div

  style={{

    background:

      "linear-gradient(135deg,color-mix(in srgb, var(--season-primary, #2563eb) 9%, white),color-mix(in srgb, var(--season-secondary, #3b82f6) 5%, white))",

    padding: mobile ? "16px" : "18px",

    borderRadius: "18px",

    marginTop: "25px",

    display: "flex",

    alignItems: mobile ? "flex-start" : "center",

    gap: "15px",

    width: "100%",

    boxSizing: "border-box",

  }}

>

  <FaLock

    style={{

      fontSize: mobile ? "22px" : "24px",

      color: "var(--season-primary, #2563eb)",

      flexShrink: 0,

    }}

  />

  <div

    style={{

      minWidth: 0,

    }}

  >

    <h4

      style={{

        margin: 0,

        wordBreak: "break-word",

      }}

    >

      Paiement sécurisé

    </h4>

    <p

      style={{

        margin: 0,

        color: "#6b7280",

        fontSize: "14px",

        wordBreak: "break-word",

      }}

    >

      Vos données sont protégées

    </p>

  </div>

</div>

{/* BUTTON */}

<button

  onClick={placeOrder}

  disabled={

    loading || cart.length === 0

  }

  style={{

    marginTop: "30px",

    width: "100%",

    padding: mobile ? "16px" : "17px",

    background:

      loading || cart.length === 0

        ? "#cbd5e1"

        : "linear-gradient(135deg,var(--season-secondary, #3b82f6),var(--season-primary, #2563eb))",

    color: "white",

    border: "none",

    borderRadius: "18px",

    fontSize: mobile ? "15px" : "16px",

    fontWeight: "800",

    cursor:

      loading || cart.length === 0

        ? "not-allowed"

        : "pointer",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    gap: "12px",

    flexWrap: "wrap",

    boxSizing: "border-box",

    boxShadow:

      loading || cart.length === 0

        ? "none"

        : "0 12px 25px color-mix(in srgb, var(--season-primary, #2563eb) 35%, transparent)",

    transition: "0.3s",

    letterSpacing: "0.5px",

    opacity:

      cart.length === 0

        ? 0.7

        : 1,

  }}

  onMouseEnter={(e) => {

    if (

      !loading &&

      cart.length > 0

    ) {

      e.currentTarget.style.transform =

        "translateY(-3px)";

      e.currentTarget.style.boxShadow =

        "0 18px 35px color-mix(in srgb, var(--season-primary, #2563eb) 45%, transparent)";

    }

  }}

  onMouseLeave={(e) => {

    e.currentTarget.style.transform =

      "translateY(0px)";

    e.currentTarget.style.boxShadow =

      loading || cart.length === 0

        ? "none"

        : "0 12px 25px color-mix(in srgb, var(--season-primary, #2563eb) 35%, transparent)";

  }}

>

  {loading ? (

    <>

      <FaSpinner />

      Envoi...

    </>

  ) : cart.length === 0 ? (

    <>

      <FaShoppingCart />

      Panier vide

    </>

  ) : (

    <>

      <FaCreditCard />

      Commander maintenant

      <FaRocket />

    </>

  )}

</button>

</>

)}

</div>

</div>

</div>

</>

);

}

// =========================

// STYLE

// =========================

const inputStyle = {

  width: "100%",

  maxWidth: "100%",

  overflow: "hidden",

  padding: "14px 16px",

  marginTop: "14px",

  borderRadius: "16px",

  border: "1px solid #e5e7eb",

  fontSize: "16px",

  minHeight: "56px",

  outline: "none",

  background: "#fff",

  boxSizing: "border-box",

  color: "#111827",

  boxShadow:

    "0 2px 8px rgba(0,0,0,0.03)",

  appearance: "none",

  WebkitAppearance: "none",

};

export default Checkout;