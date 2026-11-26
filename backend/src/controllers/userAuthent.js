const redisClient = require("../config/redis");
const User = require("../models/user");
const validate = require('../utils/validator');
const bcrypt = require("bcrypt");
const jwt = require('jsonwebtoken');

const TOKEN_TTL_SECONDS = 60 * 60;

const cookieOptions = {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TOKEN_TTL_SECONDS * 1000,
};

const publicUser = (user) => ({
    firstName: user.firstName,
    emailId: user.emailId,
    _id: user._id,
    role: user.role,
});

const signToken = (user) =>
    jwt.sign({ _id: user._id, emailId: user.emailId, role: user.role }, process.env.JWT_KEY, { expiresIn: TOKEN_TTL_SECONDS });

const messageOf = (err) => {
    if (err?.code === 11000) return "An account with this email already exists";
    return err?.message || String(err);
};

const register = async (req, res) => {
    try {
        validate(req.body);
        const { firstName, lastName, emailId, password } = req.body;

        // Only whitelisted fields; role is always 'user' on public signup
        const user = await User.create({
            firstName,
            lastName,
            emailId,
            password: await bcrypt.hash(password, 10),
            role: 'user',
        });

        res.cookie('token', signToken(user), cookieOptions);
        res.status(201).json({ user: publicUser(user), message: "Registered Successfully" });
    } catch (err) {
        res.status(400).send(messageOf(err));
    }
};

const login = async (req, res) => {
    try {
        const { emailId, password } = req.body;

        if (!emailId || !password)
            throw new Error("Invalid Credentials");

        const user = await User.findOne({ emailId: String(emailId).toLowerCase().trim() });
        // Same message whether the email or the password is wrong
        if (!user || !(await bcrypt.compare(password, user.password)))
            throw new Error("Invalid Credentials");

        res.cookie('token', signToken(user), cookieOptions);
        res.status(200).json({ user: publicUser(user), message: "Logged in Successfully" });
    } catch (err) {
        res.status(401).send(messageOf(err));
    }
};

const logout = async (req, res) => {
    try {
        const { token } = req.cookies;
        const payload = jwt.decode(token);

        // Block the token in Redis until it would have expired anyway
        await redisClient.set(`token:${token}`, 'Blocked');
        await redisClient.expireAt(`token:${token}`, payload.exp);

        res.clearCookie("token", { ...cookieOptions, maxAge: undefined });
        res.send("Logged Out Successfully");
    } catch (err) {
        res.status(503).send(messageOf(err));
    }
};

// Admin creates another user/admin. Must NOT replace the admin's own cookie.
const adminRegister = async (req, res) => {
    try {
        validate(req.body);
        const { firstName, lastName, emailId, password, role } = req.body;

        const user = await User.create({
            firstName,
            lastName,
            emailId,
            password: await bcrypt.hash(password, 10),
            role: role === 'admin' ? 'admin' : 'user',
        });

        res.status(201).json({ user: publicUser(user), message: "User Registered Successfully" });
    } catch (err) {
        res.status(400).send(messageOf(err));
    }
};

const deleteProfile = async (req, res) => {
    try {
        // findByIdAndDelete triggers the post('findOneAndDelete') hook that removes submissions
        await User.findByIdAndDelete(req.result._id);
        res.clearCookie("token", { ...cookieOptions, maxAge: undefined });
        res.status(200).send("Deleted Successfully");
    } catch (err) {
        res.status(500).send("Internal Server Error");
    }
};

module.exports = { register, login, logout, adminRegister, deleteProfile };
