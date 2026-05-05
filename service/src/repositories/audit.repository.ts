import { query, queryOne } from "../db/client";
import { AuditLog, AuditAction, PaginationQuery, PaginatedResult } from "../types";

interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: string;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: Date;
}

function rowToAuditLog(row: AuditLogRow): AuditLog {
  return {
    id: row.id,
    userId: row.user_id,
    action: row.action as AuditAction,
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    metadata: row.metadata,
    createdAt: row.created_at,
  };
}

export async function createAuditLog(params: {
  userId?: string | null;
  action: AuditAction;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<AuditLog> {
  const row = await queryOne<AuditLogRow>(
    `INSERT INTO audit_logs (user_id, action, ip_address, user_agent, metadata)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      params.userId ?? null,
      params.action,
      params.ipAddress ?? null,
      params.userAgent ?? null,
      JSON.stringify(params.metadata ?? {}),
    ]
  );
  if (!row) throw new Error("Failed to create audit log");
  return rowToAuditLog(row);
}

export async function listAuditLogs(
  pagination: PaginationQuery,
  filters?: { userId?: string; action?: AuditAction }
): Promise<PaginatedResult<AuditLog>> {
  const { page, limit, sortOrder = "desc" } = pagination;
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (filters?.userId) {
    conditions.push(`user_id = $${idx++}`);
    values.push(filters.userId);
  }
  if (filters?.action) {
    conditions.push(`action = $${idx++}`);
    values.push(filters.action);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const safeOrder = sortOrder === "asc" ? "ASC" : "DESC";

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM audit_logs ${where}`,
    [...values]
  );
  const total = parseInt(countResult?.count ?? "0", 10);

  values.push(limit, offset);
  const rows = await query<AuditLogRow>(
    `SELECT * FROM audit_logs ${where} ORDER BY created_at ${safeOrder} LIMIT $${idx++} OFFSET $${idx}`,
    values
  );

  return {
    data: rows.map(rowToAuditLog),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
