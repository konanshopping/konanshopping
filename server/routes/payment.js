const express = require("express");

const axios = require("axios");

const crypto = require("crypto");

const jwt = require("jsonwebtoken");



const Product = require("../models/product");

const Coupon = require("../models/Coupon");

const User = require("../models/User");
const Order = require("../models/Order");
const PaymentIntent = require("../models/PaymentIntent");



const {

  rateLimit,

} = require("../middleware/security");



const router = express.Router();



// ======================================================

// 🔐 MONETBIL — CONFIGURATION SÉCURISÉE

// ======================================================



const MONETBIL_API_URL =

  process.env.MONETBIL_API_URL ||

  "https://api.monetbil.com/payment/v1/placePayment";



const MONETBIL_NOTIFY_URL =

  process.env.MONETBIL_NOTIFY_URL ||

  "https://konanshopping.com/api/payment/notify";



const MONETBIL_RETURN_URL =

  process.env.MONETBIL_RETURN_URL ||

  "https://konanshopping.com/checkout";



const MONETBIL_CANCEL_URL =

  process.env.MONETBIL_CANCEL_URL ||

  "https://konanshopping.com/checkout";



// ======================================================

// 🚦 RATE LIMIT

// ======================================================



const paymentCreationLimiter = rateLimit({

  name: "monetbil-create",

  windowMs: 10 * 60 * 1000,

  max: 15,

});



// ======================================================

// 🧹 VALIDATION

// ======================================================



function cleanString(value, maxLength = 200) {

  if (typeof value !== "string") return "";

  return value.trim().slice(0, maxLength);

}



function isValidAmount(value) {

  const amount = Number(value);

  return (

    Number.isFinite(amount) &&

    Number.isInteger(amount) &&

    amount > 0 &&

    amount <= 1000000000

  );

}



function normalizePhone(value) {

  if (typeof value !== "string") return "";



  const phone = value

    .trim()

    .replace(/\s+/g, "")

    .replace(/^\+/, "");



  if (!/^\d{9,15}$/.test(phone)) return "";

  return phone;

}



function isValidEmail(value) {

  if (typeof value !== "string") return false;

  const email = value.trim();

  if (email.length > 254) return false;

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

}



function getAuthenticatedUserId(req) {

  // Étape Cookie-only : le JWT utilisateur est lu uniquement depuis
  // le cookie HttpOnly ks_user_token.
  const token =
    typeof req.cookies?.ks_user_token === "string"
      ? req.cookies.ks_user_token.trim()
      : "";

  if (!token) return null;

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    const error = new Error("JWT_SECRET manquant");
    error.status = 503;
    throw error;
  }

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: process.env.JWT_ISSUER || "konanshopping",
      audience: process.env.JWT_AUDIENCE || "konanshopping-web",
    });

    const userId = String(payload?.sub || payload?.id || "").trim();
    if (!userId) return null;

    if (!/^[a-fA-F0-9]{24}$/.test(userId)) {
      const authError = new Error("Identifiant utilisateur invalide");
      authError.status = 401;
      throw authError;
    }

    return userId;
  } catch (error) {
    // Ne pas transformer une configuration serveur absente en erreur client.
    if (error?.status === 503) throw error;

    const authError = new Error("Authentification invalide");
    authError.status = 401;
    throw authError;
  }
}



// ======================================================

// 🔐 SIGNATURE MONETBIL

// ======================================================



function monetbilSign(serviceSecret, params) {

  const sortedKeys = Object.keys(params)

    .filter((key) => key !== "sign")

    .sort();



  let concatenated = "";



  for (const key of sortedKeys) {

    const value = params[key];



    if (value === undefined || value === null) continue;



    if (Array.isArray(value)) {

      for (const item of value) concatenated += String(item);

    } else {

      concatenated += String(value);

    }

  }



  return crypto

    .createHash("md5")

    .update(String(serviceSecret) + concatenated, "utf8")

    .digest("hex");

}



function verifyMonetbilSignature(params) {

  const secret = process.env.MONETBIL_SERVICE_SECRET;

  if (!secret) return false;



  const receivedSign =

    typeof params?.sign === "string"

      ? params.sign.trim().toLowerCase()

      : "";



  if (!/^[a-f0-9]{32}$/.test(receivedSign)) return false;



  const expectedSign = monetbilSign(secret, params).toLowerCase();



  return crypto.timingSafeEqual(

    Buffer.from(receivedSign, "utf8"),

    Buffer.from(expectedSign, "utf8")

  );

}



function validateMonetbilNotification(params) {

  if (!params || typeof params !== "object") {

    return { valid: false, reason: "Notification invalide" };

  }



  const expectedService = process.env.MONETBIL_SERVICE_KEY;



  if (!expectedService) {

    return { valid: false, reason: "MONETBIL_SERVICE_KEY manquant" };

  }



  if (String(params.service || "") !== String(expectedService)) {

    return { valid: false, reason: "Service Monetbil invalide" };

  }



  if (!verifyMonetbilSignature(params)) {

    return { valid: false, reason: "Signature Monetbil invalide" };

  }



  const status = String(params.status || "").trim().toLowerCase();

  const allowedStatuses = ["success", "cancelled", "failed"];



  if (!allowedStatuses.includes(status)) {

    return { valid: false, reason: "Statut Monetbil invalide" };

  }



  if (String(params.currency || "").trim().toUpperCase() !== "XAF") {

    return { valid: false, reason: "Devise Monetbil invalide" };

  }



  if (!params.transaction_id && !params.transaction_uuid) {

    return { valid: false, reason: "Transaction Monetbil absente" };

  }



  if (!params.payment_ref && !params.item_ref) {

    return { valid: false, reason: "Référence de paiement absente" };

  }



  if (!isValidAmount(params.amount)) {

    return { valid: false, reason: "Montant Monetbil invalide" };

  }



  return { valid: true, status };

}



// ======================================================

// 🔐 RECALCUL FINANCIER CÔTÉ SERVEUR

// ======================================================



async function calculateSecurePaymentAmount({

  itemsInput,

  city,

  couponCode,

  userId,

}) {

  if (!Array.isArray(itemsInput) || itemsInput.length < 1 || itemsInput.length > 50) {

    const error = new Error("Panier invalide");

    error.status = 400;

    throw error;

  }



  const normalizedItems = [];



  for (const item of itemsInput) {

    const productId = String(item?._id || item?.productId || "").trim();

    const quantity = Number(item?.quantity);



    if (!/^[a-fA-F0-9]{24}$/.test(productId)) {

      const error = new Error("Produit invalide");

      error.status = 400;

      throw error;

    }



    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {

      const error = new Error("Quantité invalide");

      error.status = 400;

      throw error;

    }



    const product = await Product.findById(productId)

      .select("name price image")

      .lean();



    if (!product) {

      const error = new Error("Produit introuvable");

      error.status = 400;

      throw error;

    }



    const serverPrice = Number(product.price);



    if (!Number.isFinite(serverPrice) || serverPrice < 0) {

      const error = new Error("Prix produit invalide");

      error.status = 400;

      throw error;

    }



    normalizedItems.push({

      productId: product._id,

      name: String(product.name || "Produit").slice(0, 200),

      image: String(product.image || "").slice(0, 2000),

      price: serverPrice,

      quantity,

    });

  }



  const subtotal = normalizedItems.reduce(

    (sum, item) => sum + Number(item.price) * Number(item.quantity),

    0

  );



  if (!Number.isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {

    const error = new Error("Sous-total invalide");

    error.status = 400;

    throw error;

  }



  const safeCity = String(city || "").trim().slice(0, 100);



  const shipping =

    subtotal >= 50000 ? 0 :

    safeCity === "" ? 0 :

    safeCity === "Douala" ? 2000 :

    safeCity === "Yaoundé" ? 1500 :

    safeCity === "Bafoussam" ? 2500 :

    3000;



  let discount = 0;

  const normalizedCouponCode = String(couponCode || "")

    .trim()

    .toUpperCase()

    .slice(0, 50);



  if (normalizedCouponCode) {

    if (!userId) {

      const error = new Error("Un compte est requis pour utiliser ce coupon");

      error.status = 400;

      throw error;

    }



    const user = await User.findById(userId)

      .select("usedCoupons registerDate orders")

      .lean();



    if (!user) {

      const error = new Error("Utilisateur introuvable");

      error.status = 400;

      throw error;

    }



    const coupon = await Coupon.findOne({

      code: normalizedCouponCode,

    }).lean();



    if (!coupon || !coupon.active) {

      const error = new Error("Coupon invalide");

      error.status = 400;

      throw error;

    }



    const usedCoupons = Array.isArray(user.usedCoupons)

      ? user.usedCoupons

      : [];



    if (usedCoupons.includes(coupon.code)) {

      const error = new Error("Vous avez déjà utilisé ce coupon");

      error.status = 400;

      throw error;

    }



    const registerDate = new Date(user.registerDate);



    if (Number.isNaN(registerDate.getTime())) {

      const error = new Error("Date d'inscription invalide");

      error.status = 400;

      throw error;

    }



    const expireDate = new Date(registerDate);



    switch (coupon.code) {

      case "LIVRAISON":

        expireDate.setDate(expireDate.getDate() + 1);

        break;

      case "KONAN10":

      case "WELCOME20":

        expireDate.setDate(expireDate.getDate() + 7);

        break;

      case "VIP50":

        expireDate.setDate(expireDate.getDate() + 30);

        break;

    }



    if (new Date() > expireDate) {

      const error = new Error("Coupon expiré");

      error.status = 400;

      throw error;

    }



    const usedCount = Number(coupon.usedCount || 0);

    const maxUses = Number(coupon.maxUses || 0);



    if (

      !Number.isFinite(usedCount) ||

      usedCount < 0 ||

      !Number.isFinite(maxUses) ||

      maxUses < 0 ||

      usedCount >= maxUses

    ) {

      const error = new Error("Coupon épuisé");

      error.status = 400;

      throw error;

    }



    const minPurchase = Number(coupon.minPurchase || 0);



    if (

      !Number.isFinite(minPurchase) ||

      minPurchase < 0 ||

      subtotal < minPurchase

    ) {

      const error = new Error(

        Number.isFinite(minPurchase) && minPurchase >= 0

          ? `Minimum ${minPurchase} FCFA requis`

          : "Configuration du coupon invalide"

      );

      error.status = 400;

      throw error;

    }



    const userOrders = Array.isArray(user.orders) ? user.orders : [];



    if (coupon.code === "WELCOME20" && userOrders.length > 0) {

      const error = new Error("Coupon réservé à la première commande");

      error.status = 400;

      throw error;

    }



    const discountValue = Number(coupon.discountValue);



    if (!Number.isFinite(discountValue) || discountValue < 0) {

      const error = new Error("Configuration du coupon invalide");

      error.status = 400;

      throw error;

    }



    if (coupon.discountType === "percent") {

      if (discountValue > 100) {

        const error = new Error("Configuration du coupon invalide");

        error.status = 400;

        throw error;

      }

      discount = subtotal * (discountValue / 100);

    } else {

      discount = discountValue;

    }



    discount = Math.min(Math.max(discount, 0), subtotal);

  }



  const calculatedTotal = Math.max(

    subtotal + shipping - discount,

    0

  );



  if (!Number.isFinite(calculatedTotal) || calculatedTotal <= 0 || calculatedTotal > 1000000000) {

    const error = new Error("Montant final invalide");

    error.status = 400;

    throw error;

  }



  const monetbilAmount = Math.round(calculatedTotal);



  if (!isValidAmount(monetbilAmount)) {

    const error = new Error("Montant Monetbil invalide");

    error.status = 400;

    throw error;

  }



  return {

    subtotal,

    shipping,

    discount,

    normalizedCouponCode,

    total: calculatedTotal,

    monetbilAmount,

    normalizedItems,

  };

}



// ======================================================
// 🔐 OUTILS DE SÉCURITÉ POUR LES INTENTIONS DE PAIEMENT
// ======================================================

const paymentStatusLimiter = rateLimit({
  name: "monetbil-status",
  windowMs: 10 * 60 * 1000,
  max: 90,
});

const paymentReceiptLimiter = rateLimit({
  name: "monetbil-receipt",
  windowMs: 10 * 60 * 1000,
  max: 45,
});

function sha256(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
}

function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

async function canAccessIntent(req, intent) {
  const rawToken = typeof req.get("x-payment-access-token") === "string"
    ? req.get("x-payment-access-token").trim()
    : "";

  if (rawToken && rawToken.length >= 40 && rawToken.length <= 200) {
    if (safeEqualHex(sha256(rawToken), intent.accessTokenHash)) return true;
  }

  try {
    const userId = getAuthenticatedUserId(req);
    return Boolean(userId && intent.userId && String(userId) === String(intent.userId));
  } catch (error) {
    if (error?.status === 503) throw error;
    return false;
  }
}

function buildMonetbilReturnUrl(paymentRef) {
  const configured = new URL(MONETBIL_RETURN_URL);
  if (configured.protocol !== "https:") {
    throw new Error("MONETBIL_RETURN_URL doit utiliser HTTPS");
  }
  configured.pathname = "/checkout";
  configured.search = "";
  configured.hash = "";
  configured.searchParams.set("payment_return", "1");
  configured.searchParams.set("payment_ref", paymentRef);
  return configured.toString();
}

function publicOrderPayload(order) {
  return {
    _id: String(order._id),
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    phone: order.phone,
    address: order.address,
    city: order.city,
    district: order.district,
    items: (order.items || []).map((item) => ({
      productId: item.productId,
      name: item.name,
      image: item.image,
      price: item.price,
      quantity: item.quantity,
    })),
    subtotal: order.subtotal,
    shipping: order.shipping,
    discount: order.discount,
    couponCode: order.couponCode,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentCurrency: order.paymentCurrency || "XAF",
    paymentConfirmedAt: order.paymentConfirmedAt,
    status: order.status,
    createdAt: order.createdAt,
  };
}

// Crée une seule commande après confirmation Monetbil.
// paymentRef est unique dans Order : il protège aussi contre les webhooks concurrents.
async function finalizePaidIntent(intent) {
  if (!intent || intent.paymentStatus !== "paid") return null;

  // accessTokenHash est défini select:false dans PaymentIntent.
  // On le recharge explicitement afin que le webhook et le retour navigateur
  // puissent rattacher ensuite une commande invitée au compte créé.
  if (intent.accessTokenHash === undefined) {
    intent = await PaymentIntent.findById(intent._id).select("+accessTokenHash");
  }
  if (!intent || intent.paymentStatus !== "paid") return null;

  const existing = await Order.findOne({ paymentRef: intent.paymentRef });
  if (existing) {
    if (existing.paymentStatus !== "paid") {
      throw new Error("Commande existante avec statut de paiement incohérent");
    }
    if (!intent.createdOrderId || String(intent.createdOrderId) !== String(existing._id)) {
      await PaymentIntent.updateOne(
        { _id: intent._id, paymentStatus: "paid" },
        { $set: { createdOrderId: existing._id } }
      );
    }
    return existing;
  }

  // Une commande invitée reçoit le hash du même jeton secret que celui
  // remis une seule fois au Checkout. Le jeton brut n'est jamais stocké.
  if (!intent.userId &&
      (typeof intent.accessTokenHash !== "string" ||
       !/^[a-f0-9]{64}$/i.test(intent.accessTokenHash))) {
    throw new Error("Jeton de rattachement invité invalide");
  }

  const orderData = {
    ...(intent.userId ? { userId: intent.userId } : {}),
    ...(!intent.userId ? { receiptTokenHash: intent.accessTokenHash } : {}),
    customerName: intent.customerName,
    phone: intent.phone,
    address: intent.address,
    city: intent.city,
    district: intent.district,
    items: (intent.items || []).map((item) => ({
      productId: String(item.productId),
      name: item.name,
      image: item.image || "",
      price: Number(item.price),
      quantity: Number(item.quantity),
    })),
    subtotal: intent.subtotal,
    shipping: intent.shipping,
    discount: intent.discount,
    couponCode: intent.couponCode || "",
    total: intent.total,
    paymentMethod: intent.paymentMethod,
    paymentStatus: "paid",
    paymentRef: intent.paymentRef,
    paymentTransactionId: intent.transactionId,
    paymentExpectedAmount: Math.round(Number(intent.total)),
    paymentCurrency: intent.paymentCurrency || "XAF",
    paymentConfirmedAt: intent.paymentConfirmedAt || new Date(),
    status: "En attente",
    ...(Number.isFinite(intent.location?.lat) && Number.isFinite(intent.location?.lng)
      ? { location: { lat: intent.location.lat, lng: intent.location.lng } }
      : {}),
  };

  let order;
  try {
    order = await Order.create(orderData);
  } catch (error) {
    // Une notification concurrente a pu créer la commande entre le find et create.
    if (error?.code === 11000) {
      order = await Order.findOne({ paymentRef: intent.paymentRef });
      if (!order || order.paymentStatus !== "paid") throw error;
    } else {
      throw error;
    }
  }

  await PaymentIntent.updateOne(
    { _id: intent._id, paymentStatus: "paid", createdOrderId: null },
    { $set: { createdOrderId: order._id } }
  );
  return order;
}

// ======================================================
// 💳 CRÉER UNE INTENTION DE PAIEMENT MONETBIL
// Aucune commande définitive n'est créée ici.
// ======================================================

router.post("/create", paymentCreationLimiter, async (req, res) => {
  let intent = null;
  try {
    const serviceKey = process.env.MONETBIL_SERVICE_KEY;
    const serviceSecret = process.env.MONETBIL_SERVICE_SECRET;
    if (!serviceKey || !serviceSecret) {
      return res.status(503).json({ success: false, error: "Service de paiement temporairement indisponible." });
    }

    const phone = normalizePhone(req.body?.phone);
    const name = cleanString(req.body?.name, 120);
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const address = cleanString(req.body?.address, 500);
    const city = cleanString(req.body?.city, 100);
    const district = cleanString(req.body?.district, 150);
    const paymentMethod = cleanString(req.body?.paymentMethod, 100);
    const couponCode = cleanString(req.body?.couponCode, 50);
    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!phone) return res.status(400).json({ success: false, error: "Numéro de téléphone invalide." });
    if (name.length < 2) return res.status(400).json({ success: false, error: "Nom invalide." });
    if (email && !isValidEmail(email)) return res.status(400).json({ success: false, error: "Adresse email invalide." });
    if (!address || !city || !district) {
      return res.status(400).json({ success: false, error: "Adresse, ville et quartier sont obligatoires." });
    }
    if (paymentMethod !== "Orange Money" && paymentMethod !== "MTN Mobile Money") {
      return res.status(400).json({ success: false, error: "Moyen de paiement invalide." });
    }

    const userId = getAuthenticatedUserId(req);
    const calculation = await calculateSecurePaymentAmount({ itemsInput, city, couponCode, userId });
    const clientAmount = Number(req.body?.amount);
    if (!Number.isFinite(clientAmount) || Math.round(clientAmount) !== calculation.monetbilAmount) {
      return res.status(400).json({ success: false, error: "Montant de paiement incorrect." });
    }

    const paymentRef = `KS-${Date.now()}-${crypto.randomBytes(16).toString("hex")}`;
    const accessToken = crypto.randomBytes(32).toString("hex");
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const hasValidLocation = Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

    intent = await PaymentIntent.create({
      paymentRef,
      ...(userId ? { userId } : {}),
      accessTokenHash: sha256(accessToken),
      customerName: name,
      phone,
      email,
      address,
      city,
      district,
      items: calculation.normalizedItems.map((item) => ({
        productId: String(item.productId), name: item.name, image: item.image,
        price: item.price, quantity: item.quantity,
      })),
      subtotal: calculation.subtotal,
      shipping: calculation.shipping,
      discount: calculation.discount,
      couponCode: calculation.normalizedCouponCode || "",
      total: calculation.total,
      paymentMethod,
      paymentCurrency: "XAF",
      ...(hasValidLocation ? { location: { lat, lng } } : {}),
      paymentStatus: "pending",
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const payload = {
      service: serviceKey,
      amount: calculation.monetbilAmount,
      currency: "XAF",
      phone,
      locale: "fr",
      country: "CM",
      item_ref: paymentRef,
      payment_ref: paymentRef,
      user: name,
      ...(email ? { email } : {}),
      notify_url: MONETBIL_NOTIFY_URL,
      return_url: buildMonetbilReturnUrl(paymentRef),
      cancel_url: MONETBIL_CANCEL_URL,
    };

    const response = await axios.post(MONETBIL_API_URL, payload, {
      headers: {
        Authorization: serviceSecret,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      timeout: 15000,
      maxContentLength: 1024 * 1024,
      maxBodyLength: 1024 * 1024,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    const data = response?.data;
    const paymentUrl = data?.payment_url || data?.url || data?.paymentUrl;
    if (!data || typeof data !== "object" || typeof paymentUrl !== "string") {
      // L'intention reste pending : Monetbil peut avoir accepté la demande malgré une réponse inhabituelle.
      return res.status(502).json({
        success: false,
        error: "Monetbil n'a pas retourné de lien de paiement exploitable. Vérifie le statut avant de recommencer.",
        payment_ref: paymentRef,
      });
    }

    let parsedPaymentUrl;
    try { parsedPaymentUrl = new URL(paymentUrl); }
    catch { return res.status(502).json({ success: false, error: "Lien Monetbil invalide." }); }
    if (parsedPaymentUrl.protocol !== "https:") {
      return res.status(502).json({ success: false, error: "Lien Monetbil non sécurisé refusé." });
    }

    res.set("Cache-Control", "no-store");
    return res.json({
      success: true,
      payment_url: parsedPaymentUrl.toString(),
      payment_ref: paymentRef,
      payment_access_token: accessToken,
      payment_status: "pending",
    });
  } catch (err) {
    const status = Number(err?.status);
    console.error("MONETBIL CREATE ERROR:", err?.response?.status || err?.code || status || "UNKNOWN");
    if (intent && Number(err?.response?.status) >= 400 && Number(err?.response?.status) < 500) {
      await PaymentIntent.updateOne({ _id: intent._id, paymentStatus: "pending" }, { $set: { paymentStatus: "failed" } }).catch(() => {});
    }
    if (status === 401) return res.status(401).json({ success: false, error: "Authentification invalide." });
    if (status === 503) return res.status(503).json({ success: false, error: "Configuration d'authentification indisponible." });
    if (status === 400) return res.status(400).json({ success: false, error: err.message || "Données de paiement invalides." });
    return res.status(502).json({ success: false, error: "Impossible de créer le paiement pour le moment." });
  }
});

// ======================================================
// 🔎 STATUT DU PAIEMENT — TOKEN CAPABILITY OU COMPTE
// ======================================================

router.get("/status/:paymentRef", paymentStatusLimiter, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, private");
    const paymentRef = cleanString(req.params.paymentRef, 150);
    if (!paymentRef) return res.status(400).json({ success: false, error: "Référence invalide." });

    const intent = await PaymentIntent.findOne({ paymentRef }).select("+accessTokenHash");
    if (!intent) return res.status(404).json({ success: false, error: "Paiement introuvable." });
    if (!(await canAccessIntent(req, intent))) {
      return res.status(403).json({ success: false, error: "Accès au paiement refusé." });
    }

    if (intent.paymentStatus === "pending" && intent.expiresAt && intent.expiresAt <= new Date()) {
      await PaymentIntent.updateOne({ _id: intent._id, paymentStatus: "pending" }, { $set: { paymentStatus: "expired" } });
      intent.paymentStatus = "expired";
    }

    let order = null;
    if (intent.paymentStatus === "paid") order = await finalizePaidIntent(intent);
    return res.json({
      success: true,
      paymentStatus: intent.paymentStatus,
      orderId: order ? String(order._id) : (intent.createdOrderId ? String(intent.createdOrderId) : null),
      orderNumber: order?.orderNumber || null,
    });
  } catch (err) {
    console.error("MONETBIL STATUS ERROR:", err?.message || "UNKNOWN");
    return res.status(err?.status || 500).json({ success: false, error: "Impossible de vérifier le paiement." });
  }
});

// ======================================================
// 🧾 REÇU — UNIQUEMENT APRÈS PAIEMENT CONFIRMÉ
// ======================================================

router.get("/receipt/:paymentRef", paymentReceiptLimiter, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, private");
    const paymentRef = cleanString(req.params.paymentRef, 150);
    const intent = await PaymentIntent.findOne({ paymentRef }).select("+accessTokenHash");
    if (!intent) return res.status(404).json({ success: false, error: "Paiement introuvable." });
    if (!(await canAccessIntent(req, intent))) {
      return res.status(403).json({ success: false, error: "Accès au reçu refusé." });
    }
    if (intent.paymentStatus !== "paid") {
      return res.status(409).json({ success: false, error: "Le paiement n'est pas encore confirmé." });
    }
    const order = await finalizePaidIntent(intent);
    if (!order || order.paymentStatus !== "paid") {
      return res.status(409).json({ success: false, error: "Commande payée en cours de finalisation." });
    }
    return res.json({ success: true, order: publicOrderPayload(order) });
  } catch (err) {
    console.error("MONETBIL RECEIPT ERROR:", err?.message || "UNKNOWN");
    return res.status(500).json({ success: false, error: "Impossible de récupérer le reçu." });
  }
});

// ======================================================
// 🔔 WEBHOOK MONETBIL — SOURCE DE VÉRITÉ DU PAIEMENT
// ======================================================

async function handleMonetbilNotification(req, res) {
  try {
    const sourceParams = req.method === "GET" ? req.query : req.body;
    const params = sourceParams && typeof sourceParams === "object" ? { ...sourceParams } : {};
    const validation = validateMonetbilNotification(params);
    if (!validation.valid) {
      return res.status(403).json({ success: false, error: "Notification de paiement refusée." });
    }

    const paymentRef = String(params.payment_ref || params.item_ref || "").trim();
    if (params.payment_ref && params.item_ref && String(params.payment_ref).trim() !== String(params.item_ref).trim()) {
      return res.status(403).json({ success: false, error: "Références de paiement incohérentes." });
    }
    if (!paymentRef || paymentRef.length > 150) return res.status(400).json({ success: false, error: "Référence invalide." });

    const transactionId = String(params.transaction_id || params.transaction_uuid || "").trim();
    if (!transactionId || transactionId.length > 200) return res.status(400).json({ success: false, error: "Transaction invalide." });

    const intent = await PaymentIntent.findOne({ paymentRef });
    if (!intent) return res.status(404).json({ success: false, error: "Intention de paiement introuvable." });

    const receivedAmount = Number(params.amount);
    const expectedAmount = Math.round(Number(intent.total));
    const receivedCurrency = String(params.currency || "").trim().toUpperCase();
    if (!Number.isSafeInteger(receivedAmount) || receivedAmount !== expectedAmount || receivedCurrency !== String(intent.paymentCurrency || "XAF").toUpperCase()) {
      return res.status(403).json({ success: false, error: "Montant ou devise incorrect." });
    }

    const transactionOwner = await PaymentIntent.findOne({ transactionId }).select("_id paymentRef").lean();
    if (transactionOwner && String(transactionOwner._id) !== String(intent._id)) {
      return res.status(409).json({ success: false, error: "Transaction déjà associée à un autre paiement." });
    }

    const nextStatus = validation.status === "success" ? "paid" : validation.status === "cancelled" ? "cancelled" : "failed";
    let updated = await PaymentIntent.findOneAndUpdate(
      { _id: intent._id, paymentStatus: "pending", expiresAt: { $gt: new Date() } },
      { $set: {
        paymentStatus: nextStatus,
        transactionId,
        ...(nextStatus === "paid" ? { paymentConfirmedAt: new Date() } : {}),
      } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      updated = await PaymentIntent.findById(intent._id);
      // Répétition du même webhook : succès idempotent.
      if (updated?.paymentStatus === nextStatus && updated?.transactionId === transactionId) {
        if (nextStatus === "paid") await finalizePaidIntent(updated);
        return res.sendStatus(200);
      }
      // Ne jamais transformer un statut terminal en un autre statut via un webhook tardif.
      return res.sendStatus(200);
    }

    if (nextStatus === "paid") await finalizePaidIntent(updated);
    console.log("Monetbil notification traitée:", {
      paymentRef,
      status: nextStatus,
      transactionId: transactionId.slice(0, 80),
    });
    return res.sendStatus(200);
  } catch (err) {
    console.error("MONETBIL NOTIFY ERROR:", err?.message || "UNKNOWN");
    return res.status(500).json({ success: false, error: "Erreur de traitement de la notification." });
  }
}

router.post("/notify", handleMonetbilNotification);
router.get("/notify", handleMonetbilNotification);

module.exports = router;
