import { ResourceNotFoundError } from '@salon/shared';
import type { AppointmentEntity } from '../../domain/entities/appointment.entity.js';
import type { IAppointmentRepository } from '../ports/appointment-repository.port.js';

/**
 * Loads full appointment details including service segments, staff allocations, and audit history.
 * Scoped by business and optional branch ID so staff cannot inspect bookings from other locations.
 */
export class GetAppointmentDetailUseCase {
  constructor(private readonly appointmentRepository: IAppointmentRepository) {}

  async execute(
    businessId: string,
    appointmentId: string,
    branchId?: string,
  ): Promise<AppointmentEntity> {
    const appointment = await this.appointmentRepository.findById(
      businessId,
      appointmentId,
      branchId,
    );
    if (!appointment) {
      throw new ResourceNotFoundError(`Appointment ${appointmentId} not found in this business`);
    }
    return appointment;
  }
}
