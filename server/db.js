const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const { Pool, types } = require("pg");

// Keep DATE columns as "YYYY-MM-DD". By default pg makes them local midnight,
// which becomes the previous day in JSON when the server is ahead of UTC.
types.setTypeParser(types.builtins.DATE, (value) => value);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Without a listener, losing an idle connection (e.g. a Postgres restart) would
// crash the process. The pool reconnects on the next query.
pool.on("error", (err) => {
  console.error("[db] idle connection lost:", err.message);
});

module.exports = { pool };
