
const redis = require('./redis');

const cacheMiddleware = (ttl = 300) => {
  return async (req, res, next) => {
    try {
      const cacheKey = `natours:${req.originalUrl}`;

      // Check Redis first
      const cachedData = await redis.get(cacheKey);

      if (cachedData) {
        console.log('REDIS CACHE HIT');

        return res.status(200).json(cachedData);
      }

      console.log('REDIS CACHE MISS');

      // Intercept the response
      const originalJson = res.json.bind(res);

      res.json = (data) => {
        redis.set(cacheKey, data, { ex: ttl })
          .catch((err) => console.error('Redis cache error:', err));

        return originalJson(data);
      };

      next();
    } catch (err) {
      // Redis failure should not break the API
      console.error('Redis error:', err);
      next();
    }
  };
};

module.exports = cacheMiddleware;
