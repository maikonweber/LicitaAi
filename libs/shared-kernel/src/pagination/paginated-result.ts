export interface PaginatedResult<T> {
  data: T[];
  meta: {
    nextCursor?: string;
    limit: number;
    total?: number;
  };
}

export interface PaginationParams {
  cursor?: string;
  limit?: number;
}
