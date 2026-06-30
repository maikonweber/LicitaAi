import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = 'Erro interno';
    let detail = 'Ocorreu um erro inesperado';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        detail = body;
      } else if (typeof body === 'object' && body !== null) {
        const obj = body as Record<string, unknown>;
        title = (obj.error as string) ?? title;
        detail = Array.isArray(obj.message)
          ? (obj.message as string[]).join(', ')
          : ((obj.message as string) ?? detail);
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
      detail = exception.message;
    }

    response.status(status).json({
      type: `https://api.licitamais.ai/errors/${status}`,
      title,
      status,
      detail,
    });
  }
}
