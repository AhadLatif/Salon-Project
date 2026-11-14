import type { AppointmentEntity } from '../../domain/entities/appointment.entity.js';
import type {
  CancelAppointmentData,
  IAppointmentRepository,
} from '../ports/appointment-repository.port.js';

/**
 * Cancels an appointment and deletes its staff calendar allocations.
 * Frees up the time slot immediately so other clients can book that staff member.
 */
export class CancelAppointmentUseCase {
  constructor(private readonly appointmentRepository: IAppointmentRepository) {}

  async execute(data: CancelAppointmentData): Promise<AppointmentEntity> {
    return await this.appointmentRepository.cancel(data);
  }
}
