import type { AppointmentEntity } from '../../domain/entities/appointment.entity.js';
import type {
  IAppointmentRepository,
  TransitionAppointmentStatusData,
} from '../ports/appointment-repository.port.js';

/**
 * Drives the appointment lifecycle state machine (e.g., confirmed -> checked_in -> in_progress -> completed).
 * Ensures invalid or out-of-order transitions are blocked, and records status changes
 * in the audit history for tracking salon workflow.
 */
export class TransitionAppointmentStatusUseCase {
  constructor(private readonly appointmentRepository: IAppointmentRepository) {}

  async execute(data: TransitionAppointmentStatusData): Promise<AppointmentEntity> {
    return await this.appointmentRepository.transitionStatus(data);
  }
}
