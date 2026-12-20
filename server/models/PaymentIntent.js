const mongoose = require("mongoose");

// ======================================================
// PAYMENT INTENT — KONAN SHOPPING CAMEROUN
// Stockage temporaire d'une tentative Monetbil.
// Aucune commande définitive n'est créée à cette étape.
// ======================================================

const PaymentIntentItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true, maxlength: 100 },
    name: { type: String, required: true, trim: true, maxlength: 250 },
    image: { type: String, default: "", trim: true, maxlength: 2000 },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 100, validate: Number.isInteger },
  },
  { _id: false }
);

const PaymentIntentSchema = new mongoose.Schema(
  {
    paymentRef: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      maxlength: 150,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    // Le jeton brut n'est jamais stocké : seul son SHA-256 est conservé.
    accessTokenHash: {
      type: String,
      required: true,
      select: false,
      maxlength: 64,
    },

    customerName: { type: String, required: true, trim: true, maxlength: 150 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    email: { type: String, default: "", trim: true, lowercase: true, maxlength: 254 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    district: { type: String, required: true, trim: true, maxlength: 150 },

    items: { type: [PaymentIntentItemSchema], required: true, validate: v => Array.isArray(v) && v.length > 0 },

    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: "", trim: true, maxlength: 100 },
    total: { type: Number, required: true, min: 1 },

    paymentMethod: {
      type: String,
      required: true,
      enum: ["Orange Money", "MTN Mobile Money"],
    },
    paymentCurrency: { type: String, default: "XAF", uppercase: true, trim: true, maxlength: 3 },

    location: {
      lat: { type: Number, default: null, min: -90, max: 90 },
      lng: { type: Number, default: null, min: -180, max: 180 },
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled", "expired"],
      default: "pending",
      index: true,
    },

    transactionId: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      trim: true,
      maxlength: 200,
    },

    createdOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      index: true,
    },

    paymentConfirmedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  {
    timestamps: true,
    versionKey: "__v",
    minimize: false,
  }
);

PaymentIntentSchema.index({ paymentStatus: 1, expiresAt: 1 });

module.exports =
  mongoose.models.PaymentIntent || mongoose.model("PaymentIntent", PaymentIntentSchema);
