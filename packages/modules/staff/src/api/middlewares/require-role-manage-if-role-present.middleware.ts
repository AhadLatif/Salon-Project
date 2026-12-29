import type { RequestHandler } from 'express';

/** Requires role management permission whenever a request supplies a role. */
export function createRequireRoleManageIfRolePresentMiddleware(
  requireRolesManage: RequestHandler,
): RequestHandler {
  return (req, res, next) => {
    if (req.body?.roleId !== undefined && req.body.roleId !== null) {
      requireRolesManage(req, res, next);
      return;
    }
    next();
  };
}
