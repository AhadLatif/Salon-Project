'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  DatePicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from '@salon/ui';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useCreateStaffMember, useUpdateStaffMember } from '../hooks';
import type { StaffMemberDetail } from '../types';

const staffFormSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(200),
  jobTitle: z.string().trim().max(100).optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contractor']),
  hireDate: z.string().optional(),
  biography: z.string().max(2000).optional(),
  excludeFromAutoAssignment: z.boolean(),
});

type StaffFormValues = z.infer<typeof staffFormSchema>;

interface StaffPersonalFormProps {
  staffMemberId?: string;
  member?: StaffMemberDetail | null;
  onSuccess?: () => void;
}

export function StaffPersonalForm({ staffMemberId, member, onSuccess }: StaffPersonalFormProps) {
  const router = useRouter();
  const isEditing = Boolean(staffMemberId);

  const createMutation = useCreateStaffMember();
  const updateMutation = useUpdateStaffMember();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StaffFormValues>({
    resolver: zodResolver(staffFormSchema),
    defaultValues: {
      displayName: '',
      jobTitle: '',
      employmentType: 'full_time',
      hireDate: '',
      biography: '',
      excludeFromAutoAssignment: false,
    },
  });

  useEffect(() => {
    if (member) {
      reset({
        displayName: member.displayName,
        jobTitle: member.jobTitle || '',
        employmentType: member.employmentType,
        hireDate: member.hireDate || '',
        biography: member.biography || '',
        excludeFromAutoAssignment: member.excludeFromAutoAssignment,
      });
    }
  }, [member, reset]);

  async function onSubmit(data: StaffFormValues) {
    try {
      if (isEditing && staffMemberId) {
        await updateMutation.mutateAsync({
          staffMemberId,
          payload: {
            displayName: data.displayName,
            jobTitle: data.jobTitle || null,
            employmentType: data.employmentType,
            hireDate: data.hireDate || null,
            biography: data.biography || null,
            excludeFromAutoAssignment: data.excludeFromAutoAssignment,
          },
        });
        toast.success('Team member profile updated');
        onSuccess?.();
      } else {
        await createMutation.mutateAsync({
          displayName: data.displayName,
          jobTitle: data.jobTitle || null,
          employmentType: data.employmentType,
          hireDate: data.hireDate || null,
          biography: data.biography || null,
          excludeFromAutoAssignment: data.excludeFromAutoAssignment,
        });
        toast.success('Team member added successfully');
        router.push('/partner/team');
      }
    } catch {
      toast.error('Failed to save team member');
    }
  }

  const initials = watch('displayName')
    ? watch('displayName')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w: string) => w[0])
        .join('')
        .toUpperCase()
    : 'TM';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 animate-step-enter">
      {/* Header with Circular Avatar & Initials */}
      <div className="flex items-center gap-4 pb-4 border-b border-border">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-xl shadow-sm">
          <span>{initials}</span>
        </div>
        <div>
          <h2 className="text-lg font-bold text-primary">
            {watch('displayName') || 'New Team Member'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {watch('jobTitle') || 'Stylist / Specialist'}
          </p>
        </div>
      </div>

      {/* Form Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="displayName" className="text-xs font-semibold text-primary">
            Full name <span className="text-danger">*</span>
          </label>
          <Input
            id="displayName"
            placeholder="e.g. Christine Lee"
            {...register('displayName')}
            aria-invalid={Boolean(errors.displayName)}
            className="text-xs h-10"
          />
          {errors.displayName && (
            <p className="text-2xs text-danger">{errors.displayName.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="jobTitle" className="text-xs font-semibold text-primary">
            Job title
          </label>
          <Input
            id="jobTitle"
            placeholder="e.g. Senior Colorist"
            {...register('jobTitle')}
            className="text-xs h-10"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="employmentType" className="text-xs font-semibold text-primary">
            Employment type
          </label>
          <Select
            value={watch('employmentType')}
            onValueChange={(val: 'full_time' | 'part_time' | 'contractor') =>
              setValue('employmentType', val)
            }
          >
            <SelectTrigger id="employmentType" className="h-10 text-xs">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full-time</SelectItem>
              <SelectItem value="part_time">Part-time</SelectItem>
              <SelectItem value="contractor">Contractor</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="hireDate" className="text-xs font-semibold text-primary">
            Hire date
          </label>
          <DatePicker
            value={watch('hireDate')}
            onChange={(val) => setValue('hireDate', val, { shouldDirty: true })}
            placeholder="Select hire date..."
            ariaLabel="Hire date"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="biography" className="text-xs font-semibold text-primary">
            Biography / Notes
          </label>
          <Textarea
            id="biography"
            placeholder="Specialties, certifications, client styling preferences…"
            rows={3}
            {...register('biography')}
            className="text-xs"
          />
        </div>

        <div className="sm:col-span-2 p-3.5 rounded-input border border-border bg-surface-faded flex items-center justify-between gap-4">
          <div className="min-w-0 pr-2">
            <p className="text-xs font-bold text-primary">Calendar Auto-assignment</p>
            <p className="text-2xs text-muted-foreground">
              Allow online clients to be automatically booked with this team member
            </p>
          </div>
          <Switch
            id="auto-assignment-switch"
            checked={!watch('excludeFromAutoAssignment')}
            onCheckedChange={(checked) =>
              setValue('excludeFromAutoAssignment', !checked, { shouldDirty: true })
            }
            aria-label="Calendar auto-assignment toggle"
          />
        </div>
      </div>

      {/* Submit Buttons */}
      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push('/partner/team')}
          className="rounded-btn text-xs"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="rounded-btn text-xs font-semibold px-6"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Saving…</span>
            </span>
          ) : isEditing ? (
            'Save changes'
          ) : (
            'Create team member'
          )}
        </Button>
      </div>
    </form>
  );
}
