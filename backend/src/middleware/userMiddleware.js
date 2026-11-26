const jwt = require("jsonwebtoken");
const User = require("../models/user");
const redisClient = require("../config/redis");

const userMiddleware = async (req, res, next) => {
    try {
        const { token } = req.cookies;
        if (!token)
            throw new Error("Token is not present");

        const payload = jwt.verify(token, process.env.JWT_KEY);
        if (!payload?._id)
            throw new Error("Invalid token");

        // Check the blocklist (logged-out tokens) before touching the DB
        const isBlocked = await redisClient.exists(`token:${token}`);
        if (isBlocked)
            throw new Error("Invalid Token");

        const result = await User.findById(payload._id);
        if (!result)
            throw new Error("User Doesn't Exist");

        req.result = result;
        next();
    } catch (err) {
        res.status(401).send(err.message);
    }
};

module.exports = userMiddleware;
