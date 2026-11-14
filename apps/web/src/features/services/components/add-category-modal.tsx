'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@salon/ui';
import { AlertCircle, FolderPlus, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ServiceApiError } from '../api';
import { ColorDot, getServicePalette, PALETTE_COLORS } from '../color-palette';
import { useCreateCategory } from '../hooks';

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(100, 'Name cannot exceed 100 characters'),
  color: z.string().optional(),
  description: z.string().trim().max(255, 'Description cannot exceed 255 characters').optional(),
});

type FormValues = z.infer<typeof categorySchema>;

interface AddCategoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (categoryId: string) => void;
}

export function AddCategoryModal({ open, onOpenChange, onCreated }: AddCategoryModalProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const createCategoryMutation = useCreateCategory();

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      color: 'service-6', // Royal Blue default
      description: '',
    },
  });

  const watchedDescription = watch('description') || '';

  const onSubmit = async (values: FormValues) => {
    setFormError(null);
    try {
      const created = await createCategoryMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description?.trim() || null,
      });

      toast.success(`Category "${created.name}" created`);
      reset();
      onOpenChange(false);
      onCreated?.(created.id);
    } catch (err) {
      if (err instanceof ServiceApiError) {
        setFormError(err.message);
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Failed to create category. Please check details.');
      }
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      reset();
      setFormError(null);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md gap-6 p-6 sm:p-7">
        <DialogHeader>
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-surface-faded border border-border text-primary shadow-sm">
              <FolderPlus className="h-5 w-5 text-primary" strokeWidth={1.75} />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight text-primary">
                Add menu category
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground font-normal leading-relaxed mt-1">
                Group your services into clear sections for easier online booking.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-input border border-danger/40 bg-danger-subtle p-3 text-xs font-medium text-danger animate-fade-in"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Row 1: Category Name + Appointment Color (matching Image 1 & 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cat-name" className="text-xs font-semibold text-primary">
                Category name <span className="text-danger">*</span>
              </label>
              <Input
                id="cat-name"
                placeholder="e.g. Hair Services"
                aria-invalid={Boolean(errors.name)}
                className="h-10 text-xs rounded-input"
                {...register('name')}
              />
              {errors.name && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-primary">Appointment color</span>
              <Controller
                control={control}
                name="color"
                render={({ field }) => {
                  const palette = getServicePalette(field.value);

                  return (
                    <Select value={field.value || palette.id} onValueChange={field.onChange}>
                      <SelectTrigger className="h-10 text-xs px-3">
                        <div className="flex items-center gap-2">
                          <ColorDot color={field.value || palette.id} className="h-2.5 w-2.5" />
                          <SelectValue placeholder="Select color">{palette.label}</SelectValue>
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        {PALETTE_COLORS.map((color) => (
                          <SelectItem key={color.id} value={color.id}>
                            <div className="flex items-center gap-2">
                              <ColorDot color={color.id} className="h-2.5 w-2.5" />
                              <span>{color.label}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
            </div>
          </div>

          {/* Row 2: Description with counter (matching Image 1 & 2) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="cat-desc" className="text-xs font-semibold text-primary">
                Description{' '}
                <span className="text-muted-foreground font-normal text-3xs">(Optional)</span>
              </label>
              <span className="text-3xs text-muted-foreground font-mono">
                {watchedDescription.length}/255
              </span>
            </div>
            <textarea
              id="cat-desc"
              rows={3}
              placeholder="Brief summary of treatments in this category..."
              className="w-full rounded-input border border-border bg-surface p-3 text-xs font-medium text-primary placeholder:text-muted-foreground focus:outline-none resize-none leading-relaxed"
              {...register('description')}
            />
            {errors.description && (
              <p role="alert" className="text-xs font-medium text-danger">
                {errors.description.message}
              </p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              disabled={isSubmitting}
              className="rounded-btn h-10 px-6 text-xs font-semibold hover:bg-surface-faded cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-btn h-10 px-6 text-xs font-semibold bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out cursor-pointer gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary-foreground" />
                  <span>Saving...</span>
                </>
              ) : (
                'Save category'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
