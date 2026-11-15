'use client';

import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import type { Branch } from '../types';

interface BranchDetailOverviewProps {
  branch: Branch;
}

export function BranchDetailOverview({ branch }: BranchDetailOverviewProps) {
  return (
    <div className="space-y-6">
      {/* Address Section */}
      <div className="rounded-card border border-border p-4 bg-surface space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          <span>Address Details</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-2xs text-muted-foreground">Street address</p>
            <p className="font-semibold text-primary">{branch.addressLine1}</p>
            {branch.addressLine2 && <p className="text-muted-foreground">{branch.addressLine2}</p>}
          </div>
          <div>
            <p className="text-2xs text-muted-foreground">City & State</p>
            <p className="font-semibold text-primary">
              {branch.city}
              {branch.state ? `, ${branch.state}` : ''}
            </p>
          </div>
          <div>
            <p className="text-2xs text-muted-foreground">Postal Code</p>
            <p className="font-semibold text-primary">{branch.postalCode || 'Not provided'}</p>
          </div>
          <div>
            <p className="text-2xs text-muted-foreground">Country</p>
            <p className="font-semibold text-primary">{branch.countryCode}</p>
          </div>
        </div>
      </div>

      {/* Contact & Regional Settings */}
      <div className="rounded-card border border-border p-4 bg-surface space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 text-primary" />
          <span>Contact & Localization</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-2xs text-muted-foreground flex items-center gap-1">
              <Phone className="h-3 w-3" />
              <span>Phone Number</span>
            </p>
            <p className="font-semibold text-primary">{branch.phoneNumber || 'Not provided'}</p>
          </div>
          <div>
            <p className="text-2xs text-muted-foreground flex items-center gap-1">
              <Mail className="h-3 w-3" />
              <span>Email</span>
            </p>
            <p className="font-semibold text-primary">{branch.email || 'Not provided'}</p>
          </div>
          <div>
            <p className="text-2xs text-muted-foreground">Timezone</p>
            <p className="font-semibold text-primary">{branch.timezone}</p>
          </div>
          <div>
            <p className="text-2xs text-muted-foreground">Currency</p>
            <p className="font-semibold text-primary">{branch.currency}</p>
          </div>
        </div>
      </div>

      {/* Coordinates if present */}
      {(branch.latitude || branch.longitude) && (
        <div className="rounded-card border border-border p-4 bg-surface space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Geographic Coordinates
          </h4>
          <div className="flex gap-6 text-xs">
            <div>
              <span className="text-2xs text-muted-foreground">Latitude: </span>
              <span className="font-semibold text-primary">{branch.latitude}</span>
            </div>
            <div>
              <span className="text-2xs text-muted-foreground">Longitude: </span>
              <span className="font-semibold text-primary">{branch.longitude}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
