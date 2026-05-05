import express, { Application } from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { config } from "./config";
import { logger } from "./utils/logger";
import { requestContext } from "./middleware/requestContext";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import roleRoutes from "./routes/role.routes";
import mfaRoutes from "./routes/mfa.routes";
import oidcRoutes from "./routes/oidc.routes";

export function createApp(): Application {
  const app = express();

  // ── Trust proxy (for correct IP behind load balancer) ──────────────────────
  app.set("trust proxy", 1);

  // ── Security headers ────────────────────────────────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  }));

  // ── CORS ────────────────────────────────────────────────────────────────────
  app.use(cors({
    origin: config.cors.origins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-request-id"],
    exposedHeaders: ["x-request-id"],
  }));

  // ── Compression ─────────────────────────────────────────────────────────────
  app.use(compression());

  // ── Body parsing ────────────────────────────────────────────────────────────
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());

  // ── Request context (request ID) ────────────────────────────────────────────
  app.use(requestContext);

  // ── HTTP logging ─────────────────────────────────────────────────────────────
  app.use(
    morgan("combined", {
      stream: { write: (msg) => logger.http(msg.trim()) },
      skip: (req) => req.path === "/health" || req.path === "/metrics",
    })
  );

  // ── Global rate limiting ─────────────────────────────────────────────────────
  app.use(
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.maxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => req.path === "/health",
    })
  );

  // ── Health check ─────────────────────────────────────────────────────────────
  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: config.service.id,
      serviceName: config.service.name,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // ── Service info ──────────────────────────────────────────────────────────────
  app.get("/", (_req, res) => {
    res.status(200).json({
      service: config.service.id,
      name: config.service.name,
      version: "1.0.0",
      orgId: config.service.orgId,
      projectId: config.service.projectId,
    });
  });

  // ── OIDC discovery ────────────────────────────────────────────────────────────
  app.use("/.well-known", oidcRoutes);

  // ── API routes ────────────────────────────────────────────────────────────────
  app.use("/auth", authRoutes);
  app.use("/users", userRoutes);
  app.use("/roles", roleRoutes);
  app.use("/mfa", mfaRoutes);

  // ── 404 handler ───────────────────────────────────────────────────────────────
  app.use(notFoundHandler);

  // ── Error handler (must be last) ──────────────────────────────────────────────
  app.use(errorHandler);

  return app;
}
