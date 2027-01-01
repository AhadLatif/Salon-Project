import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Fail-closed wrapper for security/upload middleware dependencies.
 * If a required middleware is omitted during module composition, halts the request
 * with a 500 misconfiguration error instead of failing open as a pass-through no-op.
 */
export function createFailClosedMiddleware(
  middleware: RequestHandler | undefined,
  dependencyName: string,
): RequestHandler {
  if (middleware) {
    return middleware;
  }

  return function failClosedMiddleware(_req: Request, _res: Response, next: NextFunction): void {
    next(
      new Error(
        `Security misconfiguration: ${dependencyName} was not wired into createIdentityModule.`,
      ),
    );
  };
}

/**
 * Fail-closed route guard that verifies a required runtime dependency (such as a port)
 * was wired into the module before allowing the request into the controller.
 */
export function createRequireConfiguredDependencyMiddleware(
  isConfigured: boolean,
  dependencyName: string,
): RequestHandler {
  return function requireConfiguredDependencyMiddleware(
    _req: Request,
    _res: Response,
    next: NextFunction,
  ): void {
    if (!isConfigured) {
      next(
        new Error(
          `Security misconfiguration: ${dependencyName} was not wired into createIdentityModule.`,
        ),
      );
      return;
    }
    next();
  };
}
