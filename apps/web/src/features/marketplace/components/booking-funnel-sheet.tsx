'use client';

import { Button, cn, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { ArrowLeft, CheckCircle2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSession } from '@/features/auth/session';
import { MarketplaceApiError, useCreatePublicAppointment } from '../api';
import type {
  MarketplaceAvailableSlot,
  MarketplaceService,
  MarketplaceStaff,
  PublicBusinessDetail,
} from '../types';
import { BookingCheckoutForm } from './booking-checkout-form';
import { BookingEmailVerification } from './booking-email-verification';
import { BookingSlotPicker } from './booking-slot-picker';
import { BookingProfessionalStep, BookingServicesStep } from './booking-step-panels';

type BookingStep = 'services' | 'professional' | 'time' | 'confirm' | 'success';

const BOOKING_STEPS: Array<{
  id: Exclude<BookingStep, 'success'>;
  label: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'services',
    label: 'Services',
    title: 'Select services',
    subtitle: 'Choose one or more treatments for your visit.',
  },
  {
    id: 'professional',
    label: 'Professional',
    title: 'Select professional',
    subtitle: 'Pick your preferred specialist or choose maximum availability.',
  },
  {
    id: 'time',
    label: 'Date & Time',
    title: 'Select date and time',
    subtitle: 'Choose an open slot that works best for your schedule.',
  },
  {
    id: 'confirm',
    label: 'Confirm',
    title: 'Confirm your booking',
    subtitle: 'Review your appointment details and complete your reservation.',
  },
];

interface BookingFunnelSheetProps {
  isOpen: boolean;
  onClose: () => void;
  salon: PublicBusinessDetail;
  primaryBranch: PublicBusinessDetail['branches'][number] | undefined;
  initialService?: MarketplaceService | null;
}

export function BookingFunnelSheet({
  isOpen,
  onClose,
  salon,
  primaryBranch,
  initialService,
}: BookingFunnelSheetProps) {
  const router = useRouter();
  const { user, status } = useSession();
  const createAppointmentMutation = useCreatePublicAppointment();

  const [currentStep, setCurrentStep] = useState<BookingStep>('services');
  const [selectedServices, setSelectedServices] = useState<MarketplaceService[]>(
    initialService ? [initialService] : salon.services?.[0] ? [salon.services[0]] : [],
  );
  const [selectedStaff, setSelectedStaff] = useState<MarketplaceStaff | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<MarketplaceAvailableSlot | null>(null);

  const [firstName, setFirstName] = useState(user?.fullName?.split(' ')[0] || '');
  const [lastName, setLastName] = useState(user?.fullName?.split(' ')[1] || '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [emailToVerify, setEmailToVerify] = useState<string | null>(null);

  const allServices = salon.services ?? [];
  const allStaff = salon.staff ?? [];

  const activeStepIndex = BOOKING_STEPS.findIndex((s) => s.id === currentStep);
  const stepNumber = activeStepIndex >= 0 ? activeStepIndex + 1 : BOOKING_STEPS.length;
  const activeStepMeta = BOOKING_STEPS[activeStepIndex >= 0 ? activeStepIndex : 0];

  const handleToggleService = (service: MarketplaceService) => {
    if (selectedServices.some((s) => s.id === service.id)) {
      if (selectedServices.length > 1) {
        setSelectedSlot(null);
        setSelectedServices(selectedServices.filter((s) => s.id !== service.id));
      }
    } else if (selectedServices.length < 5) {
      setSelectedSlot(null);
      setSelectedServices([...selectedServices, service]);
    }
  };

  const handleBack = () => {
    if (currentStep === 'confirm') setCurrentStep('time');
    else if (currentStep === 'time') setCurrentStep('professional');
    else if (currentStep === 'professional') setCurrentStep('services');
    else onClose();
  };

  const handleNext = () => {
    if (currentStep === 'services') {
      if (selectedServices.length === 0) {
        toast.error('Please select at least one service');
        return;
      }
      setCurrentStep('professional');
    } else if (currentStep === 'professional') {
      setCurrentStep('time');
    } else if (currentStep === 'time') {
      if (!selectedSlot) {
        toast.error('Please select an appointment time slot');
        return;
      }
      setCurrentStep('confirm');
    }
  };

  const handleConfirmBooking = async () => {
    if (!firstName.trim()) {
      toast.error('Please enter your first name');
      return;
    }
    if (!primaryBranch) {
      toast.error('Salon location not found');
      return;
    }
    if (!selectedSlot) {
      toast.error('Please select a time slot');
      return;
    }

    try {
      await createAppointmentMutation.mutateAsync({
        businessId: salon.id,
        branchId: primaryBranch.id,
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim() || undefined,
        customerPhoneNumber: phoneNumber.trim() || undefined,
        scheduledStartAt: selectedSlot.startsAt,
        segments: selectedServices.map((s) => ({
          serviceId: s.id,
          staffMemberId: selectedSlot.staffMemberId,
          notes: notes.trim() || undefined,
        })),
      });

      setCurrentStep('success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reserve appointment';
      if (status !== 'authenticated') {
        toast.error('Please sign in or create an account to finalize your reservation');
        const returnTo = window.location.pathname + window.location.search;
        router.push(`/login?redirect=${encodeURIComponent(returnTo)}`);
        return;
      }
      if (
        err instanceof MarketplaceApiError &&
        err.status === 403 &&
        err.details?.email &&
        user?.email
      ) {
        setEmailToVerify(user.email);
        return;
      }
      toast.error(msg);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="fullscreen"
        hideCloseButton
        className="p-0 border-0 bg-surface flex flex-col"
      >
        <SheetTitle className="sr-only">Book appointment at {salon.name}</SheetTitle>
        <SheetDescription className="sr-only">
          Select services, specialist, date, time, and confirm your appointment.
        </SheetDescription>

        {/* 1. Edge-to-Edge Onboarding-Style Header & Stepper */}
        <header className="w-full border-b border-border bg-surface shrink-0">
          <div className="w-full px-4 sm:px-6 md:px-12 pt-3 pb-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {currentStep !== 'success' && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
                  aria-label="Previous step"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <span className="text-sm font-bold text-primary truncate">{salon.name}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
              aria-label="Close booking flow"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {currentStep !== 'success' && activeStepMeta && (
            <div className="w-full px-4 sm:px-6 md:px-12 pb-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold tracking-tight">
                <span className="text-muted-foreground text-2xs uppercase tracking-wider">
                  Step {stepNumber} of {BOOKING_STEPS.length}
                </span>
                <span className="text-primary font-bold text-xs">{activeStepMeta.label}</span>
              </div>

              <div
                className="flex items-center gap-1.5 w-full"
                role="progressbar"
                aria-valuenow={stepNumber}
                aria-valuemin={1}
                aria-valuemax={BOOKING_STEPS.length}
              >
                {BOOKING_STEPS.map((step, idx) => (
                  <div
                    key={step.id}
                    className={cn(
                      'h-1 flex-1 rounded-pill transition-[background-color] duration-250 ease-out',
                      idx + 1 <= stepNumber ? 'bg-primary' : 'bg-gray-200',
                    )}
                  />
                ))}
              </div>
            </div>
          )}
        </header>

        {/* 2. Centered Content Canvas (Matching OnboardingWizard) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 sm:py-12">
          <div
            key={currentStep}
            className="w-full max-w-3xl mx-auto min-w-0 animate-step-enter space-y-6"
          >
            {currentStep !== 'success' && activeStepMeta && (
              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
                  {activeStepMeta.title}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {activeStepMeta.subtitle}
                </p>
              </div>
            )}

            {/* Step 1: Select Services */}
            {currentStep === 'services' && (
              <BookingServicesStep
                services={allServices}
                selectedServices={selectedServices}
                onToggleService={handleToggleService}
                onNext={handleNext}
              />
            )}

            {/* Step 2: Select Professional */}
            {currentStep === 'professional' && (
              <BookingProfessionalStep
                staff={allStaff}
                selectedStaff={selectedStaff}
                onSelectStaff={(member) => {
                  if (selectedStaff?.id !== member?.id) setSelectedSlot(null);
                  setSelectedStaff(member);
                  setCurrentStep('time');
                }}
              />
            )}

            {/* Step 3: Select Date & Time */}
            {currentStep === 'time' && primaryBranch && selectedServices[0] && (
              <div className="space-y-6">
                <BookingSlotPicker
                  businessId={salon.id}
                  branchId={primaryBranch.id}
                  serviceId={selectedServices[0].id}
                  additionalServiceIds={
                    selectedServices
                      .slice(1)
                      .map(({ id }) => id)
                      .join(',') || undefined
                  }
                  timezone={primaryBranch.timezone}
                  staffMemberId={selectedStaff?.id}
                  selectedSlot={selectedSlot}
                  onSelectSlot={(slot) => {
                    setSelectedSlot(slot);
                  }}
                />

                <Button
                  size="lg"
                  disabled={!selectedSlot}
                  onClick={handleNext}
                  className="w-full rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold text-sm h-12 cursor-pointer"
                >
                  Continue to Review
                </Button>
              </div>
            )}

            {/* Step 4: Confirm Booking & Customer Details Form */}
            {currentStep === 'confirm' && emailToVerify && (
              <BookingEmailVerification
                key={emailToVerify}
                email={emailToVerify}
                onVerified={() => setEmailToVerify(null)}
              />
            )}
            {currentStep === 'confirm' && !emailToVerify && (
              <BookingCheckoutForm
                salon={salon}
                selectedServices={selectedServices}
                selectedStaff={selectedStaff}
                selectedSlot={selectedSlot}
                timezone={primaryBranch?.timezone ?? 'UTC'}
                firstName={firstName}
                onChangeFirstName={setFirstName}
                lastName={lastName}
                onChangeLastName={setLastName}
                phoneNumber={phoneNumber}
                onChangePhoneNumber={setPhoneNumber}
                notes={notes}
                onChangeNotes={setNotes}
                onSubmit={handleConfirmBooking}
                isPending={createAppointmentMutation.isPending}
              />
            )}

            {/* Success Screen */}
            {currentStep === 'success' && (
              <div className="py-12 text-center space-y-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success mx-auto">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <h3 className="text-2xl font-bold text-primary">Appointment Reserved!</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Your reservation at {salon.name} has been submitted. The salon will confirm your
                  appointment shortly.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      router.push('/profile?tab=activity');
                    }}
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
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
