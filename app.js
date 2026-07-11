require("dotenv").config();

const express = require("express");
const path = require("path");
const session = require("express-session");

require("./config/database");

const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const customerRoutes = require("./routes/customer");

const app = express();

app.use(session({
    secret: "brewbika-secret-key-12345",
    resave: false,
    saveUninitialized: false
}));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json()); // Required to parse JSON request bodies for cart checkout!

// Global session variables for alerts (EJS compatibility)
app.use((req, res, next) => {
    res.locals.success_msg = req.session.success_msg || null;
    res.locals.error_msg = req.session.error_msg || null;
    next();
});

// MOUNT ROUTES
app.use("/", authRoutes);
app.use("/admin", adminRoutes);
app.use("/cashier", adminRoutes); // Mount cashier endpoints to same router
app.use("/", customerRoutes);

app.get("/", (req, res) => {
    if (req.session.user) {
        if (req.session.user.role === "admin") {
            return res.redirect("/admin");
        }
        return res.redirect("/cashier");
    }
    res.redirect("/login");
});

// 404 Route handler
app.use((req, res) => {
    res.status(404).render("index", { title: "Halaman Tidak Ditemukan" });
});

if (require.main === module) {
    app.listen(process.env.PORT || 3000, () => {
        console.log(`🚀 Server berjalan di port ${process.env.PORT || 3000}`);
    });
}

module.exports = app;