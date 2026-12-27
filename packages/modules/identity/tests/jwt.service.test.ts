import { UnauthorizedError } from '@salon/shared';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { JwtService } from '../src/infrastructure/services/auth/jwt.service.js';

describe('JwtService Unit Tests (M-08 Token Expiry Distinction)', () => {
  const secret = 'test-jwt-secret-key-for-unit-tests';
  const jwtService = new JwtService(secret);

  it('should round-trip a valid access token', () => {
    const token = jwtService.generateAccessToken({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'client@example.com',
    });

    const decoded = jwtService.verifyToken(token);

    expect(decoded.userId).toBe('11111111-1111-1111-1111-111111111111');
    expect(decoded.email).toBe('client@example.com');
  });

  it('should throw UnauthorizedError with code TOKEN_EXPIRED when token is expired', () => {
    const expiredToken = jwt.sign(
      { userId: '11111111-1111-1111-1111-111111111111', email: 'client@example.com' },
      secret,
      { expiresIn: -10 },
    );

    let caught: unknown;
    try {
      jwtService.verifyToken(expiredToken);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(UnauthorizedError);
    expect((caught as UnauthorizedError).code).toBe('TOKEN_EXPIRED');
  });

  it('should throw UnauthorizedError with code UNAUTHORIZED when token signature is invalid', () => {
    const forgedToken = jwt.sign(
      { userId: '11111111-1111-1111-1111-111111111111', email: 'client@example.com' },
      'wrong-secret',
      { expiresIn: '15m' },
    );

    let caught: unknown;
    try {
      jwtService.verifyToken(forgedToken);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(UnauthorizedError);
    expect((caught as UnauthorizedError).code).toBe('UNAUTHORIZED');
  });
});
