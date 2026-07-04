const db = require("../config/database");

// --- CATEGORY CONTROLLER METHODS ---

// Get all categories and render categories page
exports.getCategories = (req, res) => {
    db.query("SELECT * FROM categories ORDER BY name ASC", (err, categories) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database error");
        }
        res.render("admin/categories", {
            title: "Kelola Kategori",
            currentRoute: "categories",
            categories: categories,
            success_msg: req.session.success_msg || "",
            error_msg: req.session.error_msg || ""
        });
        // Clear message sessions
        req.session.success_msg = null;
        req.session.error_msg = null;
    });
};

// Create a new category
exports.createCategory = (req, res) => {
    const { name } = req.body;
    if (!name || name.trim() === "") {
        req.session.error_msg = "Nama kategori tidak boleh kosong!";
        return res.redirect("/admin/categories");
    }

    db.query("INSERT INTO categories (name) VALUES (?)", [name.trim()], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal menambahkan kategori. Mungkin nama sudah terpakai.";
        } else {
            req.session.success_msg = "Kategori berhasil ditambahkan!";
        }
        res.redirect("/admin/categories");
    });
};

// Update an existing category
exports.updateCategory = (req, res) => {
    const { id } = req.params;
    const { name } = req.body;

    if (!name || name.trim() === "") {
        req.session.error_msg = "Nama kategori tidak boleh kosong!";
        return res.redirect("/admin/categories");
    }

    db.query("UPDATE categories SET name = ? WHERE id = ?", [name.trim(), id], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal memperbarui kategori.";
        } else {
            req.session.success_msg = "Kategori berhasil diperbarui!";
        }
        res.redirect("/admin/categories");
    });
};

// Delete a category
exports.deleteCategory = (req, res) => {
    const { id } = req.params;

    // Check if category has associated products
    db.query("SELECT COUNT(*) as count FROM products WHERE category_id = ?", [id], (err, results) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Database error saat memeriksa produk.";
            return res.redirect("/admin/categories");
        }

        if (results[0].count > 0) {
            req.session.error_msg = "Kategori tidak bisa dihapus karena masih memiliki produk aktif.";
            return res.redirect("/admin/categories");
        }

        db.query("DELETE FROM categories WHERE id = ?", [id], (err) => {
            if (err) {
                console.error(err);
                req.session.error_msg = "Gagal menghapus kategori.";
            } else {
                req.session.success_msg = "Kategori berhasil dihapus!";
            }
            res.redirect("/admin/categories");
        });
    });
};

// --- PRODUCT CONTROLLER METHODS ---

// Get all products and render products page
exports.getProducts = (req, res) => {
    const query = `
        SELECT p.*, c.name as category_name 
        FROM products p 
        LEFT JOIN categories c ON p.category_id = c.id 
        ORDER BY p.name ASC
    `;
    db.query(query, (err, products) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database error");
        }
        
        db.query("SELECT * FROM categories ORDER BY name ASC", (err, categories) => {
            if (err) {
                console.error(err);
                return res.status(500).send("Database error");
            }
            
            res.render("admin/products", {
                title: "Kelola Produk",
                currentRoute: "products",
                products: products,
                categories: categories,
                success_msg: req.session.success_msg || "",
                error_msg: req.session.error_msg || ""
            });
            // Clear message sessions
            req.session.success_msg = null;
            req.session.error_msg = null;
        });
    });
};

// Create a new product
exports.createProduct = (req, res) => {
    const { name, category_id, price, description, image_url, is_available } = req.body;
    
    if (!name || !price) {
        req.session.error_msg = "Nama dan harga produk wajib diisi!";
        return res.redirect("/admin/products");
    }

    const availableVal = is_available === "1" ? 1 : 0;
    const finalImageUrl = image_url && image_url.trim() !== "" ? image_url.trim() : "/images/default-coffee.jpg";

    const insertQuery = `
        INSERT INTO products (name, category_id, price, description, image_url, is_available)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(insertQuery, [name.trim(), category_id || null, parseFloat(price), description || "", finalImageUrl, availableVal], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal menambahkan produk.";
        } else {
            req.session.success_msg = "Produk berhasil ditambahkan!";
        }
        res.redirect("/admin/products");
    });
};

// Update an existing product
exports.updateProduct = (req, res) => {
    const { id } = req.params;
    const { name, category_id, price, description, image_url, is_available } = req.body;

    if (!name || !price) {
        req.session.error_msg = "Nama dan harga produk wajib diisi!";
        return res.redirect("/admin/products");
    }

    const availableVal = is_available === "1" ? 1 : 0;
    const finalImageUrl = image_url && image_url.trim() !== "" ? image_url.trim() : "/images/default-coffee.jpg";

    const updateQuery = `
        UPDATE products 
        SET name = ?, category_id = ?, price = ?, description = ?, image_url = ?, is_available = ?
        WHERE id = ?
    `;

    db.query(updateQuery, [name.trim(), category_id || null, parseFloat(price), description || "", finalImageUrl, availableVal, id], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal memperbarui produk.";
        } else {
            req.session.success_msg = "Produk berhasil diperbarui!";
        }
        res.redirect("/admin/products");
    });
};

// Delete a product
exports.deleteProduct = (req, res) => {
    const { id } = req.params;

    db.query("DELETE FROM products WHERE id = ?", [id], (err) => {
        if (err) {
            console.error(err);
            req.session.error_msg = "Gagal menghapus produk.";
        } else {
            req.session.success_msg = "Produk berhasil dihapus!";
        }
        res.redirect("/admin/products");
    });
};
