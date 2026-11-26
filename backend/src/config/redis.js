const { createClient } = require('redis');

const redisClient = createClient({
    username: process.env.REDIS_USERNAME || 'default',
    password: process.env.REDIS_PASS,
    socket: {
        host: process.env.REDIS_HOST || 'thankful-elevated-vivacious-50366.db.redis.io',
        port: Number(process.env.REDIS_PORT) || 19124
    }
});

redisClient.on('error', (err) => console.error('Redis error:', err.message));

module.exports = redisClient;
