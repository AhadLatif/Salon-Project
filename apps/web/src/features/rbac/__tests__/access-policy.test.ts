import { describe, expect, it } from 'vitest';
import {
  can,
  type EvaluatorContext,
  evaluateCapability,
  hasAll,
  hasAny,
} from '../access-policy.js';

describe('Central Workspace Capability Evaluator (access-policy)', () => {
  const regularStaffContext: EvaluatorContext = {
    roleId: 'role-receptionist',
    roleName: 'Receptionist',
    isOwner: false,
    permissions: ['appointment.read', 'customer.read', 'service.read'],
  };

  const managerContext: EvaluatorContext = {
    roleId: 'role-manager',
    roleName: 'Manager',
    isOwner: false,
    permissions: [
      'appointment.read',
      'appointment.create',
      'appointment.update',
      'customer.read',
      'customer.create',
      'customer.update',
      'service.read',
      'staff.read',
    ],
  };

  const ownerContext: EvaluatorContext = {
    roleId: 'role-owner',
    roleName: 'Owner',
    isOwner: true,
    permissions: [], // Even with empty permissions array, Owner status grants implicit bypass
  };

  describe('System Owner Bypass', () => {
    it('grants access to any capability regardless of policy requirements', () => {
      const result = evaluateCapability(
        { allOf: ['business.update', 'business.roles.manage', 'payment.refund'] },
        ownerContext,
      );

      expect(result).toEqual({
        allowed: true,
        status: 'allowed',
        isOwner: true,
        reason: 'owner_bypass',
      });
    });

    it('works via boolean helper can()', () => {
      expect(can('strictly.classified.perm', ownerContext)).toBe(true);
      expect(hasAll(['perm.a', 'perm.b'], ownerContext)).toBe(true);
      expect(hasAny(['perm.x', 'perm.y'], ownerContext)).toBe(true);
    });
  });

  describe('Lifecycle & Network States (Fail-Closed)', () => {
    it('returns loading state when query is loading', () => {
      const result = evaluateCapability('service.read', regularStaffContext, { isLoading: true });
      expect(result).toEqual({
        allowed: false,
        status: 'loading',
        isOwner: false,
        reason: 'loading',
      });
    });

    it('returns loading state when context is undefined', () => {
      const result = evaluateCapability('service.read', undefined);
      expect(result).toEqual({
        allowed: false,
        status: 'loading',
        isOwner: false,
        reason: 'loading',
      });
    });

    it('returns error state when query encounters an error', () => {
      const result = evaluateCapability('service.read', regularStaffContext, { isError: true });
      expect(result).toEqual({
        allowed: false,
        status: 'error',
        isOwner: false,
        reason: 'error',
      });
    });

    it('returns unauthenticated denial when context is null', () => {
      const result = evaluateCapability('service.read', null);
      expect(result).toEqual({
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'unauthenticated',
      });
    });
  });

  describe('Unrestricted Capabilities', () => {
    it('allows access when policy is null or undefined', () => {
      expect(evaluateCapability(null, regularStaffContext)).toEqual({
        allowed: true,
        status: 'allowed',
        isOwner: false,
        reason: 'permitted',
      });

      expect(evaluateCapability(undefined, regularStaffContext)).toEqual({
        allowed: true,
        status: 'allowed',
        isOwner: false,
        reason: 'permitted',
      });
    });
  });

  describe('Single Permission Evaluation', () => {
    it('allows when string permission is present', () => {
      const result = evaluateCapability('service.read', regularStaffContext);
      expect(result).toEqual({
        allowed: true,
        status: 'allowed',
        isOwner: false,
        reason: 'permitted',
      });
    });

    it('denies when string permission is absent', () => {
      const result = evaluateCapability('service.delete', regularStaffContext);
      expect(result).toEqual({
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'lacks_permission',
      });
    });

    it('allows when object { permission: string } is present', () => {
      const result = evaluateCapability({ permission: 'customer.read' }, regularStaffContext);
      expect(result.allowed).toBe(true);
    });
  });

  describe('allOf Semantics (Conjunction)', () => {
    it('allows only when ALL listed permissions are held', () => {
      const policy = { allOf: ['customer.read', 'customer.create', 'customer.update'] };

      // Receptionist only has customer.read
      expect(evaluateCapability(policy, regularStaffContext).allowed).toBe(false);

      // Manager has read, create, and update
      expect(evaluateCapability(policy, managerContext).allowed).toBe(true);
    });

    it('denies if even a single required permission is missing', () => {
      const policy = { allOf: ['service.read', 'service.create'] };
      expect(evaluateCapability(policy, regularStaffContext).allowed).toBe(false);
    });
  });

  describe('anyOf Semantics (Disjunction)', () => {
    it('allows when at least one candidate permission is held', () => {
      const policy = { anyOf: ['service.delete', 'service.read'] };
      expect(evaluateCapability(policy, regularStaffContext).allowed).toBe(true);
    });

    it('denies when none of the candidate permissions are held', () => {
      const policy = { anyOf: ['service.delete', 'service.create'] };
      expect(evaluateCapability(policy, regularStaffContext).allowed).toBe(false);
    });
  });

  describe('Composite allOf + anyOf Evaluation', () => {
    it('requires both allOf to be fully satisfied AND at least one anyOf candidate', () => {
      const compositePolicy = {
        allOf: ['service.read'],
        anyOf: ['service.update', 'staff.update'],
      };

      // Receptionist has service.read, but neither service.update nor staff.update
      expect(evaluateCapability(compositePolicy, regularStaffContext).allowed).toBe(false);

      // Add service.update to context
      const editorContext: EvaluatorContext = {
        ...regularStaffContext,
        permissions: ['service.read', 'service.update'],
      };
      expect(evaluateCapability(compositePolicy, editorContext).allowed).toBe(true);
    });
  });

  describe('Fail-Closed Boundary Invariants', () => {
    it('denies whitespace or empty string permissions', () => {
      expect(evaluateCapability('', regularStaffContext).allowed).toBe(false);
      expect(evaluateCapability('   ', regularStaffContext).allowed).toBe(false);
      expect(evaluateCapability({ allOf: [''] }, regularStaffContext).allowed).toBe(false);
    });

    it('handles Set<string> context efficiently', () => {
      const setContext: EvaluatorContext = {
        roleId: 'role-set',
        roleName: 'SetRole',
        isOwner: false,
        permissions: new Set(['calendar.read', 'service.read']),
      };

      expect(can('service.read', setContext)).toBe(true);
      expect(can('service.delete', setContext)).toBe(false);
    });
  });
});
