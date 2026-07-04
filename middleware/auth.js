module.exports = (req, res, next) => {
    if (req.session && req.session.user) {
        // Expose session user to EJS templates as local variable
        res.locals.user = req.session.user;
        return next();
    }
    res.redirect("/login");
};
