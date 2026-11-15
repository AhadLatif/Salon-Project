/**
 * Represents a bookable salon service (e.g., "Haircut & Styling").
 * Maps 1:1 to the `services` table, tracking base pricing, service duration,
 * buffer times for cleanup/prep, and online booking availability.
 */
export interface ServiceEntity {
  id: string;
  businessId: string;
  categoryId: string;
  name: string;
  description: string | null;
  defaultPrice: string;
  defaultDurationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  color: string | null;
  isBookable: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
