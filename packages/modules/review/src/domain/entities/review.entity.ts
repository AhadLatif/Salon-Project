export interface ReviewEntity {
  id: string;
  businessId: string;
  branchId: string;
  appointmentId: string;
  businessCustomerId: string;
  authorUserId: string | null;
  rating: number;
  title: string | null;
  comment: string | null;
  isAnonymous: boolean;
  isHidden: boolean;
  moderatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
