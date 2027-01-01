export interface ReviewResponseEntity {
  id: string;
  businessId: string;
  reviewId: string;
  businessMemberId: string;
  body: string;
  responderType: 'business' | 'team_member';
  responderName: string | null;
  visibility: 'public' | 'private';
  createdAt: Date;
  updatedAt: Date;
}
