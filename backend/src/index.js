const express = require('express');
require('dotenv').config();
const app = express();
const main = require('./config/db');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const redisClient = require('./config/redis');
const User = require('./models/user');
const authRouter = require("./routes/userAuth");
const problemRouter = require("./routes/problemCreator");
const submitRouter = require("./routes/submit");
const aiRouter = require("./routes/aiChatting");
const videoRouter = require("./routes/videoCreator");

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map(o => o.trim());

app.use(cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/user', authRouter);
app.use('/problem', problemRouter);
app.use('/submission', submitRouter);
app.use('/ai', aiRouter);
app.use("/video", videoRouter);

// Catch-all error handler so a thrown error never hangs a request
app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).send(err.message || 'Internal Server Error');
});

const PORT = process.env.PORT || 3000;

const initializeConnection = async () => {
    try {
        await Promise.all([main(), redisClient.connect()]);
        console.log("DB Connected");

        // Drops the old, broken unique index on users.problemSolved if it exists
        await User.syncIndexes().catch((e) => console.warn("Index sync skipped:", e.message));

        app.listen(PORT, () => {
            console.log("Server listening at port number: " + PORT);
        });
    } catch (err) {
        console.log("Error: " + err);
        process.exit(1);
    }
};

initializeConnection();
