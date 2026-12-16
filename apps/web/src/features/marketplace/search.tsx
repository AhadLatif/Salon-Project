import { Button, Input, ResponsiveSurface } from '@salon/ui';
import { MapPin, Scissors, Search, Wallet } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { emptyFilters, type Filters, previewStudios } from './catalogue';
import { formatPkr } from './marketplace-locale';
import { budgetPresets, discoveryTreatments, supportedMarket } from './marketplace-settings';
import s from './search.module.css';

const fields = [
  {
    key: 'service',
    label: 'Treatment',
    hint: 'All services',
    icon: Scissors,
    options: discoveryTreatments,
  },
  {
    key: 'area',
    label: 'Location',
    hint: `${supportedMarket.city}, ${supportedMarket.country}`,
    icon: MapPin,
    options: [...new Set(previewStudios.map((studio) => studio.area))].sort(),
  },
  {
    key: 'budget',
    label: 'Budget',
    hint: 'Any price',
    icon: Wallet,
    options: budgetPresets,
  },
] as const;
type Field = keyof Filters;
type Props = { value: Filters; onApply: (filters: Filters) => void };
function format(key: Field, value: string) {
  return key === 'budget' && value ? `Up to ${formatPkr(Number(value))}` : value;
}

function SearchForm({ value, onApply, mobile = false }: Props & { mobile?: boolean }) {
  const [draft, setDraft] = useState(value);
  const [active, setActive] = useState<Field | null>(mobile ? 'service' : null);
  const fieldButtons = useRef<Partial<Record<Field, HTMLButtonElement>>>({});
  function submit(event: FormEvent) {
    event.preventDefault();
    setActive(null);
    onApply(draft);
  }
  function select(key: Field, option: string) {
    setDraft({ ...draft, [key]: option });
    setActive(key === 'service' ? 'area' : key === 'area' ? 'budget' : null);
  }
  return (
    <form
      className={s.form}
      onSubmit={submit}
      onBlur={(event) => {
        if (!mobile && !event.currentTarget.contains(event.relatedTarget)) setActive(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !mobile && active) {
          event.preventDefault();
          fieldButtons.current[active]?.focus();
          setActive(null);
        }
      }}
    >
      {fields.map(({ key, label, hint, icon: Icon, options }) => (
        <div className={s.segment} key={key} data-open={active === key}>
          <button
            ref={(node) => {
              if (node) fieldButtons.current[key] = node;
              else delete fieldButtons.current[key];
            }}
            className={s.field}
            type="button"
            aria-expanded={active === key}
            onClick={() => setActive(active === key ? null : key)}
          >
            <Icon size={20} />
            <strong>{label}</strong>
            <span>{format(key, draft[key]) || hint}</span>
          </button>
          {active === key && (
            <div className={s.options}>
              {key === 'service' && (
                <Input
                  aria-label="Studio or treatment"
                  type="search"
                  placeholder="Studio or treatment"
                  value={draft.service}
                  onChange={(e) => setDraft({ ...draft, service: e.target.value })}
                />
              )}
              {['', ...options].map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={draft[key] === option}
                  onClick={() => select(key, option)}
                >
                  <Icon size={20} />
                  {format(key, option) ||
                    (key === 'area'
                      ? `All ${supportedMarket.city} areas`
                      : key === 'budget'
                        ? 'Any price'
                        : 'All services')}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className={s.actions}>
        {mobile && (
          <button type="button" className={s.clear} onClick={() => setDraft(emptyFilters)}>
            Clear all
          </button>
        )}
        <Button type="submit" className={s.submit} aria-label="Search">
          <Search size={19} strokeWidth={2.6} />
          <span>Search</span>
        </Button>
      </div>
    </form>
  );
}

export function DiscoverySearch({ value, onApply }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <search>
      <div className={s.desktop}>
        <SearchForm key={JSON.stringify(value)} value={value} onApply={onApply} />
      </div>
      <ResponsiveSurface
        title="Search studios"
        open={open}
        onOpenChange={setOpen}
        trigger={
          <button type="button" className={s.launch}>
            <Search size={18} />
            <span>
              {value.service ||
                value.area ||
                format('budget', value.budget) ||
                'Find a salon or treatment'}
            </span>
          </button>
        }
      >
        <div className={s.mobile}>
          <h2>Find a studio</h2>
          <SearchForm
            mobile
            value={value}
            onApply={(filters) => {
              setOpen(false);
              onApply(filters);
            }}
          />
        </div>
      </ResponsiveSurface>
    </search>
  );
}
