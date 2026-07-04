const mysql = require("mysql2");
require("dotenv").config();
console.log(process.env);
console.log("HOST:", process.env.DB_HOST);
console.log("USER:", process.env.DB_USER);
console.log("PASS:", process.env.DB_PASSWORD);
console.log("DB:", process.env.DB_NAME);
console.log("PORT:", process.env.DB_PORT);

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect((err) => {
    if (err) {
        console.error("❌ Database gagal terhubung");
        console.error(err);
        return;
    }

    console.log("✅ MySQL Connected");
});

module.exports = db;