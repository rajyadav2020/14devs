const userMiddleware = require("./userMiddleware");

// Authenticate first, then check the role stored in the database
// (not the one baked into the JWT, which can be stale after a role change).
const adminMiddleware = (req, res, next) => {
    userMiddleware(req, res, () => {
        if (req.result?.role !== 'admin')
            return res.status(403).send("Admin access required");
        next();
    });
};

module.exports = adminMiddleware;
