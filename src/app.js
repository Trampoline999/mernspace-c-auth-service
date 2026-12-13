import express from "express";
import authRouter from "./routes/auth.routes.js";
import cookieParser from "cookie-parser";
import tenantRouter from "./routes/tenant.routes.js";
import userRouter from "./routes/user.routes.js";
import cors from 'cors';
import { globalErrorHandler } from "./middleware/globalErrorHandler.js";

const app = express();
app.use(cors({

  //# todo # warn move to .env file
  origin: ["http://localhost:5173", "http://127.0.0.1:5174"],
  credentials: true
}))
app.use(express.json());
app.use(cookieParser());
app.use(express.static("public", { dotfiles: "allow" }));
app.get("/", (req, res) => {
  res.status(200).json({
    message: "auth-service is running",
  });
});

app.use("/auth", authRouter);
app.use("/tenants", tenantRouter);
app.use("/users", userRouter);

app.use(globalErrorHandler);

export default app;
