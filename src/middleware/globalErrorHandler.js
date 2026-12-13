import { randomUUID } from "node:crypto";
import { Config } from "../config/config.js";
import logger from "../config/logger.js";

// Express requires the 4-argument signature to recognize error middleware.
// eslint-disable-next-line no-unused-vars
export const globalErrorHandler = (err, req, res, next) => {
  const errorId = randomUUID();
  const statusCode = err.statusCode || err.status || 500;
  const isProduction = Config.NODE_ENV === "production";
  const message =
    isProduction && statusCode >= 500
      ? "An unexpected error occurred."
      : err.message;

  logger.error(err.message, {
    id: errorId,
    error: err.stack,
    path: req.path,
    method: req.method,
  });

  res.status(statusCode).json({
    errors: [
      {
        ref: errorId,
        type: err.name,
        msg: message,
        path: req.path,
        location: "server",
        stack: isProduction ? null : err.stack,
      },
    ],
  });
};
