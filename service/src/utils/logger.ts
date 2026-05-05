import winston from "winston";
import { config } from "../config";

const { combine, timestamp, errors, json, colorize, simple } = winston.format;

const isDev = config.server.env === "development";

export const logger = winston.createLogger({
  level: isDev ? "debug" : "info",
  format: combine(
    timestamp(),
    errors({ stack: true }),
    json()
  ),
  defaultMeta: {
    service: config.service.id,
    serviceName: config.service.name,
    orgId: config.service.orgId,
    projectId: config.service.projectId,
  },
  transports: [
    new winston.transports.Console({
      format: isDev ? combine(colorize(), simple()) : combine(timestamp(), json()),
    }),
  ],
});
