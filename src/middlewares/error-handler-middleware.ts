import { NextFunction, Request, Response } from 'express';
import createHttpError, { HttpError } from 'http-errors';
import { DatabaseError, ValidationError } from 'sequelize';
import jwt from 'jsonwebtoken';

function errorHandler(error: Error, request: Request, response: Response, _next: NextFunction) {
  let httpError: HttpError;
  if (error instanceof jwt.TokenExpiredError) {
    httpError = new createHttpError.Unauthorized('"Authorization: Bearer" token expired.');
  } else if (error instanceof jwt.JsonWebTokenError) {
    httpError = new createHttpError.Unauthorized('"Authorization: Bearer" token invalid.');
  } else if (error instanceof ValidationError) {
    httpError = new createHttpError.BadRequest(error.message);
  } else if (error instanceof DatabaseError) {
    httpError = new createHttpError.BadRequest(error.message);
  } else if (createHttpError.isHttpError(error)) {
    httpError = error;
  } else {
    httpError = new createHttpError.InternalServerError(error.message || 'Internal Server Error');
  }

  const body: { message: string; stack?: string } = { message: httpError.message };
  if (process.env.NODE_ENV !== 'production') {
    body.stack = error.stack;
  }
  response.status(httpError.statusCode).json(body);
}

export default errorHandler;
