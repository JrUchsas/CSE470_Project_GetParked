const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const isValidObjectId = (value) => OBJECT_ID_REGEX.test(String(value || ''));

/**
 * Sets defensive HTTP response headers on all API responses.
 */
const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
};

/**
 * Express middleware validating that specified route params are 24-hex Mongo ObjectIds.
 */
const validateObjectIdParams = (...paramNames) => (req, res, next) => {
  for (const name of paramNames) {
    const val = req.params?.[name];
    if (val !== undefined && !isValidObjectId(val)) {
      return res.status(400).json({ message: `Invalid ${name} format.` });
    }
  }
  next();
};

/**
 * Lightweight in-memory fixed-window rate limiter with cleanup and test reset support.
 */
const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 30,
  message = 'Too many requests, please try again later.',
  skip = () => process.env.NODE_ENV === 'test',
} = {}) => {
  const hits = new Map();

  const middleware = (req, res, next) => {
    if (typeof skip === 'function' && skip(req)) {
      return next();
    }

    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, entry] of hits.entries()) {
        if (entry.resetAt <= now) hits.delete(k);
      }
    }

    const ip = req.ip || req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
    const existing = hits.get(ip);

    if (!existing || existing.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    existing.count += 1;
    if (existing.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ message });
    }

    return next();
  };

  middleware.reset = () => hits.clear();
  return middleware;
};

module.exports = {
  isValidObjectId,
  securityHeaders,
  validateObjectIdParams,
  createRateLimiter,
};
