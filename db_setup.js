const mysql = require("mysql2");
const bcrypt = require("bcrypt");
require("dotenv").config();

// Create a connection with multiple statements enabled
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true
});

db.connect((err) => {
    if (err) {
        console.error("❌ Database connection failed:", err);
        process.exit(1);
    }
    console.log("✅ MySQL Connected for setup");

    const sqlSchema = `
    -- Create Categories Table
    CREATE TABLE IF NOT EXISTS \`categories\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`name\` VARCHAR(100) NOT NULL,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    -- Create Products Table
    CREATE TABLE IF NOT EXISTS \`products\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`category_id\` INT,
      \`name\` VARCHAR(100) NOT NULL,
      \`price\` DECIMAL(10,2) NOT NULL,
      \`description\` TEXT,
      \`image_url\` VARCHAR(255),
      \`is_available\` TINYINT(1) DEFAULT 1,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    -- Create Tables Table
    CREATE TABLE IF NOT EXISTS \`tables\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`table_number\` VARCHAR(50) NOT NULL UNIQUE,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    -- Create Orders Table
    CREATE TABLE IF NOT EXISTS \`orders\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`table_number\` VARCHAR(50) DEFAULT NULL,
      \`customer_name\` VARCHAR(100) DEFAULT NULL,
      \`total_price\` DECIMAL(10,2) NOT NULL,
      \`status\` ENUM('pending', 'preparing', 'completed', 'cancelled') DEFAULT 'pending',
      \`payment_status\` ENUM('unpaid', 'paid') DEFAULT 'unpaid',
      \`payment_method\` ENUM('cash', 'qris', 'card') DEFAULT 'cash',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    -- Create Order Items Table
    CREATE TABLE IF NOT EXISTS \`order_items\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`order_id\` INT NOT NULL,
      \`product_id\` INT NOT NULL,
      \`product_name\` VARCHAR(100) DEFAULT NULL,
      \`quantity\` INT NOT NULL,
      \`price\` DECIMAL(10,2) NOT NULL,
      \`notes\` VARCHAR(255) DEFAULT NULL,
      FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE,
      FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

    -- Create Users Table
    CREATE TABLE IF NOT EXISTS \`users\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`name\` VARCHAR(100) NOT NULL,
      \`email\` VARCHAR(100) NOT NULL UNIQUE,
      \`password\` VARCHAR(255) NOT NULL,
      \`role\` ENUM('admin', 'cashier') DEFAULT 'cashier',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;

    db.query(sqlSchema, async (err) => {
        if (err) {
            console.error("❌ Schema creation failed:", err);
            db.end();
            process.exit(1);
        }
        console.log("✅ Database schema tables created successfully.");

        try {
            // Seed Categories
            const [categories] = await db.promise().query("SELECT COUNT(*) as count FROM categories");
            if (categories[0].count === 0) {
                const seedCategories = [
                    ["Coffee"],
                    ["Non-Coffee"],
                    ["Pastry"],
                    ["Snacks"]
                ];
                await db.promise().query("INSERT INTO categories (name) VALUES ?", [seedCategories]);
                console.log("✅ Seeded categories.");
            }

            // Get Category IDs
            const [catRows] = await db.promise().query("SELECT id, name FROM categories");
            const catMap = {};
            catRows.forEach(row => {
                catMap[row.name] = row.id;
            });

            // Seed Products
            const [products] = await db.promise().query("SELECT COUNT(*) as count FROM products");
            if (products[0].count === 0) {
                const seedProducts = [
                    [catMap["Coffee"], "Espresso", 15000.00, "Ekstrak kopi murni yang pekat dan beraroma kuat.", "/images/espresso.jpg", 1],
                    [catMap["Coffee"], "Americano", 18000.00, "Espresso dengan tambahan air panas, rasa klasik yang segar.", "/images/americano.jpg", 1],
                    [catMap["Coffee"], "Cafe Latte", 22000.00, "Espresso dengan susu hangat dan lapisan microfoam lembut.", "/images/latte.jpg", 1],
                    [catMap["Coffee"], "Cappuccino", 22000.00, "Perpaduan seimbang espresso, susu hangat, dan foam tebal.", "/images/cappuccino.jpg", 1],
                    [catMap["Coffee"], "Caramel Macchiato", 26000.00, "Espresso dengan susu, sirup vanilla, dan saus karamel premium.", "/images/macchiato.jpg", 1],
                    [catMap["Non-Coffee"], "Matcha Latte", 24000.00, "Teh hijau matcha Jepang kualitas tinggi dengan susu segar.", "/images/matcha.jpg", 1],
                    [catMap["Non-Coffee"], "Chocolate Premium", 24000.00, "Cokelat hitam pilihan yang kaya rasa disajikan dengan susu hangat.", "/images/chocolate.jpg", 1],
                    [catMap["Pastry"], "Butter Croissant", 18000.00, "Pastry khas Prancis yang renyah di luar dan lembut di dalam.", "/images/croissant.jpg", 1],
                    [catMap["Pastry"], "Chocolate Danish", 20000.00, "Pastry renyah dengan isian cokelat manis berlimpah.", "/images/danish.jpg", 1],
                    [catMap["Snacks"], "French Fries", 15000.00, "Kentang goreng gurih nan renyah disajikan dengan saus sambal.", "/images/fries.jpg", 1],
                    [catMap["Snacks"], "Platter Mix", 25000.00, "Kombinasi kentang goreng, sosis, dan nuggets untuk sharing.", "/images/platter.jpg", 1]
                ];
                await db.promise().query("INSERT INTO products (category_id, name, price, description, image_url, is_available) VALUES ?", [seedProducts]);
                console.log("✅ Seeded products.");
            }

            // Seed Tables
            const [tables] = await db.promise().query("SELECT COUNT(*) as count FROM tables");
            if (tables[0].count === 0) {
                const seedTables = [
                    ["Meja 1"],
                    ["Meja 2"],
                    ["Meja 3"],
                    ["Meja 4"],
                    ["Meja 5"]
                ];
                await db.promise().query("INSERT INTO tables (table_number) VALUES ?", [seedTables]);
                console.log("✅ Seeded tables.");
            }

            // Ensure Admin User exists
            const [users] = await db.promise().query("SELECT COUNT(*) as count FROM users WHERE email = 'admin@brewbika.com'");
            if (users[0].count === 0) {
                const hash = await bcrypt.hash("admin123", 10);
                await db.promise().query("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)", [
                    "Admin BrewBika",
                    "admin@brewbika.com",
                    hash,
                    "admin"
                ]);
                console.log("✅ Seeded admin user.");
            }

            console.log("🎉 Database Setup Completed Successfully!");
        } catch (err) {
            console.error("❌ Seeding failed:", err);
        } finally {
            db.end();
        }
    });
});
