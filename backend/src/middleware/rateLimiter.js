/**
 * Simple in-memory rate limiter.
 * Uses a sliding-window counter per IP address.
 *
 * For production, replace with a Redis-backed limiter (e.g. express-rate-limit + redis store).
 */

const store = new Map();

/**
 * Creates a rate-limiting middleware.
 * @param {object} options
 * @param {number} options.windowMs  - Time window in milliseconds (default: 15 minutes)
 * @param {number} options.max       - Max requests per window (default: 100)
 * @param {string} options.message   - Error message when limit exceeded
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = "Too many requests. Please try again later.",
} = {}) {
  return function rateLimiterMiddleware(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress || "unknown";
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get or initialise the request log for this IP
    if (!store.has(ip)) {
      store.set(ip, []);
    }

    // Remove timestamps outside the current window
    const timestamps = store.get(ip).filter((ts) => ts > windowStart);
    timestamps.push(now);
    store.set(ip, timestamps);

    const requestCount = timestamps.length;

    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, max - requestCount));
    res.setHeader("X-RateLimit-Reset", Math.ceil((now + windowMs) / 1000));

    if (requestCount > max) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    next();
  };
}

// Stricter limiter for auth endpoints (20 req / 15 min)
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts. Please try again in 15 minutes.",
});

// General API limiter (200 req / 15 min)
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 200,
});

module.exports = { apiLimiter, authLimiter, createRateLimiter };
