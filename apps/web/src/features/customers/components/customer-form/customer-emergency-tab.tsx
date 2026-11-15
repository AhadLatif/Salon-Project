'use client';

import { Input } from '@salon/ui';
import type { UseFormRegister } from 'react-hook-form';
import type { ClientFormValues } from '../../schema';

interface CustomerEmergencyTabProps {
  register: UseFormRegister<ClientFormValues>;
}

export function CustomerEmergencyTab({ register }: CustomerEmergencyTabProps) {
  return (
    <div className="space-y-8 animate-step-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
          Emergency contacts
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
          Emergency contact records. Fields below are disabled until backend storage is enabled.
        </p>
      </div>

      <fieldset disabled className="space-y-6 border-0 p-0 m-0 min-w-0 opacity-60">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-emer-name" className="text-sm font-semibold text-primary">
              Contact name
            </label>
            <Input
              id="client-emer-name"
              placeholder="e.g. Michael Stevens"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('emergencyName')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="client-emer-rel" className="text-sm font-semibold text-primary">
              Relationship
            </label>
            <Input
              id="client-emer-rel"
              placeholder="e.g. Spouse, Partner, Parent"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('emergencyRelation')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-emer-phone" className="text-sm font-semibold text-primary">
              Phone number
            </label>
            <Input
              id="client-emer-phone"
              type="tel"
              placeholder="Emergency contact phone"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('emergencyPhone')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="client-emer-email" className="text-sm font-semibold text-primary">
              Email address
            </label>
            <Input
              id="client-emer-email"
              type="email"
              placeholder="emergency@example.com"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('emergencyEmail')}
            />
          </div>
        </div>
      </fieldset>
    </div>
  );
}
