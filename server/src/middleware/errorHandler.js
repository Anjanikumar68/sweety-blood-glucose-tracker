/**
 * Custom HTTP error with explicit status code for predictable API responses.
 */
export class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Fallback handler for unmatched API endpoints.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Route not found.' });
}

/**
 * Global Express error-handling middleware.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    const payload = { message: err.message };
    if (err.details) {
      payload.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON request body.' });
  }

  if (err?.code === '23505') {
    return res.status(409).json({ message: 'Resource already exists.' });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled server error:', err);
  }

  return res.status(500).json({ message: 'Internal server error.' });
}
