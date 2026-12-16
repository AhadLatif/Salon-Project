import { Button } from '@salon/ui';
import { X } from 'lucide-react';
import type { Filters } from './catalogue';
import s from './home.module.css';
import { formatPkr } from './marketplace-locale';

const fields = ['service', 'area', 'budget'] as const;

export function ActiveFilters({
  value,
  onRemove,
  onClear,
}: {
  value: Filters;
  onRemove: (field: keyof Filters) => void;
  onClear: () => void;
}) {
  return (
    <fieldset className={s.activeFilters}>
      <legend className="ahat-hidden">Active filters</legend>
      <ul>
        {fields.map((field) => {
          if (!value[field]) return null;
          const label = field === 'budget' ? `Up to ${formatPkr(Number(value[field]))}` : value[field];
          return (
            <li key={field}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRemove(field)}
                aria-label={`Remove ${label} filter`}
              >
                <span>{label}</span> <X size={14} aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>
      <Button type="button" variant="ghost" size="sm" onClick={onClear}>
        Clear all filters
      </Button>
    </fieldset>
  );
}
