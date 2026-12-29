import { Button } from '@salon/ui';
import { CheckCircle2 } from 'lucide-react';

export function BookingSuccess({
  salonName,
  onClose,
  onViewBookings,
}: {
  salonName: string;
  onClose: () => void;
  onViewBookings: () => void;
}) {
  return (
    <div className="py-12 text-center space-y-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success mx-auto">
        <CheckCircle2 className="h-9 w-9" />
      </div>
      <h3 className="text-2xl font-bold text-primary">Appointment Reserved!</h3>
      <p className="text-sm text-muted-foreground max-w-md mx-auto">
        Your reservation at {salonName} has been submitted. The salon will confirm your appointment
        shortly.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button
          size="lg"
          variant="outline"
          onClick={onViewBookings}
          className="rounded-btn px-6 h-11 text-sm font-semibold cursor-pointer"
        >
          View my bookings
        </Button>
        <Button
          size="lg"
          onClick={onClose}
          className="rounded-btn bg-primary text-primary-foreground px-8 h-11 text-sm font-semibold cursor-pointer"
        >
          Done
        </Button>
      </div>
    </div>
  );
}
