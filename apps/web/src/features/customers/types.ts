export interface CustomerTag {
  id: string;
  name: string;
  color?: string | null;
}

export interface CustomerNote {
  id: string;
  customerId: string;
  authorId: string;
  note: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  gender: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  dateOfBirth: string | null;
  status: 'active' | 'archived' | 'blocked';
  marketingOptIn: boolean;
  tags?: CustomerTag[];
  createdAt: string;
  updatedAt: string;
}

export interface GetCustomersQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'archived' | 'all';
  tagId?: string;
  marketingOptIn?: boolean;
  sortBy?: 'name_asc' | 'name_desc' | 'newest' | 'oldest';
}

export interface CreateCustomerInput {
  firstName: string;
  lastName?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  dateOfBirth?: string | null;
  marketingOptIn?: boolean;
}

export interface UpdateCustomerInput {
  firstName?: string;
  lastName?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  dateOfBirth?: string | null;
  marketingOptIn?: boolean;
  status?: 'active' | 'archived' | 'blocked';
}
