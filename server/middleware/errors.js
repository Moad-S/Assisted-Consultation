// Postgres codes for values the client sent in the wrong format or range
const BAD_INPUT_CODES = new Set(["22P02", "22003"]);

// Express recognises error handlers by their four arguments
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (BAD_INPUT_CODES.has(err?.code))
    return res.status(400).json({ error: "Invalid request" });

  // e.g. malformed or oversized JSON bodies rejected by express.json()
  if (err?.status >= 400 && err.status < 500)
    return res.status(err.status).json({ error: "Invalid request" });

  console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ error: "Server error" });
}

module.exports = { errorHandler };
