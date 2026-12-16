'use client';

import { Avatar, Badge, Button, Card } from '@salon/ui';
import { ChevronLeft, ChevronRight, Mail, Phone } from 'lucide-react';
import type { Customer } from '../types';

interface CustomerTableProps {
  customers: Customer[];
  isLoading: boolean;
  onSelectCustomer: (customer: Customer) => void;
}

export function CustomerTable({ customers, isLoading, onSelectCustomer }: CustomerTableProps) {
  if (isLoading) {
    return (
      <Card className="overflow-hidden p-0 border-border">
        <div className="divide-y divide-gray-100">
          {[...Array(5)].map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton loading
            <div key={i} className="flex items-center justify-between p-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gray-100" />
                <div className="space-y-1.5">
                  <div className="h-4 w-32 rounded-sm bg-gray-100" />
                  <div className="h-3 w-20 rounded-sm bg-gray-100" />
                </div>
              </div>
              <div className="hidden sm:block h-3 w-36 rounded-sm bg-gray-100" />
              <div className="h-6 w-16 rounded-pill bg-gray-100" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden p-0 border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-100 bg-surface-faded/60 text-gray-500">
                <th className="py-3 px-4 font-semibold">Client</th>
                <th className="py-3 px-4 font-semibold hidden md:table-cell">Contact</th>
                <th className="py-3 px-4 font-semibold hidden lg:table-cell">Gender</th>
                <th className="py-3 px-4 font-semibold hidden sm:table-cell">Joined</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {customers.map((customer) => {
                const fullName = `${customer.firstName} ${customer.lastName || ''}`.trim();
                const initials = `${customer.firstName[0] || ''}${customer.lastName ? customer.lastName[0] : ''}`;

                return (
                  <tr
                    key={customer.id}
                    onClick={() => onSelectCustomer(customer)}
                    className="group hover:bg-surface-faded/80 active:bg-gray-100/70 cursor-pointer transition-[background-color] duration-150 ease-out select-none"
                  >
                    {/* Name & Avatar */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar initials={initials} size="sm" />
                        <div>
                          <p className="font-semibold text-primary group-hover:underline">
                            {fullName}
                          </p>
                          {customer.tags && customer.tags.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap mt-0.5">
                              {customer.tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag.id}
                                  className="text-2xs font-semibold px-1.5 py-0.5 rounded-pill bg-surface-faded border border-border text-muted-foreground leading-none"
                                >
                                  {tag.name}
                                </span>
                              ))}
                              {customer.tags.length > 2 && (
                                <span className="text-2xs text-muted-foreground font-medium">
                                  +{customer.tags.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                          <p className="text-2xs text-muted-foreground md:hidden truncate max-w-[150px] mt-0.5">
                            {customer.email || customer.phoneNumber || 'No contact'}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Contact Info */}
                    <td className="py-3 px-4 hidden md:table-cell text-gray-600">
                      <div className="space-y-0.5">
                        {customer.email && (
                          <span className="flex items-center gap-1.5 truncate max-w-[200px]">
                            <Mail className="h-3 w-3 text-gray-400 shrink-0" />
                            {customer.email}
                          </span>
                        )}
                        {customer.phoneNumber && (
                          <span className="flex items-center gap-1.5 text-gray-500">
                            <Phone className="h-3 w-3 text-gray-400 shrink-0" />
                            {customer.phoneNumber}
                          </span>
                        )}
                        {!customer.email && !customer.phoneNumber && (
                          <span className="text-gray-400">—</span>
                        )}
                      </div>
                    </td>

                    {/* Gender */}
                    <td className="py-3 px-4 hidden lg:table-cell text-gray-600 capitalize">
                      {customer.gender?.replace(/_/g, ' ') || '—'}
                    </td>

                    {/* Joined Date */}
                    <td className="py-3 px-4 hidden sm:table-cell text-gray-500">
                      {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          customer.status === 'active'
                            ? 'outline'
                            : customer.status === 'blocked'
                              ? 'danger'
                              : 'muted'
                        }
                      >
                        {customer.status}
                      </Badge>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCustomer(customer);
                        }}
                        className="text-xs text-primary group-hover:translate-x-0.5 transition-transform duration-150 ease-out cursor-pointer"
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
    </div>
  );
}

export function CustomerPagination({
  count,
  page,
  totalPages,
  total,
  onPageChange,
}: {
  count: number;
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (newPage: number) => void;
}) {
  return (
    <nav
      aria-label="Customer pages"
      className="flex items-center justify-between gap-2 px-2 text-xs text-muted-foreground"
    >
      <p>
        Showing <span className="font-semibold text-primary">{count}</span> of{' '}
        <span className="font-semibold text-primary">{total}</span> clients
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="h-10 w-10 md:h-8 md:w-8 p-0 rounded-btn interactive-press-icon"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">Previous page</span>
        </Button>
        <span className="px-2 font-medium text-primary">
          {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="h-10 w-10 md:h-8 md:w-8 p-0 rounded-btn interactive-press-icon"
        >
          <ChevronRight className="h-4 w-4" />
          <span className="sr-only">Next page</span>
        </Button>
      </div>
    </nav>
  );
}
