
const mongoose = require("mongoose");

const CartSchema = new mongoose.Schema({

  userId: {

    type: mongoose.Schema.Types.ObjectId,

    ref: "User",

    required: true,

  },

  productId: {

    type: mongoose.Schema.Types.ObjectId,

    ref: "Product",

    required: true,

  },

  quantity: {

    type: Number,

    required: true,

    min: 1,

    max: 100,

    validate: {

      validator: Number.isInteger,

      message: "La quantité doit être un nombre entier.",

    },

  },

}, {

  timestamps: true,

});

// Empêche les doublons pour un même utilisateur et un même produit.
CartSchema.index(
  {
    userId: 1,
    productId: 1,
  },
  {
    unique: true,
    name: "unique_user_product_cart",
  }
);

module.exports = mongoose.model(
  "Cart",
  CartSchema
);
