const express = require("express");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { authMiddleware } = require("../middleware/auth");

const router = express.Router();

// GET /payments/config — publishable key for the website's Stripe Payment Element
router.get("/config", authMiddleware, (req, res) => {
  res.json({ publishableKey: process.env.STRIPE_PUBLISHABLE_KEY });
});

// POST /payments/create-intent
// Web equivalent of the app's POST /payment-sheet: creates a PaymentIntent and returns its client
// secret for the Payment Element. After the payment succeeds the website records it with
// POST /transactions/payment (or POST /shop/order for shop checkout).
router.post("/create-intent", authMiddleware, async (req, res) => {
  try {
    const { amount, currency = "usd", customerName } = req.body;
    const value = Math.round(parseFloat(amount) * 100);
    if (!value || value <= 0) {
      return res.status(400).json({ error: "A positive amount is required" });
    }

    const customer = await stripe.customers.create({
      name: customerName || req.user.email,
      metadata: { source: "bstack-bank-web" },
    });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: value,
      currency: String(currency).toLowerCase(),
      customer: customer.id,
      automatic_payment_methods: { enabled: true },
      metadata: { integration: "bstack-bank-web", userId: req.user.userId },
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    });
  } catch (err) {
    console.error("Stripe error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /payments/verify — confirm a PaymentIntent actually succeeded before recording it
router.post("/verify", authMiddleware, async (req, res) => {
  try {
    const { paymentIntentId } = req.body;
    if (!paymentIntentId || !paymentIntentId.startsWith("pi_")) {
      return res.status(400).json({ error: "paymentIntentId is required" });
    }
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
    res.json({
      verified: pi.status === "succeeded",
      status: pi.status,
      amount: pi.amount / 100,
    });
  } catch (err) {
    console.error("Stripe verify error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
