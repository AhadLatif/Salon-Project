/**
 * Represents a portfolio showcase item for a staff member (Fresha work gallery),
 * optionally tagged with a catalog service (`serviceId`) for direct "Book Now" flows.
 * Maps 1:1 to the `staff_portfolio` pivot table.
 */
export interface StaffPortfolioEntity {
  businessId: string;
  staffMemberId: string;
  mediaFileId: string;
  serviceId: string | null;
  caption: string | null;
  displayOrder: number;
}
