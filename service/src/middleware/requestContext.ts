import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const requestId = (req.headers["x-request-id"] as string) ?? uuidv4();
  res.setHeader("x-request-id", requestId);
  (req as Request & { requestId: string }).requestId = requestId;
  next();
}
