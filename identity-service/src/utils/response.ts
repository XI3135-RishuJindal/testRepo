import type { Response } from 'express';
import type { ApiResponse, PaginatedResponse } from '../types';

export function ok<T>(res: Response, data: T, statusCode = 200): void {
  const body: ApiResponse<T> = { success: true, data };
  res.status(statusCode).json(body);
}

export function created<T>(res: Response, data: T): void {
  ok(res, data, 201);
}

export function noContent(res: Response): void {
  res.status(204).send();
}

export function paginated<T>(
  res: Response,
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): void {
  const body: ApiResponse<PaginatedResponse<T>> = {
    success: true,
    data: {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
  res.status(200).json(body);
}

export function error(res: Response, message: string, statusCode = 400): void {
  const body: ApiResponse = { success: false, error: message };
  res.status(statusCode).json(body);
}
