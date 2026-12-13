import { describe, expect, it, jest, afterEach } from "@jest/globals";
import createHttpError from "http-errors";
import { globalErrorHandler } from "../middleware/globalErrorHandler.js";
import { Config } from "../config/config.js";
import logger from "../config/logger.js";

describe("globalErrorHandler", () => {
  const originalNodeEnv = Config.NODE_ENV;

  afterEach(() => {
    Config.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  const createRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  it("formats HttpError responses with reference id, path, and stack in non-production", () => {
    Config.NODE_ENV = "test";
    const loggerSpy = jest.spyOn(logger, "error").mockImplementation(() => {});
    const err = createHttpError(400, "Invalid payload");
    const req = { path: "/users", method: "POST" };
    const res = createRes();

    globalErrorHandler(err, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    const body = res.json.mock.calls[0][0];
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0]).toMatchObject({
      type: err.name,
      msg: "Invalid payload",
      path: "/users",
      location: "server",
    });
    expect(body.errors[0].ref).toBeTruthy();
    expect(body.errors[0].stack).toBe(err.stack);
    expect(loggerSpy).toHaveBeenCalledWith(
      "Invalid payload",
      expect.objectContaining({
        id: body.errors[0].ref,
        path: "/users",
        method: "POST",
      })
    );
  });

  it("masks 500 error messages and omits stack trace in production", () => {
    Config.NODE_ENV = "production";
    jest.spyOn(logger, "error").mockImplementation(() => {});
    const err = new Error("Sensitive database details");
    const req = { path: "/tenants/1", method: "DELETE" };
    const res = createRes();

    globalErrorHandler(err, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.errors[0]).toMatchObject({
      type: "Error",
      msg: "An unexpected error occurred.",
      path: "/tenants/1",
      location: "server",
      stack: null,
    });
  });

  it("preserves 4xx error messages even in production", () => {
    Config.NODE_ENV = "production";
    jest.spyOn(logger, "error").mockImplementation(() => {});
    const err = createHttpError(403, "Access denied.");
    const req = { path: "/users", method: "GET" };
    const res = createRes();

    globalErrorHandler(err, req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(403);
    const body = res.json.mock.calls[0][0];
    expect(body.errors[0].msg).toBe("Access denied.");
    expect(body.errors[0].stack).toBeNull();
  });
});
