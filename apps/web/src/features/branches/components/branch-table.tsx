'use client';

import { Badge, Button, Card } from '@salon/ui';
import { ChevronRight, Clock, MapPin, Store } from 'lucide-react';
import type { Branch } from '../types';

interface BranchTableProps {
  branches: Branch[];
  isLoading: boolean;
  onSelect: (branch: Branch) => void;
}

export function BranchTable({ branches, isLoading, onSelect }: BranchTableProps) {
  // Determine today's backend day index: Mon=1 ... Sun=7
  const currentJsDay = new Date().getDay();
  const currentBackendDay = currentJsDay === 0 ? 7 : currentJsDay;

  return (
    <Card className="overflow-hidden p-0 border-border bg-surface shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-faded/60 text-muted-foreground">
              <th className="py-3 px-4 font-semibold">Location</th>
              <th className="py-3 px-4 font-semibold">Address</th>
              <th className="py-3 px-4 font-semibold">Contact</th>
              <th className="py-3 px-4 font-semibold">Today's Hours</th>
              <th className="py-3 px-4 font-semibold">Timezone / Currency</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading
              ? [...Array(3)].map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: skeleton loader
                  <tr key={i} className="animate-pulse">
                    <td colSpan={7} className="py-4 px-4">
                      <div className="h-6 bg-gray-100 rounded-sm" />
                    </td>
                  </tr>
                ))
              : branches.map((branch) => {
                  const todayHour = branch.openingHours?.find(
                    (h) => h.dayOfWeek === currentBackendDay,
                  );
                  let hoursText = 'Closed';
                  if (todayHour && !todayHour.isClosed && todayHour.opensAt && todayHour.closesAt) {
                    hoursText = `${todayHour.opensAt.slice(0, 5)} - ${todayHour.closesAt.slice(0, 5)}`;
                  }

                  const statusLabel =
                    branch.status === 'active'
                      ? 'Active'
                      : branch.status === 'inactive'
                        ? 'Inactive'
                        : 'Archived';

                  return (
                    <tr
                      key={branch.id}
                      onClick={() => onSelect(branch)}
                      className="group hover:bg-surface-faded/60 cursor-pointer transition-colors duration-150 select-none"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-xs shadow-sm">
                            <Store className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-bold text-primary group-hover:underline">
                              {branch.name}
                            </p>
                            <p className="text-2xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-2.5 w-2.5 shrink-0" />
                              <span>
                                {branch.city}, {branch.countryCode}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground max-w-xs truncate">
                        <span>{branch.addressLine1}</span>
                        {branch.postalCode && (
                          <span className="text-2xs text-muted-foreground block">
                            {branch.postalCode}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        {branch.phoneNumber ? (
                          <span className="block text-primary font-medium">
                            {branch.phoneNumber}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">No phone</span>
                        )}
                        {branch.email && (
                          <span className="text-2xs text-muted-foreground block truncate max-w-[140px]">
                            {branch.email}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            hoursText === 'Closed'
                              ? 'text-muted-foreground'
                              : 'text-primary font-medium'
                          }`}
                        >
                          <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span>{hoursText}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        <span className="block text-primary font-semibold">{branch.currency}</span>
                        <span className="text-2xs text-muted-foreground">{branch.timezone}</span>
                      </td>

                      <td className="py-3 px-4">
                        <Badge
                          variant={branch.status === 'active' ? 'outline' : 'secondary'}
                          className="text-2xs"
                        >
                          {statusLabel}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(branch);
                          }}
                          className="text-xs text-primary group-hover:translate-x-0.5 transition-transform"
                        >
                          <span>View</span>
                          <ChevronRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
