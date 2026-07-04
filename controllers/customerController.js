const db = require("../config/database");

// Render public menu page
exports.getMenu = (req, res) => {
    // If a table number is provided in the query string, save it in the session
    if (req.query.table) {
        req.session.table_number = req.query.table;
    }

    const tableNumber = req.session.table_number || "Takeaway";

    // Fetch categories and active products
    db.query("SELECT * FROM categories ORDER BY name ASC", (err, categories) => {
        if (err) return res.status(500).send("Database error");

        db.query("SELECT * FROM products WHERE is_available = 1 ORDER BY name ASC", (err, products) => {
            if (err) return res.status(500).send("Database error");

            res.render("customer/menu", {
                title: "Menu BrewBika",
                categories,
                products,
                tableNumber
            });
        });
    });
};

// Checkout order (called via AJAX POST)
exports.checkout = (req, res) => {
    const { customer_name, payment_method, promo_code, discount, items } = req.body;
    const tableNumber = req.session.table_number || "Takeaway";

    if (!customer_name || customer_name.trim() === "") {
        return res.status(400).json({ success: false, message: "Nama pelanggan wajib diisi!" });
    }

    if (!items || items.length === 0) {
        return res.status(400).json({ success: false, message: "Keranjang belanja kosong!" });
    }

    // Validate products and calculate total price
    const productIds = items.map(i => i.product_id);
    db.query(`SELECT id, name, price FROM products WHERE id IN (${productIds.join(",")})`, (err, dbProducts) => {
        if (err || dbProducts.length === 0) {
            console.error(err);
            return res.status(500).json({ success: false, message: "Terjadi kesalahan memproses produk." });
        }

        const priceMap = {};
        const nameMap = {};
        dbProducts.forEach(p => {
            priceMap[p.id] = parseFloat(p.price);
            nameMap[p.id] = p.name;
        });

        let subtotal = 0;
        const finalItems = items.map(item => {
            const price = priceMap[item.product_id];
            const qty = parseInt(item.quantity);
            subtotal += price * qty;
            return {
                product_id: item.product_id,
                product_name: nameMap[item.product_id],
                quantity: qty,
                price: price,
                notes: item.notes || ""
            };
        });

        // Compute discounted total
        const discVal = discount ? parseFloat(discount) : 0;
        let total_price = subtotal - discVal;
        if (total_price < 0) total_price = 0;

        // Insert Order including promo details
        const orderQuery = `
            INSERT INTO orders (table_number, customer_name, total_price, status, payment_status, payment_method, promo_code, discount)
            VALUES (?, ?, ?, 'pending', 'unpaid', ?, ?, ?)
        `;

        db.query(orderQuery, [tableNumber, customer_name.trim(), total_price, payment_method, promo_code || null, discVal], (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ success: false, message: "Gagal menyimpan pesanan." });
            }

            const orderId = result.insertId;

            // Prepare order items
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
                        return res.status(500).json({ success: false, message: "Gagal menyimpan item pesanan." });
                    }
                    res.json({ success: true, orderId });
                }
            );
        });
    });
};

// Render simulated payment page
exports.getPaymentPage = (req, res) => {
    const { id } = req.params;

    const qOrder = "SELECT * FROM orders WHERE id = ?";
    db.query(qOrder, [id], (err, orders) => {
        if (err || orders.length === 0) {
            return res.status(404).send("Pesanan tidak ditemukan.");
        }

        const order = orders[0];

        const qItems = `
            SELECT oi.*, p.name as product_name 
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = ?
        `;

        db.query(qItems, [id], (err, items) => {
            if (err) return res.status(500).send("Database error");

            res.render("customer/payment", {
                title: "Pembayaran BrewBika",
                order,
                items
            });
        });
    });
};

// Confirm payment on customer side
exports.confirmPayment = (req, res) => {
    const { id } = req.params;

    // Simulate payment confirmation
    // Setting payment_status = 'paid' so it shows up as PAID and triggers cashier action.
    db.query("UPDATE orders SET payment_status = 'paid' WHERE id = ?", [id], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Gagal mengonfirmasi pembayaran.");
        }
        res.redirect(`/order/status/${id}`);
    });
};

// Render order status tracking page
exports.getStatusPage = (req, res) => {
    const { id } = req.params;

    db.query("SELECT * FROM orders WHERE id = ?", [id], (err, orders) => {
        if (err || orders.length === 0) {
            return res.status(404).send("Pesanan tidak ditemukan.");
        }

        const order = orders[0];

        const qItems = `
            SELECT oi.*, p.name as product_name 
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = ?
        `;

        db.query(qItems, [id], (err, items) => {
            if (err) return res.status(500).send("Database error");

            res.render("customer/status", {
                title: "Status Pesanan",
                order,
                items
            });
        });
    });
};

// JSON endpoint for customer status page polling
exports.getStatusJSON = (req, res) => {
    const { id } = req.params;

    db.query("SELECT status, payment_status FROM orders WHERE id = ?", [id], (err, result) => {
        if (err || result.length === 0) {
            return res.status(404).json({ error: "Pesanan tidak ditemukan" });
        }
        res.json(result[0]);
    });
};
