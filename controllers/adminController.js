const db = require("../config/database");

// --- DASHBOARD ---
exports.getDashboard = (req, res) => {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

    // 1. Total Sales Today
    const qSales = "SELECT SUM(total_price) as total_sales FROM orders WHERE payment_status = 'paid' AND DATE(created_at) = CURDATE()";
    // 2. Total Orders Today
    const qOrders = "SELECT COUNT(*) as total_orders FROM orders WHERE DATE(created_at) = CURDATE()";
    // 3. New Customers Today
    const qCustomers = "SELECT COUNT(DISTINCT customer_name) as total_customers FROM orders WHERE DATE(created_at) = CURDATE() AND customer_name IS NOT NULL AND customer_name != ''";
    // 4. Average Sale Today
    const qAvgSale = "SELECT AVG(total_price) as avg_sale FROM orders WHERE payment_status = 'paid' AND DATE(created_at) = CURDATE()";
    // 5. Payment Methods Distribution
    const qPayment = "SELECT payment_method, COUNT(*) as count FROM orders WHERE payment_status = 'paid' AND DATE(created_at) = CURDATE() GROUP BY payment_method";
    // 6. Hourly orders chart (past 24h or today)
    const qHourly = `
        SELECT HOUR(created_at) as hour, COUNT(*) as count 
        FROM orders 
        WHERE DATE(created_at) = CURDATE() 
        GROUP BY HOUR(created_at) 
        ORDER BY hour ASC
    `;

    db.query(qSales, (err, rSales) => {
        if (err) return res.status(500).send("Database error");
        db.query(qOrders, (err, rOrders) => {
            if (err) return res.status(500).send("Database error");
            db.query(qCustomers, (err, rCustomers) => {
                if (err) return res.status(500).send("Database error");
                db.query(qAvgSale, (err, rAvgSale) => {
                    if (err) return res.status(500).send("Database error");
                    db.query(qPayment, (err, rPayment) => {
                        if (err) return res.status(500).send("Database error");
                        db.query(qHourly, (err, rHourly) => {
                            if (err) return res.status(500).send("Database error");

                            // Process hourly statistics (fill all 24 hours)
                            const hourlyData = Array(24).fill(0);
                            rHourly.forEach(row => {
                                hourlyData[row.hour] = row.count;
                            });

                            // Process metrics defaults
                            const totalSales = rSales[0].total_sales || 0;
                            const totalOrders = rOrders[0].total_orders || 0;
                            const newCustomers = rCustomers[0].total_customers || 0;
                            const avgSale = rAvgSale[0].avg_sale || 0;

                            res.render("admin/dashboard", {
                                title: "Dashboard",
                                currentRoute: "dashboard",
                                stats: {
                                    totalSales,
                                    totalOrders,
                                    newCustomers,
                                    avgSale
                                },
                                payments: rPayment,
                                hourlyData: JSON.stringify(hourlyData),
                                success_msg: req.session.success_msg || "",
                                error_msg: req.session.error_msg || ""
                            });

                            req.session.success_msg = null;
                            req.session.error_msg = null;
                        });
                    });
                });
            });
        });
    });
};

// --- TABLES MANAGEMENT ---
exports.getTables = (req, res) => {
    db.query("SELECT * FROM tables ORDER BY table_number ASC", (err, tables) => {
        if (err) return res.status(500).send("Database error");
        
        // QR Code URL helper: we'll generate the URL that customers scan
        // In local development, it will point to http://localhost:3000/order?table=table_number
        const baseUrl = `${req.protocol}://${req.get('host')}/order?table=`;

        res.render("admin/tables", {
            title: "Kelola Meja",
            currentRoute: "tables",
            tables: tables,
            baseUrl: baseUrl,
            success_msg: req.session.success_msg || "",
            error_msg: req.session.error_msg || ""
        });
        req.session.success_msg = null;
        req.session.error_msg = null;
    });
};

exports.createTable = (req, res) => {
    const { table_number } = req.body;
    if (!table_number || table_number.trim() === "") {
        req.session.error_msg = "Nomor meja wajib diisi!";
        return res.redirect("/admin/tables");
    }

    db.query("INSERT INTO tables (table_number) VALUES (?)", [table_number.trim()], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal menambahkan meja. Mungkin nomor meja sudah terdaftar.";
        } else {
            req.session.success_msg = "Meja berhasil ditambahkan!";
        }
        res.redirect("/admin/tables");
    });
};

exports.deleteTable = (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM tables WHERE id = ?", [id], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal menghapus meja.";
        } else {
            req.session.success_msg = "Meja berhasil dihapus!";
        }
        res.redirect("/admin/tables");
    });
};

// --- ORDERS MANAGEMENT ---
exports.getOrders = (req, res) => {
    // Get active products for cashier manual order input
    db.query("SELECT * FROM products WHERE is_available = 1 ORDER BY name ASC", (err, products) => {
        if (err) return res.status(500).send("Database error");
        
        db.query("SELECT * FROM tables ORDER BY table_number ASC", (err, tables) => {
            if (err) return res.status(500).send("Database error");

            res.render("admin/orders", {
                title: "Pesanan Masuk",
                currentRoute: "orders",
                products: products,
                tables: tables,
                success_msg: req.session.success_msg || "",
                error_msg: req.session.error_msg || ""
            });
            req.session.success_msg = null;
            req.session.error_msg = null;
        });
    });
};

// JSON API endpoint for fetching active orders with details (Polling)
exports.getOrdersJSON = (req, res) => {
    // Fetch all active orders (not completed/cancelled or completed today so cashier can view recent ones)
    const qOrders = `
        SELECT * FROM orders 
        WHERE status IN ('pending', 'preparing')
           OR (status = 'completed' AND DATE(created_at) = CURDATE())
        ORDER BY 
          CASE status
            WHEN 'pending' THEN 1
            WHEN 'preparing' THEN 2
            WHEN 'completed' THEN 3
            ELSE 4
          END,
          created_at DESC
    `;

    db.query(qOrders, (err, orders) => {
        if (err) return res.status(500).json({ error: err.message });

        if (orders.length === 0) {
            return res.json({ orders: [] });
        }

        const orderIds = orders.map(o => o.id);
        const qItems = `
            SELECT oi.*, p.name as product_name 
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id IN (${orderIds.join(",")})
        `;

        db.query(qItems, (err, items) => {
            if (err) return res.status(500).json({ error: err.message });

            // Group items by order_id
            const itemsByOrder = {};
            items.forEach(item => {
                if (!itemsByOrder[item.order_id]) {
                    itemsByOrder[item.order_id] = [];
                }
                itemsByOrder[item.order_id].push(item);
            });

            // Map items to orders
            const ordersWithItems = orders.map(order => ({
                ...order,
                items: itemsByOrder[order.id] || []
            }));

            res.json({ orders: ordersWithItems });
        });
    });
};

// Create an order manually by Cashier
exports.createManualOrder = (req, res) => {
    const { customer_name, table_number, payment_method, products_json } = req.body;
    let items = [];
    try {
        items = JSON.parse(products_json);
    } catch(e) {
        req.session.error_msg = "Format item pesanan salah.";
        return res.redirect("/admin/orders");
    }

    if (!items || items.length === 0) {
        req.session.error_msg = "Pesanan harus memiliki minimal 1 produk.";
        return res.redirect("/admin/orders");
    }

    // Fetch product details to calculate correct price
    const productIds = items.map(i => i.product_id);
    db.query(`SELECT id, name, price FROM products WHERE id IN (${productIds.join(",")})`, (err, dbProducts) => {
        if (err || dbProducts.length === 0) {
            req.session.error_msg = "Terjadi kesalahan memuat harga produk.";
            return res.redirect("/admin/orders");
        }

        const priceMap = {};
        const nameMap = {};
        dbProducts.forEach(p => {
            priceMap[p.id] = parseFloat(p.price);
            nameMap[p.id] = p.name;
        });

        // Calculate total
        let total_price = 0;
        const finalItems = items.map(item => {
            const price = priceMap[item.product_id];
            const qty = parseInt(item.quantity);
            total_price += price * qty;
            return {
                product_id: item.product_id,
                product_name: nameMap[item.product_id],
                quantity: qty,
                price: price,
                notes: item.notes || ""
            };
        });

        // Insert Order
        const orderData = {
            table_number: table_number || "Kasir",
            customer_name: customer_name || "Pelanggan Kasir",
            total_price: total_price,
            status: "preparing",
            payment_status: "paid", // Cashier orders are assumed paid instantly
            payment_method: payment_method || "cash"
        };

        db.query(
            "INSERT INTO orders (table_number, customer_name, total_price, status, payment_status, payment_method) VALUES (?, ?, ?, ?, ?, ?)",
            [orderData.table_number, orderData.customer_name, orderData.total_price, orderData.status, orderData.payment_status, orderData.payment_method],
            (err, result) => {
                if (err) {
                    console.error(err);
                    req.session.error_msg = "Gagal membuat pesanan.";
                    return res.redirect("/admin/orders");
                }

                const orderId = result.insertId;

                // Insert Order Items
                const orderItemsData = finalItems.map(item => [
                    orderId,
                    item.product_id,
                    item.product_name,
                    item.quantity,
                    item.price,
                    item.notes
                ]);

                db.query(
                    "INSERT INTO order_items (order_id, product_id, product_name, quantity, price, notes) VALUES ?",
                    [orderItemsData],
                    (err) => {
                        if (err) {
                            console.error(err);
                            req.session.error_msg = "Gagal memasukkan produk pesanan.";
                        } else {
                            req.session.success_msg = "Pesanan manual berhasil dibuat!";
                        }
                        res.redirect("/admin/orders");
                    }
                );
            }
        );
    });
};

// Update order status
exports.updateOrderStatus = (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'preparing', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: "Status tidak valid" });
    }

    db.query("UPDATE orders SET status = ? WHERE id = ?", [status, id], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: "Database error" });
        }
        res.json({ success: true, message: `Status berhasil diubah ke ${status}` });
    });
};

// Mark order as paid
exports.markOrderAsPaid = (req, res) => {
    const { id } = req.params;

    db.query("UPDATE orders SET payment_status = 'paid' WHERE id = ?", [id], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: "Database error" });
        }
        res.json({ success: true, message: "Pesanan berhasil ditandai Lunas" });
    });
};

// --- SALES REPORTS ---
exports.getReports = (req, res) => {
    // Default to this month
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10);

    const startDate = req.query.start_date || firstDay;
    const endDate = req.query.end_date || lastDay;

    // Report stats
    const qStats = `
        SELECT 
            COUNT(*) as total_orders,
            SUM(CASE WHEN payment_status = 'paid' THEN total_price ELSE 0 END) as total_revenue,
            SUM(CASE WHEN payment_status = 'paid' THEN discount ELSE 0 END) as total_discounts,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders
        FROM orders
        WHERE DATE(created_at) BETWEEN ? AND ?
    `;

    // Order list for reports
    const qOrders = `
        SELECT * FROM orders 
        WHERE DATE(created_at) BETWEEN ? AND ?
        ORDER BY created_at DESC
    `;

    db.query(qStats, [startDate, endDate], (err, rStats) => {
        if (err) return res.status(500).send("Database error");
        db.query(qOrders, [startDate, endDate], (err, rOrders) => {
            if (err) return res.status(500).send("Database error");

            const stats = {
                totalOrders: rStats[0].total_orders || 0,
                totalRevenue: rStats[0].total_revenue || 0,
                totalDiscounts: rStats[0].total_discounts || 0,
                completedOrders: rStats[0].completed_orders || 0,
                cancelledOrders: rStats[0].cancelled_orders || 0
            };

            if (rOrders.length === 0) {
                res.render("admin/reports", {
                    title: "Laporan Penjualan",
                    currentRoute: "reports",
                    stats,
                    orders: [],
                    startDate,
                    endDate,
                    success_msg: req.session.success_msg || "",
                    error_msg: req.session.error_msg || ""
                });
                req.session.success_msg = null;
                req.session.error_msg = null;
                return;
            }

            const orderIds = rOrders.map(o => o.id);
            const qItems = `
                SELECT oi.*, p.name as fallback_product_name 
                FROM order_items oi
                LEFT JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id IN (${orderIds.join(",")})
            `;
            db.query(qItems, (err, rItems) => {
                if (err) return res.status(500).send("Database error");

                const itemsMap = {};
                rItems.forEach(item => {
                    if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
                    itemsMap[item.order_id].push(item);
                });

                rOrders.forEach(order => {
                    order.items = itemsMap[order.id] || [];
                });

                res.render("admin/reports", {
                    title: "Laporan Penjualan",
                    currentRoute: "reports",
                    stats,
                    orders: rOrders,
                    startDate,
                    endDate,
                    success_msg: req.session.success_msg || "",
                    error_msg: req.session.error_msg || ""
                });
                req.session.success_msg = null;
                req.session.error_msg = null;
            });
        });
    });
};

// Render Promo Page mockup
exports.getPromo = (req, res) => {
    res.render("admin/promo", {
        title: "Promo",
        currentRoute: "promo",
        success_msg: req.session.success_msg || "",
        error_msg: req.session.error_msg || ""
    });
    req.session.success_msg = null;
    req.session.error_msg = null;
};

// Render Customers Page mockup
exports.getCustomers = (req, res) => {
    res.render("admin/customers", {
        title: "Customers",
        currentRoute: "customers",
        success_msg: req.session.success_msg || "",
        error_msg: req.session.error_msg || ""
    });
    req.session.success_msg = null;
    req.session.error_msg = null;
};

// Render Settings Page mockup
exports.getSettings = (req, res) => {
    res.render("admin/settings", {
        title: "Pengaturan",
        currentRoute: "settings",
        success_msg: req.session.success_msg || "",
        error_msg: req.session.error_msg || ""
    });
    req.session.success_msg = null;
    req.session.error_msg = null;
};
