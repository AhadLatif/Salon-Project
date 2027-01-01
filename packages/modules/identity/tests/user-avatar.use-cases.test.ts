import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { ResourceNotFoundError } from '@salon/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { identityOpenApiRegistry } from '../src/api/docs/identity.openapi.js';
import { updateProfileSchema } from '../src/api/dtos/update-profile.schema.js';
import {
  createFailClosedMiddleware,
  createRequireConfiguredDependencyMiddleware,
} from '../src/api/middlewares/avatar-upload-guard.middleware.js';
import type {
  IUserAvatarMediaPort,
  UploadedPersonalMedia,
} from '../src/application/ports/user-avatar-media.port.js';
import type { IUserRepository } from '../src/application/ports/user-repository.port.js';
import { RemoveUserAvatarUseCase } from '../src/application/use-cases/remove-user-avatar.use-case.js';
import { UpdateProfileUseCase } from '../src/application/use-cases/update-profile.use-case.js';
import { UploadUserAvatarUseCase } from '../src/application/use-cases/upload-user-avatar.use-case.js';
import type { UserEntity } from '../src/domain/entities/user.entity.js';
import { extractManagedUserAvatarMediaId } from '../src/domain/policies/user-avatar.policy.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '99999999-9999-4999-8999-999999999999';
const OLD_MEDIA_ID = '22222222-2222-4222-8222-222222222222';
const NEW_MEDIA_ID = '33333333-3333-4333-8333-333333333333';

const PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

function buildUser(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: USER_ID,
    firstName: 'Ada',
    lastName: 'Lovelace',
    primaryEmail: 'ada@example.com',
    primaryPhone: '+447123456789',
    avatarUrl: null,
    status: 'active',
    emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    phoneVerifiedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function buildUploadedAvatar(
  overrides: Partial<UploadedPersonalMedia> = {},
): UploadedPersonalMedia {
  return {
    id: NEW_MEDIA_ID,
    businessId: null,
    mimeType: 'image/png',
    fileSizeBytes: PNG_BUFFER.length,
    url: `https://cdn.example.com/users/${USER_ID}/${NEW_MEDIA_ID}.png`,
    ...overrides,
  };
}

function createMocks(user: UserEntity | null) {
  const userRepository: IUserRepository = {
    findByEmail: vi.fn(),
    findById: vi.fn().mockResolvedValue(user),
    createWithEmailAuth: vi.fn(),
    findUserPassword: vi.fn(),
    findEmailAuthProvider: vi.fn(),
    markEmailVerified: vi.fn(),
    updateProfile: vi.fn().mockImplementation(async (_id, data: { avatarUrl?: string | null }) =>
      buildUser({
        ...(user ?? {}),
        avatarUrl: data.avatarUrl ?? null,
      }),
    ),
    updatePassword: vi.fn(),
  };

  const avatarMediaPort: IUserAvatarMediaPort = {
    uploadPersonalImage: vi.fn().mockResolvedValue(buildUploadedAvatar()),
    deletePersonalImage: vi.fn().mockResolvedValue(undefined),
  };

  return { userRepository, avatarMediaPort };
}

describe('extractManagedUserAvatarMediaId', () => {
  it('extracts UUID from managed URLs across storage drivers and query strings', () => {
    expect(
      extractManagedUserAvatarMediaId(
        `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.webp`,
        USER_ID,
      ),
    ).toBe(OLD_MEDIA_ID);

    expect(
      extractManagedUserAvatarMediaId(
        `http://localhost:3000/uploads/users/${USER_ID}/${OLD_MEDIA_ID}.png?v=2`,
        USER_ID,
      ),
    ).toBe(OLD_MEDIA_ID);

    expect(
      extractManagedUserAvatarMediaId(
        `memory://media/users/${USER_ID}/${OLD_MEDIA_ID}.jpg`,
        USER_ID,
      ),
    ).toBe(OLD_MEDIA_ID);

    expect(extractManagedUserAvatarMediaId(`/users/${USER_ID}/${OLD_MEDIA_ID}.jpeg`, USER_ID)).toBe(
      OLD_MEDIA_ID,
    );
  });

  it('returns null for external URLs, other users, spoofed hostnames, or invalid filenames', () => {
    expect(extractManagedUserAvatarMediaId(null, USER_ID)).toBeNull();
    expect(
      extractManagedUserAvatarMediaId('https://external.example.com/a.png', USER_ID),
    ).toBeNull();
    expect(
      extractManagedUserAvatarMediaId(
        `https://cdn.example.com/users/${OTHER_USER_ID}/${OLD_MEDIA_ID}.png`,
        USER_ID,
      ),
    ).toBeNull();
    expect(
      extractManagedUserAvatarMediaId(`https://users/${USER_ID}/${OLD_MEDIA_ID}.png`, USER_ID),
    ).toBeNull();
    expect(
      extractManagedUserAvatarMediaId(
        `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.svg`,
        USER_ID,
      ),
    ).toBeNull();
    expect(
      extractManagedUserAvatarMediaId(
        `https://cdn.example.com/users/${USER_ID}/not-a-uuid.png`,
        USER_ID,
      ),
    ).toBeNull();
  });
});

describe('UploadUserAvatarUseCase', () => {
  it('uploads avatar, persists users.avatarUrl, and deletes previous managed avatar', async () => {
    const existing = buildUser({
      avatarUrl: `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.jpg`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    const useCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);

    const result = await useCase.execute({
      userId: USER_ID,
      buffer: PNG_BUFFER,
      originalFilename: 'portrait.png',
    });

    expect(avatarMediaPort.uploadPersonalImage).toHaveBeenCalledWith({
      userId: USER_ID,
      buffer: PNG_BUFFER,
      originalFilename: 'portrait.png',
    });
    expect(userRepository.updateProfile).toHaveBeenCalledWith(USER_ID, {
      avatarUrl: `https://cdn.example.com/users/${USER_ID}/${NEW_MEDIA_ID}.png`,
    });
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledTimes(1);
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, OLD_MEDIA_ID);
    expect(result.user.avatarUrl).toBe(
      `https://cdn.example.com/users/${USER_ID}/${NEW_MEDIA_ID}.png`,
    );
    expect(result.avatar).toEqual(buildUploadedAvatar());
  });

  it('does not fail the upload if best-effort cleanup of the previous avatar fails', async () => {
    const existing = buildUser({
      avatarUrl: `/uploads/users/${USER_ID}/${OLD_MEDIA_ID}.webp`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    vi.mocked(avatarMediaPort.deletePersonalImage).mockRejectedValueOnce(
      new Error('Storage transient failure'),
    );
    const useCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);

    const result = await useCase.execute({
      userId: USER_ID,
      buffer: PNG_BUFFER,
      originalFilename: 'new.png',
    });

    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, OLD_MEDIA_ID);
    expect(result.avatar.id).toBe(NEW_MEDIA_ID);
  });

  it('throws 404 ResourceNotFoundError before uploading when user does not exist', async () => {
    const { userRepository, avatarMediaPort } = createMocks(null);
    const useCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);

    await expect(
      useCase.execute({
        userId: USER_ID,
        buffer: PNG_BUFFER,
        originalFilename: 'portrait.png',
      }),
    ).rejects.toThrow(ResourceNotFoundError);

    expect(avatarMediaPort.uploadPersonalImage).not.toHaveBeenCalled();
    expect(userRepository.updateProfile).not.toHaveBeenCalled();
  });

  it('rolls back uploaded personal media on DB update failure and rethrows the original error', async () => {
    const existing = buildUser({
      avatarUrl: `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.jpg`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    const dbFailure = new Error('DB connection lost');
    vi.mocked(userRepository.updateProfile).mockRejectedValueOnce(dbFailure);
    const useCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);

    await expect(
      useCase.execute({
        userId: USER_ID,
        buffer: PNG_BUFFER,
        originalFilename: 'portrait.png',
      }),
    ).rejects.toThrow(dbFailure);

    // Must clean up the newly uploaded orphan, and MUST NOT delete the old still-active avatar.
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledTimes(1);
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, NEW_MEDIA_ID);
  });

  it('preserves the original DB error even if compensating rollback delete rejects', async () => {
    const { userRepository, avatarMediaPort } = createMocks(buildUser());
    const dbFailure = new Error('Constraint violation');
    vi.mocked(userRepository.updateProfile).mockRejectedValueOnce(dbFailure);
    vi.mocked(avatarMediaPort.deletePersonalImage).mockRejectedValueOnce(
      new Error('Rollback storage timeout'),
    );
    const useCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);

    await expect(
      useCase.execute({
        userId: USER_ID,
        buffer: PNG_BUFFER,
      }),
    ).rejects.toThrow(dbFailure);

    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, NEW_MEDIA_ID);
  });
});

describe('RemoveUserAvatarUseCase', () => {
  it('clears avatarUrl to null and best-effort deletes the previous managed avatar', async () => {
    const existing = buildUser({
      avatarUrl: `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.png`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    const useCase = new RemoveUserAvatarUseCase(userRepository, avatarMediaPort);

    const updated = await useCase.execute({ userId: USER_ID });

    expect(userRepository.updateProfile).toHaveBeenCalledWith(USER_ID, { avatarUrl: null });
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, OLD_MEDIA_ID);
    expect(updated.avatarUrl).toBeNull();
  });

  it('UpdateProfileUseCase cleans up previous managed avatar when clearing avatarUrl to null', async () => {
    const existing = buildUser({
      avatarUrl: `https://cdn.example.com/users/${USER_ID}/${OLD_MEDIA_ID}.png`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    const useCase = new UpdateProfileUseCase(userRepository, avatarMediaPort);

    const updated = await useCase.execute({
      userId: USER_ID,
      firstName: 'Updated',
      avatarUrl: null,
    });

    expect(userRepository.updateProfile).toHaveBeenCalledWith(USER_ID, {
      firstName: 'Updated',
      avatarUrl: null,
    });
    expect(avatarMediaPort.deletePersonalImage).toHaveBeenCalledWith(USER_ID, OLD_MEDIA_ID);
    expect(updated.avatarUrl).toBeNull();
  });

  it('clears avatarUrl without calling deletePersonalImage when avatar was null or external', async () => {
    const existing = buildUser({
      avatarUrl: 'https://third-party.example.com/legacy-avatar.png',
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    const useCase = new RemoveUserAvatarUseCase(userRepository, avatarMediaPort);

    const updated = await useCase.execute({ userId: USER_ID });

    expect(userRepository.updateProfile).toHaveBeenCalledWith(USER_ID, { avatarUrl: null });
    expect(avatarMediaPort.deletePersonalImage).not.toHaveBeenCalled();
    expect(updated.avatarUrl).toBeNull();
  });

  it('succeeds even if best-effort cleanup fails', async () => {
    const existing = buildUser({
      avatarUrl: `/uploads/users/${USER_ID}/${OLD_MEDIA_ID}.jpg`,
    });
    const { userRepository, avatarMediaPort } = createMocks(existing);
    vi.mocked(avatarMediaPort.deletePersonalImage).mockRejectedValueOnce(new Error('Already gone'));
    const useCase = new RemoveUserAvatarUseCase(userRepository, avatarMediaPort);

    const updated = await useCase.execute({ userId: USER_ID });

    expect(updated.avatarUrl).toBeNull();
  });

  it('throws 404 ResourceNotFoundError when user does not exist', async () => {
    const { userRepository, avatarMediaPort } = createMocks(null);
    const useCase = new RemoveUserAvatarUseCase(userRepository, avatarMediaPort);

    await expect(useCase.execute({ userId: USER_ID })).rejects.toThrow(ResourceNotFoundError);
    expect(userRepository.updateProfile).not.toHaveBeenCalled();
    expect(avatarMediaPort.deletePersonalImage).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/v1/auth/me updateProfileSchema avatarUrl validation', () => {
  it('accepts profile updates without avatarUrl or with avatarUrl: null', () => {
    const withoutAvatar = updateProfileSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '+447123456789',
    });
    expect(withoutAvatar.success).toBe(true);

    const clearingAvatar = updateProfileSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      avatarUrl: null,
    });
    expect(clearingAvatar.success).toBe(true);
    if (clearingAvatar.success) {
      expect(clearingAvatar.data.avatarUrl).toBeNull();
    }
  });

  it('rejects arbitrary non-null avatarUrl strings on PATCH /me', () => {
    const externalUrl = updateProfileSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      avatarUrl: 'https://evil.example.com/tracker.png',
    });
    expect(externalUrl.success).toBe(false);

    const emptyString = updateProfileSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      avatarUrl: '',
    });
    expect(emptyString.success).toBe(false);

    const jsScheme = updateProfileSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      avatarUrl: 'javascript:alert(1)',
    });
    expect(jsScheme.success).toBe(false);
  });
});

describe('Fail-closed avatar middleware guards', () => {
  it('halts with Security misconfiguration error when middleware or port is omitted', () => {
    const failClosed = createFailClosedMiddleware(undefined, 'avatarUploadRateLimiter');
    const next = vi.fn<NextFunction>();

    failClosed({} as Request, {} as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain('Security misconfiguration: avatarUploadRateLimiter');

    const portGuard = createRequireConfiguredDependencyMiddleware(false, 'avatarMediaPort');
    const portNext = vi.fn<NextFunction>();
    portGuard({} as Request, {} as Response, portNext);

    expect(portNext).toHaveBeenCalledTimes(1);
    const portErr = portNext.mock.calls[0]?.[0];
    expect(portErr).toBeInstanceOf(Error);
    expect((portErr as Error).message).toContain('Security misconfiguration: avatarMediaPort');
  });

  it('invokes wrapped middleware and passes through when configured', () => {
    const inner = vi.fn<RequestHandler>((_req, _res, next) => next());
    const wrapped = createFailClosedMiddleware(inner, 'avatarUploadMiddleware');
    const next = vi.fn<NextFunction>();

    wrapped({} as Request, {} as Response, next);
    expect(inner).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();

    const portGuard = createRequireConfiguredDependencyMiddleware(true, 'avatarMediaPort');
    const portNext = vi.fn<NextFunction>();
    portGuard({} as Request, {} as Response, portNext);
    expect(portNext).toHaveBeenCalledWith();
  });
});

describe('Identity OpenAPI avatar endpoints', () => {
  it('documents POST and DELETE /api/v1/auth/me/avatar cleanly in OpenAPI 3.1', () => {
    const generator = new OpenApiGeneratorV31(identityOpenApiRegistry.definitions);
    const doc = generator.generateDocument({
      openapi: '3.1.0',
      info: { title: 'Identity Test', version: '1.0.0' },
    });

    const avatarPath = doc.paths?.['/api/v1/auth/me/avatar'];
    expect(avatarPath?.post).toBeDefined();
    expect(avatarPath?.post?.requestBody).toBeDefined();
    expect(Object.keys(avatarPath?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '400', '401', '404', '429', '503']),
    );

    expect(avatarPath?.delete).toBeDefined();
    expect(Object.keys(avatarPath?.delete?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '401', '404']),
    );
  });
});
