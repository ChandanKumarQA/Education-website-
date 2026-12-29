import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'crypto';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();
    const requestId = req.headers?.['x-request-id'] || randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let code = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const b = body as Record<string, any>;
        message = b.message ?? exception.message;
        code = b.code ?? HttpStatus[status] ?? 'ERROR';
      }
    } else if (exception && typeof exception === 'object') {
      const err = exception as { code?: string; message?: string };
      // Never leak database internals to clients
      if (err.code === '23505') {
        status = HttpStatus.CONFLICT;
        message = 'A record with this value already exists';
        code = 'DUPLICATE_ENTRY';
      } else if (err.code === '22P02') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Invalid input format';
        code = 'INVALID_FORMAT';
      } else if (err.code === '23503') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Referenced record does not exist';
        code = 'FOREIGN_KEY_VIOLATION';
      } else {
        console.error(`[${requestId}] Unhandled error:`, err.message);
      }
    }

    res.status(status).json({
      statusCode: status,
      code,
      message,
      path: req.url,
      requestId,
      timestamp: new Date().toISOString(),
    });
  }
}
