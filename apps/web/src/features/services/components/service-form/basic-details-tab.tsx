'use client';

import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@salon/ui';
import { Plus } from 'lucide-react';
import {
  type Control,
  Controller,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { useCapability } from '@/features/rbac';

import { serviceAccess } from '../../access';
import {
  getDurationOptions,
  type PriceType,
  parseBufferMinutes,
  type ServiceFormValues,
} from '../../schema';
import type { ServiceCategory } from '../../types';
import { ServiceColorPicker } from './service-color-picker';

interface BasicDetailsTabProps {
  register: UseFormRegister<ServiceFormValues>;
  control: Control<ServiceFormValues>;
  errors: FieldErrors<ServiceFormValues>;
  setValue: UseFormSetValue<ServiceFormValues>;
  watchedName: string;
  watchedDescription: string;
  watchedPriceType: PriceType;
  watchedColor: string;
  watchedDuration: number;
  categories: ServiceCategory[];
  onOpenAddCategory: () => void;
  showExtraTime: boolean;
  onToggleExtraTime: () => void;
}

export function BasicDetailsTab({
  register,
  control,
  errors,
  setValue,
  watchedName,
  watchedDescription,
  watchedPriceType,
  watchedColor,
  watchedDuration,
  categories,
  onOpenAddCategory,
  showExtraTime,
  onToggleExtraTime,
}: BasicDetailsTabProps) {
  const { allowed: canCreateCategory } = useCapability(serviceAccess.create);
  const durationOptions = getDurationOptions(watchedDuration);

  return (
    <div className="space-y-8 animate-step-enter">
      {/* Section A: Basic details */}
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-primary">Basic details</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your treatment name, menu category, and public description.
          </p>
        </div>

        {/* 1. Treatment Name with Character Counter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="service-name" className="text-sm font-semibold text-primary">
              Treatment name <span className="text-danger">*</span>
            </label>
            <span className="text-xs text-muted-foreground font-mono">
              {watchedName.length}/150
            </span>
          </div>

          <Input
            id="service-name"
            placeholder="e.g. Wash & blowdry"
            className="h-11 rounded-input text-sm px-4"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'service-name-error' : undefined}
            {...register('name')}
          />
          {errors.name && (
            <p id="service-name-error" role="alert" className="text-xs font-medium text-danger">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* 2. Menu Category */}
        <div className="space-y-2">
          <label htmlFor="service-category" className="text-sm font-semibold text-primary">
            Menu category <span className="text-danger">*</span>
          </label>
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="service-category"
                  aria-invalid={Boolean(errors.categoryId)}
                  aria-describedby={
                    errors.categoryId ? 'service-category-error' : 'service-category-hint'
                  }
                  className="h-11 text-sm rounded-input px-4"
                >
                  <SelectValue placeholder="Select category..." />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      <span>{cat.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <div className="flex items-center justify-between pt-0.5">
            <p id="service-category-hint" className="text-xs text-muted-foreground">
              Displayed to you and clients when booking online
            </p>
            {canCreateCategory && (
              <button
                type="button"
                onClick={onOpenAddCategory}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                + New category
              </button>
            )}
          </div>
          {errors.categoryId && (
            <p id="service-category-error" role="alert" className="text-xs font-medium text-danger">
              {errors.categoryId.message}
            </p>
          )}
        </div>

        {/* 3. Description with Counter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="service-desc" className="text-sm font-semibold text-primary">
              Description{' '}
              <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
            </label>
            <span className="text-xs text-muted-foreground font-mono">
              {watchedDescription.length}/1000
            </span>
          </div>

          <Textarea
            id="service-desc"
            rows={3}
            placeholder="Add a clear summary of what the service includes…"
            className="w-full text-sm rounded-input p-3.5"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'service-desc-error' : undefined}
            {...register('description')}
          />
          {errors.description && (
            <p id="service-desc-error" role="alert" className="text-xs font-medium text-danger">
              {errors.description.message}
            </p>
          )}
        </div>
      </div>

      {/* Section B: Pricing and duration */}
      <div className="pt-8 border-t border-border space-y-6">
        <div>
          <h2 className="text-xl font-bold text-primary">Pricing and duration</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Configure treatment pricing structure, standard duration, and buffer intervals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Price Type */}
          <div className="space-y-2">
            <label htmlFor="price-type" className="text-sm font-semibold text-primary">
              Price type
            </label>
            <Controller
              control={control}
              name="priceType"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val as PriceType);
                    if (val === 'free') {
                      setValue('price', '0.00', { shouldDirty: true, shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger id="price-type" className="h-11 text-sm rounded-input px-4">
                    <SelectValue placeholder="Price type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed</SelectItem>
                    <SelectItem value="free">Free</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Price */}
          <div className="space-y-2">
            <label htmlFor="service-price" className="text-sm font-semibold text-primary">
              Price
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                $
              </span>
              <Input
                id="service-price"
                disabled={watchedPriceType === 'free'}
                placeholder="40.00"
                className="h-11 rounded-input pl-8 pr-4 text-sm font-medium"
                aria-invalid={Boolean(errors.price)}
                aria-describedby={errors.price ? 'service-price-error' : undefined}
                {...register('price')}
              />
            </div>
            {errors.price && (
              <p id="service-price-error" role="alert" className="text-xs font-medium text-danger">
                {errors.price.message}
              </p>
            )}
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <label htmlFor="service-duration" className="text-sm font-semibold text-primary">
              Duration
            </label>
            <Controller
              control={control}
              name="durationMinutes"
              render={({ field }) => (
                <Select
                  value={String(field.value)}
                  onValueChange={(val) => field.onChange(Number(val))}
                >
                  <SelectTrigger
                    id="service-duration"
                    aria-invalid={Boolean(errors.durationMinutes)}
                    aria-describedby={errors.durationMinutes ? 'service-duration-error' : undefined}
                    className="h-11 text-sm rounded-input px-4"
                  >
                    <SelectValue placeholder="Duration" />
                  </SelectTrigger>
                  <SelectContent>
                    {durationOptions.map((d) => (
                      <SelectItem key={d.value} value={String(d.value)}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.durationMinutes && (
              <p
                id="service-duration-error"
                role="alert"
                className="text-xs font-medium text-danger"
              >
                {errors.durationMinutes.message}
              </p>
            )}
          </div>
        </div>

        {/* Extra Buffer Time Controls */}
        <div className="pt-2 space-y-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={showExtraTime}
              aria-controls="service-extra-time-panel"
              onClick={onToggleExtraTime}
              className="rounded-btn text-xs font-semibold px-3.5 h-9 gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showExtraTime ? 'Hide extra time' : 'Add extra time'}</span>
            </Button>
          </div>

          <div
            id="service-extra-time-panel"
            hidden={!showExtraTime}
            className="grid grid-cols-1 sm:grid-cols-2 gap-5 rounded-card border border-border bg-surface-faded p-5 animate-step-enter"
          >
            <div className="space-y-2">
              <label htmlFor="prep-mins" className="text-sm font-semibold text-primary">
                Processing time before (prep minutes)
              </label>
              <Input
                id="prep-mins"
                type="number"
                min={0}
                max={120}
                placeholder="0"
                className="h-11 rounded-input text-sm bg-surface px-4"
                aria-invalid={Boolean(errors.bufferBeforeMinutes)}
                aria-describedby={errors.bufferBeforeMinutes ? 'prep-mins-error' : undefined}
                {...register('bufferBeforeMinutes', { setValueAs: parseBufferMinutes })}
              />
              {errors.bufferBeforeMinutes && (
                <p id="prep-mins-error" role="alert" className="text-xs font-medium text-danger">
                  {errors.bufferBeforeMinutes.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="clean-mins" className="text-sm font-semibold text-primary">
                Clean-up time after (buffer minutes)
              </label>
              <Input
                id="clean-mins"
                type="number"
                min={0}
                max={120}
                placeholder="0"
                className="h-11 rounded-input text-sm bg-surface px-4"
                aria-invalid={Boolean(errors.bufferAfterMinutes)}
                aria-describedby={errors.bufferAfterMinutes ? 'clean-mins-error' : undefined}
                {...register('bufferAfterMinutes', { setValueAs: parseBufferMinutes })}
              />
              {errors.bufferAfterMinutes && (
                <p id="clean-mins-error" role="alert" className="text-xs font-medium text-danger">
                  {errors.bufferAfterMinutes.message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Calendar Badge Color Picker */}
        <ServiceColorPicker
          selectedColor={watchedColor}
          onSelectColor={(colorId) => setValue('color', colorId, { shouldDirty: true })}
          errorMessage={errors.color?.message}
        />
      </div>
    </div>
  );
}
