import { Response } from 'express';
import { APIResponse } from '../types';
import { logger } from '../config/logger';

/**
 * Utility class for creating consistent API responses
 */
export class ApiResponseHelper {
  /**
   * Send a successful response
   */
  static sendSuccess<T>(
    res: Response,
    data: T,
    message: string = 'Operation successful',
    statusCode: number = 200,
  ): Response {
    const response: APIResponse<T> = {
      success: true,
      message,
      data,
    };
    return res.status(statusCode).json(response);
  }

  /**
   * Send an error response
   */
  static sendError(
    res: Response,
    message: string,
    errors: string[] | Error | unknown = [],
    statusCode: number = 500,
  ): Response {
    const errorMessages = this.formatErrors(errors);

    const response: APIResponse = {
      success: false,
      message,
      errors: errorMessages,
    };

    // Log the error for debugging
    if (statusCode >= 500) {
      logger.error(`API Error: ${message}`, { errors: errorMessages, statusCode });
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Send a not found response
   */
  static sendNotFound(res: Response, resource: string, id?: string | number): Response {
    const message = id ? `${resource} with ID ${id} not found` : `${resource} not found`;
    return this.sendError(res, message, [], 404);
  }

  /**
   * Send a validation error response
   */
  static sendValidationError(res: Response, errors: string[] | Error | unknown): Response {
    return this.sendError(res, 'Validation error', errors, 400);
  }

  /**
   * Send an unauthorized response
   */
  static sendUnauthorized(res: Response, message: string = 'Unauthorized'): Response {
    return this.sendError(res, message, [], 401);
  }

  /**
   * Send a forbidden response
   */
  static sendForbidden(res: Response, message: string = 'Forbidden'): Response {
    return this.sendError(res, message, [], 403);
  }

  /**
   * Send a bad request response
   */
  static sendBadRequest(res: Response, message: string, errors?: string[] | Error | unknown): Response {
    return this.sendError(res, message, errors, 400);
  }

  /**
   * Handle controller errors consistently
   */
  static handleControllerError(res: Response, error: unknown, defaultMessage: string = 'An error occurred'): Response {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        return this.sendNotFound(res, defaultMessage.replace('An error occurred', 'Resource'));
      }
      if (error.message.includes('validation') || error.message.includes('invalid')) {
        return this.sendValidationError(res, error);
      }
      return this.sendError(res, defaultMessage, error, 500);
    }
    return this.sendError(res, defaultMessage, error, 500);
  }

  /**
   * Format errors into string array
   */
  private static formatErrors(errors: string[] | Error | unknown): string[] {
    if (Array.isArray(errors)) {
      return errors;
    }
    if (errors instanceof Error) {
      return [errors.message];
    }
    if (errors) {
      return [String(errors)];
    }
    return [];
  }

  /**
   * Create a paginated response
   */
  static sendPaginatedSuccess<T>(
    res: Response,
    data: T[],
    total: number,
    page: number,
    pageSize: number,
    message: string = 'Data retrieved successfully',
  ): Response {
    const totalPages = Math.ceil(total / pageSize);
    const hasNext = page < totalPages;
    const hasPrevious = page > 1;

    const response: APIResponse<{
      items: T[];
      pagination: {
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
        hasNext: boolean;
        hasPrevious: boolean;
      };
    }> = {
      success: true,
      message,
      data: {
        items: data,
        pagination: {
          total,
          page,
          pageSize,
          totalPages,
          hasNext,
          hasPrevious,
        },
      },
    };

    return res.status(200).json(response);
  }
}

// Export helper functions for backward compatibility
export const sendSuccess = ApiResponseHelper.sendSuccess.bind(ApiResponseHelper);
export const sendError = ApiResponseHelper.sendError.bind(ApiResponseHelper);
export const sendNotFound = ApiResponseHelper.sendNotFound.bind(ApiResponseHelper);
export const sendValidationError = ApiResponseHelper.sendValidationError.bind(ApiResponseHelper);
export const sendUnauthorized = ApiResponseHelper.sendUnauthorized.bind(ApiResponseHelper);
export const sendForbidden = ApiResponseHelper.sendForbidden.bind(ApiResponseHelper);
export const sendBadRequest = ApiResponseHelper.sendBadRequest.bind(ApiResponseHelper);
export const handleControllerError = ApiResponseHelper.handleControllerError.bind(ApiResponseHelper);
export const sendPaginatedSuccess = ApiResponseHelper.sendPaginatedSuccess.bind(ApiResponseHelper);
