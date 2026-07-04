const bcrypt = require("bcrypt");
const db = require("./config/database");

const password = "admin123";

bcrypt.hash(password, 10, (err, hash) => {
    db.query(
        "INSERT INTO users (name, email, password, role) VALUES (?,?,?,?)",
        ["Admin BrewBika", "admin@brewbika.com", hash, "admin"],
        (err, result) => {
            if (err) console.log(err);
            else console.log("Admin berhasil dibuat");
        }
    );
});