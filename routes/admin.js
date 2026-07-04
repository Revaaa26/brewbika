const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth");
const menuController = require("../controllers/menuController");
const adminController = require("../controllers/adminController");

// Use authMiddleware for all routes under this router
router.use(authMiddleware);

// Main dashboard routes (fix the login redirect issue)
router.get("/", adminController.getDashboard);
router.get("/dashboard", adminController.getDashboard);

// Category CRUD
router.get("/categories", menuController.getCategories);
router.post("/categories", menuController.createCategory);
router.post("/categories/:id", menuController.updateCategory);
router.post("/categories/:id/delete", menuController.deleteCategory);

// Product CRUD
router.get("/products", menuController.getProducts);
router.post("/products", menuController.createProduct);
router.post("/products/:id", menuController.updateProduct);
router.post("/products/:id/delete", menuController.deleteProduct);

// Table CRUD & QR Code Generation
router.get("/tables", adminController.getTables);
router.post("/tables", adminController.createTable);
router.post("/tables/:id/delete", adminController.deleteTable);

// Orders Management
router.get("/orders", adminController.getOrders);
router.post("/orders", adminController.createManualOrder);
router.post("/orders/:id/status", adminController.updateOrderStatus);
router.post("/orders/:id/pay", adminController.markOrderAsPaid);

// API endpoint for Cashier incoming orders polling
router.get("/orders/data", adminController.getOrdersJSON);

// Sales Reports
router.get("/reports", adminController.getReports);

// Figma sidebar mockup pages
router.get("/promo", adminController.getPromo);
router.get("/customers", adminController.getCustomers);
router.get("/settings", adminController.getSettings);

module.exports = router;
