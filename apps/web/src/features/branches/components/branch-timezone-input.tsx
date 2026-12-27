import { Input } from '@salon/ui';
import { useId } from 'react';
import { IANA_TIMEZONE_GROUPS } from './branch-editor-schema';

const zones = IANA_TIMEZONE_GROUPS.flatMap((group) => group.zones);

export function BranchTimezoneInput({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  const list = useId();
  return (
    <>
      <Input
        id={id}
        list={list}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        placeholder="Search by city"
        autoComplete="off"
      />
      <datalist id={list}>
        {zones.map(({ value: zone, label }) => (
          <option key={zone} value={zone} label={label} />
        ))}
      </datalist>
    </>
  );
}
