/**
 * Declarative capability policies for Calendar & Appointment domain workflows.
 */
export const appointmentAccess = {
  viewCalendar: { allOf: ['appointment.read'] },
  createBooking: { allOf: ['appointment.create'] },
  updateBooking: { allOf: ['appointment.update'] },
  cancelBooking: { allOf: ['appointment.cancel'] },
  viewAllStaffCalendars: { allOf: ['appointment.read', 'staff.read'] },
  viewClientContact: { allOf: ['customer.read'] },
  viewFinancials: { allOf: ['payment.read'] },
} as const;
