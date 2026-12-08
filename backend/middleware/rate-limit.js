const rateLimit = require("express-rate-limit");

// Per-client request cap for authenticated API routes. Generous on purpose:
// it stops abuse and runaway clients without throttling normal app use or
// automated test runs. Override with API_RATE_LIMIT_MAX if needed.
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT_MAX) || 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again shortly." },
});

module.exports = { apiLimiter };
