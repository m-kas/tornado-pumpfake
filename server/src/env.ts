export type Env = {
  DB: D1Database;
  TICKET_LIMIT: RateLimit;
  SUBMIT_LIMIT: RateLimit;
  READ_LIMIT: RateLimit;
  ALLOWED_ORIGINS: string;
  TICKET_SECRET: string;
};
