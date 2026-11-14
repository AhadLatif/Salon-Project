export interface TokenPayload {
  userId: string;
  email: string;
}

export interface SignupTokenPayload {
  email: string;
  tokenHash: string;
}

export interface ITokenService {
  generateAccessToken(payload: TokenPayload): string; // NEW: opaque random string
  generateRefreshToken(): string;
  hashRefreshToken(token: string): string; // NEW: SHA-256
  verifyToken(token: string): TokenPayload;
  generateSignupToken(payload: SignupTokenPayload): string;
  verifySignupToken(token: string): SignupTokenPayload;
}
