const bcrypt = require("bcrypt");
const db = require("../config/database");

exports.login = (req, res) => {
    const { email, password } = req.body;

    db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
        if (err) {
            req.session.error_msg = "Terjadi kesalahan database.";
            return res.redirect("/login");
        }

        if (results.length === 0) {
            req.session.error_msg = "Alamat email tidak ditemukan.";
            return res.redirect("/login");
        }

        const user = results[0];

        bcrypt.compare(password, user.password, (err, match) => {
            if (!match) {
                req.session.error_msg = "Kata sandi yang dimasukkan salah.";
                return res.redirect("/login");
            }

            // simpan session
            req.session.user = {
                id: user.id,
                name: user.name,
                role: user.role
            };

            req.session.success_msg = "Login berhasil! Selamat datang.";

            if (user.role === "admin") {
                return res.redirect("/admin");
            } else {
                return res.redirect("/cashier");
            }
        });
    });
};