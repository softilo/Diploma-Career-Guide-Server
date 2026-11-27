import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const statusCode = exception.getStatus();
    const resBody = exception.getResponse() as
      | string
      | { message?: string | string[]; error?: string; code?: string; fieldErrors?: Record<string, string[]> };

    let message = 'An error occurred';
    let fieldErrors: Record<string, string[]> | undefined;
    let code: string = HttpStatus[statusCode] || 'ERROR';

    if (typeof resBody === 'string') {
      message = resBody;
    } else if (resBody && typeof resBody === 'object') {
      if (Array.isArray(resBody.message)) {
        message = resBody.message.join('; ');
        fieldErrors = { general: resBody.message };
      } else if (resBody.message) {
        message = resBody.message;
      }
      if (resBody.code) {
        code = resBody.code;
      }
      if (resBody.fieldErrors) {
        fieldErrors = resBody.fieldErrors;
      }
    }

    response.status(statusCode).json({
      statusCode,
      code,
      message,
      fieldErrors,
      timestamp: new Date().toISOString(),
    });
  }
}
