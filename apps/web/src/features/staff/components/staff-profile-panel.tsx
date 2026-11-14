'use client';

import {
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
import { Camera, Check } from 'lucide-react';
import { useState } from 'react';
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { ColorDot, PALETTE_COLORS } from '@/features/services/color-palette';
import type { StaffMemberDetail } from '../types';
import type { StaffProfileFormValues } from './staff-editor-schema';
import { StaffEmailSection } from './staff-email-section';

interface StaffProfilePanelProps {
  register: UseFormRegister<StaffProfileFormValues>;
  watch: UseFormWatch<StaffProfileFormValues>;
  setValue: UseFormSetValue<StaffProfileFormValues>;
  errors: FieldErrors<StaffProfileFormValues>;
  isEditing?: boolean;
  member?: StaffMemberDetail | null;
}

export function StaffProfilePanel({
  register,
  watch,
  setValue,
  errors,
  isEditing = true,
  member,
}: StaffProfilePanelProps) {
  const displayName = watch('displayName') || '';
  const jobTitle = watch('jobTitle') || '';
  const employmentType = watch('employmentType') || 'full_time';
  const hireDate = watch('hireDate');
  const biography = watch('biography') || '';
  const excludeFromAutoAssignment = watch('excludeFromAutoAssignment') || false;

  const [selectedColor, setSelectedColor] = useState<string>('service-1');

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w: string) => w[0])
      .join('')
      .toUpperCase() || 'TM';

  function handleColorSelect(colorId: string) {
    setSelectedColor(colorId);
    setValue('calendarColor', colorId, { shouldValidate: true, shouldDirty: true });
  }

  return (
    <div className="space-y-8">
      {/* Profile Section Header */}
      <div>
        <h2 className="text-xl font-bold text-primary">Profile</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your team member&apos;s personal profile and public details.
        </p>
      </div>

      {/* Avatar with Camera Overlay */}
      <div className="flex items-center gap-5">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-border text-primary font-bold text-2xl shadow-sm">
          <span>{initials}</span>
          <button
            type="button"
            aria-label="Upload photo"
            className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow-md hover:bg-gray-800 transition-colors"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-0.5">
          <p className="text-base font-bold text-primary">{displayName || 'New Team Member'}</p>
          <p className="text-sm text-muted-foreground">
            {jobTitle || 'Specialist'} •{' '}
            <span className="capitalize">{employmentType.replace('_', ' ')}</span>
          </p>
        </div>
      </div>

      {/* Profile Inputs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="displayName" className="text-sm font-semibold text-primary">
            Full name <span className="text-danger">*</span>
          </label>
          <Input
            id="displayName"
            placeholder="e.g. Christine Lee"
            {...register('displayName')}
            aria-invalid={Boolean(errors.displayName)}
            className="h-11 text-sm rounded-input"
          />
          {errors.displayName && (
            <p className="text-xs text-danger">{errors.displayName.message}</p>
          )}
        </div>

        {/* Email Address Section */}
        <StaffEmailSection
          register={register}
          setValue={setValue}
          errors={errors}
          isEditing={isEditing}
          member={member}
          displayName={displayName}
        />

        <div className="space-y-2">
          <label htmlFor="jobTitle" className="text-sm font-semibold text-primary">
            Job title
          </label>
          <Input
            id="jobTitle"
            placeholder="e.g. Senior Colorist"
            {...register('jobTitle')}
            aria-invalid={Boolean(errors.jobTitle)}
            className="h-11 text-sm rounded-input"
          />
          {errors.jobTitle && <p className="text-xs text-danger">{errors.jobTitle.message}</p>}
          <p className="text-xs text-muted-foreground">Visible to clients online</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="employmentType" className="text-sm font-semibold text-primary">
            Employment type
          </label>
          <Select
            value={employmentType}
            onValueChange={(val: 'full_time' | 'part_time' | 'contractor') =>
              setValue('employmentType', val, { shouldValidate: true, shouldDirty: true })
            }
          >
            <SelectTrigger id="employmentType" className="h-11 text-sm rounded-input">
              <SelectValue placeholder="Select employment type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full-time</SelectItem>
              <SelectItem value="part_time">Part-time</SelectItem>
              <SelectItem value="contractor">Contractor</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Calendar Booking Color Palette */}
        <div className="space-y-2.5 sm:col-span-2">
          <span id="calendar-color-label" className="text-sm font-semibold text-primary block">
            Calendar color
          </span>
          <div
            role="radiogroup"
            aria-labelledby="calendar-color-label"
            className="flex flex-wrap items-center gap-3"
          >
            {PALETTE_COLORS.map((color) => {
              const isSelected = selectedColor === color.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => handleColorSelect(color.id)}
                  aria-label={color.label}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-opacity cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-primary ring-offset-2 opacity-100'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <ColorDot color={color.id} className="h-8 w-8" />
                  {isSelected && <Check className="absolute h-4 w-4 text-white stroke-[3]" />}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Used to identify this team member&apos;s appointments on the calendar schedule
          </p>
        </div>
      </div>

      {/* Work Details Section */}
      <div className="pt-8 border-t border-border space-y-6">
        <div>
          <h2 className="text-xl font-bold text-primary">Work details</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your team member&apos;s start date, employment details, and notes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
          <div className="space-y-2">
            <span className="text-sm font-semibold text-primary block">Start date / Hire date</span>
            <DatePicker
              value={hireDate}
              onChange={(val) =>
                setValue('hireDate', val, { shouldValidate: true, shouldDirty: true })
              }
              placeholder="Select start date"
              ariaLabel="Start date / Hire date"
              className="h-11 text-sm rounded-input w-full"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center justify-between">
              <label htmlFor="biography" className="text-sm font-semibold text-primary">
                Stylist notes / Bio
              </label>
              <span className="text-xs text-muted-foreground">{biography.length}/1000</span>
            </div>
            <Textarea
              id="biography"
              placeholder="Styling specialties, certifications, preferences…"
              rows={4}
              maxLength={1000}
              {...register('biography')}
              className="text-sm rounded-input"
            />
          </div>

          <div className="sm:col-span-2 p-4 rounded-card border border-border bg-surface-faded flex items-center justify-between gap-4 shadow-sm">
            <div className="min-w-0 pr-2">
              <p className="text-sm font-bold text-primary">Calendar Auto-assignment</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Allow online clients to be automatically booked with this team member
              </p>
            </div>
            <Switch
              id="staff-profile-auto-assignment-switch"
              checked={!excludeFromAutoAssignment}
              onCheckedChange={(checked) =>
                setValue('excludeFromAutoAssignment', !checked, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
              aria-label="Toggle calendar auto-assignment"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
