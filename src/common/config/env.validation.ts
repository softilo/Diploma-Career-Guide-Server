export function validateEnvironment(): void {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const required = ['DATABASE_URL', 'AUTH_SECRET'];
  const missing = required.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  if ((process.env.AUTH_SECRET?.trim().length ?? 0) < 16) {
    throw new Error('AUTH_SECRET must be at least 16 characters long');
  }
}
