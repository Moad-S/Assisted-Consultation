const express = require("express");

const METHODS = ["get", "post", "put", "patch", "delete"];

// Express 4 ignores rejected promises from async handlers, and Node then exits
// on the unhandled rejection. This router passes them to the error handler.
function asyncRouter() {
  const router = express.Router();
  for (const method of METHODS) {
    const register = router[method].bind(router);
    router[method] = (path, ...handlers) =>
      register(
        path,
        ...handlers.map((handler) => (req, res, next) => {
          Promise.resolve(handler(req, res, next)).catch(next);
        })
      );
  }
  return router;
}

module.exports = { asyncRouter };
