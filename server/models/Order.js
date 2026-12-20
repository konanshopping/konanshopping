const mongoose = require("mongoose");
const crypto = require("crypto");

// ======================================================
// 📦 ORDER SCHEMA — KONAN SHOPPING
// Les champs existants et leur fonctionnement sont conservés.
// Les nouveaux champs servent au suivi du paiement et aux reçus.
// ======================================================

function generateOrderNumber() {
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const random = crypto.randomBytes(5).toString("hex").toUpperCase();
  return `KS-${y}${m}${d}-${random}`;
}

const OrderSchema = new mongoose.Schema({
  // ====================================================
  // 👤 CLIENT
  // ====================================================
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

  customerName: {
    type: String,
    default: "",
    trim: true,
    maxlength: 150,
  },

  phone: {
    type: String,
    default: "",
    trim: true,
    maxlength: 30,
  },

  address: {
    type: String,
    default: "",
    trim: true,
    maxlength: 500,
  },

  city: {
    type: String,
    default: "",
    trim: true,
    maxlength: 100,
  },

  district: {
    type: String,
    default: "",
    trim: true,
    maxlength: 150,
  },

  // ====================================================
  // 📦 PRODUITS
  // ====================================================
  items: [
    {
      productId: {
        type: String,
        default: "",
        trim: true,
        maxlength: 100,
      },

      name: {
        type: String,
        default: "",
        trim: true,
        maxlength: 250,
      },

      image: {
        type: String,
        default: "",
        trim: true,
        maxlength: 2000,
      },

      price: {
        type: Number,
        default: 0,
        min: 0,
      },

      quantity: {
        type: Number,
        default: 1,
        min: 1,
        max: 100,
        validate: {
          validator: Number.isInteger,
          message: "La quantité doit être un nombre entier.",
        },
      },
    },
  ],

  // ====================================================
  // 💰 TOTAUX — valeurs calculées et validées côté serveur
  // ====================================================
  subtotal: {
    type: Number,
    default: 0,
    min: 0,
  },

  shipping: {
    type: Number,
    default: 0,
    min: 0,
  },

  discount: {
    type: Number,
    default: 0,
    min: 0,
  },

  couponCode: {
    type: String,
    default: "",
    trim: true,
    maxlength: 100,
  },

  total: {
    type: Number,
    default: 0,
    min: 0,
  },

  // ====================================================
  // 🧾 IDENTIFICATION ET AUTHENTICITÉ DU REÇU
  // ====================================================
  orderNumber: {
    type: String,
    required: true,
    unique: true,
    index: true,
    immutable: true,
    default: generateOrderNumber,
    trim: true,
    maxlength: 40,
  },

  // Hash uniquement : le jeton brut d'accès invité ne doit pas
  // être conservé dans MongoDB.
  receiptTokenHash: {
    type: String,
    default: undefined,
    select: false,
    index: true,
    maxlength: 128,
  },

  // HMAC calculé côté serveur à partir d'un instantané canonique.
  receiptIntegrityHash: {
    type: String,
    default: "",
    select: false,
    maxlength: 128,
  },

  // ====================================================
  // 💳 PAIEMENT
  // ====================================================
  paymentMethod: {
    type: String,
    default: "Paiement à la livraison",
    trim: true,
    maxlength: 100,
  },

  paymentStatus: {
    type: String,
    enum: ["not_required", "pending", "paid", "failed", "cancelled"],
    default: "not_required",
    index: true,
  },

  paymentRef: {
    type: String,
    default: undefined,
    unique: true,
    sparse: true,
    trim: true,
    maxlength: 150,
  },

  paymentTransactionId: {
    type: String,
    default: undefined,
    unique: true,
    sparse: true,
    trim: true,
    maxlength: 200,
  },

  paymentExpectedAmount: {
    type: Number,
    default: null,
    min: 0,
  },

  paymentCurrency: {
    type: String,
    default: "XAF",
    trim: true,
    uppercase: true,
    maxlength: 3,
  },

  paymentConfirmedAt: {
    type: Date,
    default: null,
  },

  // ====================================================
  // 📍 POSITION DU CLIENT
  // ====================================================
  location: {
    lat: {
      type: Number,
      default: null,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      default: null,
      min: -180,
      max: 180,
    },
  },

  // ====================================================
  // 📍 POSITION DU LIVREUR
  // ====================================================
  driverLocation: {
    lat: {
      type: Number,
      default: null,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      default: null,
      min: -180,
      max: 180,
    },
    updatedAt: {
      type: Date,
      default: null,
    },
  },

  // ====================================================
  // 🚚 LIVREUR ASSIGNÉ
  // ====================================================
  assignedDriver: {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
    },
    name: {
      type: String,
      default: "",
      trim: true,
      maxlength: 150,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: 30,
    },
    photo: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    vehicle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100,
    },
    plate: {
      type: String,
      default: "",
      trim: true,
      maxlength: 50,
    },
  },

  // ====================================================
  // 🔐 QR UNIQUE DE LIVRAISON
  // ====================================================
  deliveryQrToken: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
    trim: true,
    maxlength: 500,
  },

  // ====================================================
  // 📷 QR UTILISÉ
  // ====================================================
  deliveryQrUsedAt: {
    type: Date,
    default: null,
  },

  // ====================================================
  // 🕐 ACCEPTATION
  // ====================================================
  acceptedAt: {
    type: Date,
    default: null,
  },

  // ====================================================
  // ✅ LIVRAISON
  // ====================================================
  deliveredAt: {
    type: Date,
    default: null,
  },

  // ====================================================
  // 📦 STATUT OPÉRATIONNEL EXISTANT
  // ====================================================
  status: {
    type: String,
    default: "En attente",
    trim: true,
    maxlength: 50,
  },

  // ====================================================
  // 📅 CRÉATION
  // ====================================================
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Order", OrderSchema);
