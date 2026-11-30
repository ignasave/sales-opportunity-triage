import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';

/** A refusal with a stable code. Every error response has the shape {code, message, details?}. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function sendError(
  error: FastifyError | AppError,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof AppError) {
    return reply.status(error.status).send({
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    });
  }
  const status = error.statusCode ?? 500;
  if (status === 401) return reply.status(401).send({ code: 'UNAUTHORIZED', message: 'Log in.' });
  if (status < 500) {
    return reply.status(status).send({ code: 'INVALID_INPUT', message: error.message });
  }
  request.log.error(error);
  return reply.status(500).send({ code: 'INTERNAL', message: 'Something went wrong.' });
}
