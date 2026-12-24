import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AllProvidersFailedError } from '../llm/llm.errors';

@Catch(AllProvidersFailedError)
export class ProvidersFailedFilter implements ExceptionFilter {
  catch(error: AllProvidersFailedError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(503).json({
      statusCode: 503,
      error: 'Service Unavailable',
      message: error.message,
    });
  }
}
