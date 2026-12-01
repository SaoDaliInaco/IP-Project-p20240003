import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

// Services check the rules they know about (duplicate email, product still ordered...)
// and throw a clear error. This filter is the safety net for the same problems when
// the database catches them first (for example two requests at the same moment).
// It makes sure they use the same JSON shape as every other error:
//   { "statusCode": 409, "message": "...", "error": "Conflict" }
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    const res = host.switchToHttp().getResponse<Response>();
    const { statusCode, message, error } = describe(exception.code);
    res.status(statusCode).json({ statusCode, message, error });
  }
}

function describe(code: string) {
  switch (code) {
    case 'P2002': // unique constraint failed
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'That value is already in use',
        error: 'Conflict',
      };
    case 'P2003': // foreign key constraint failed
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'This record is still referenced by other records',
        error: 'Conflict',
      };
    case 'P2025': // record not found
      return {
        statusCode: HttpStatus.NOT_FOUND,
        message: 'Record not found',
        error: 'Not Found',
      };
    default:
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
        error: 'Internal Server Error',
      };
  }
}
