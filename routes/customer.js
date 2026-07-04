const express = require("express");
const router = express.Router();
const customerController = require("../controllers/customerController");

// Customer menu page (reads table from query or session)
router.get("/order", customerController.getMenu);

// Checkout order (submits cart data as JSON)
router.post("/order/checkout", customerController.checkout);

// Simulated payment page
router.get("/order/payment/:id", customerController.getPaymentPage);

// Confirm payment completion
router.post("/order/pay/:id", customerController.confirmPayment);

// Order status page (tracking progress)
router.get("/order/status/:id", customerController.getStatusPage);

// JSON API for customer status page polling
router.get("/order/status/data/:id", customerController.getStatusJSON);

module.exports = router;
