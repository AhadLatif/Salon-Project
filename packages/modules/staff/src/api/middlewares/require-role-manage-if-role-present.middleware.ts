import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Enforces `business.roles.manage` permission if the request body explicitly attempts to assign or mutate `roleId`.
 *
 * Prevents unauthorized privilege escalation where an actor with basic `staff.invite` or `staff.update`
 * permissions assigns elevated roles without holding `business.roles.manage`.
 */
export function createRequireRoleManageIfRolePresentMiddleware(
  requireRolesManage: RequestHandler,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.body && req.body.roleId !== undefined && req.body.roleId !== null) {
      requireRolesManage(req, res, next);
      return;
    }
    next();
  };
}
