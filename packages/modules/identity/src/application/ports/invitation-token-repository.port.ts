export interface InvitationTokenContext {
  businessId: string;
  businessName: string;
  businessMemberId: string;
  roleId: string;
  roleName: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface InvitationTokenRecord {
  id: string;
  userId: string | null;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  context: InvitationTokenContext;
  createdAt: Date;
}

export interface CreateInvitationTokenData {
  userId: string | null;
  tokenHash: string;
  expiresAt: Date;
  context: InvitationTokenContext;
}

export interface IInvitationTokenRepository {
  create(data: CreateInvitationTokenData): Promise<InvitationTokenRecord>;
  invalidateActiveForBusiness(businessId: string, businessMemberId: string): Promise<void>;
  findActiveByHash(tokenHash: string): Promise<InvitationTokenRecord | null>;
  consumeByIdAtomic(id: string): Promise<InvitationTokenRecord | null>;
}
