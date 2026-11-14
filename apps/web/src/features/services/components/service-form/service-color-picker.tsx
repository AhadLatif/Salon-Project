'use client';

import { PALETTE_COLORS } from '../../color-palette';

interface ServiceColorPickerProps {
  selectedColor: string;
  onSelectColor: (colorId: string) => void;
  errorMessage?: string;
}

export function ServiceColorPicker({
  selectedColor,
  onSelectColor,
  errorMessage,
}: ServiceColorPickerProps) {
  return (
    <div className="pt-4 border-t border-border space-y-3">
      <span className="block text-sm font-semibold text-primary">Calendar tag color</span>
      <div className="flex flex-wrap items-center gap-3">
        {PALETTE_COLORS.map((c) => {
          const isSelected = selectedColor === c.id;

          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectColor(c.id)}
              className={`h-8 w-8 rounded-full ${c.bgClass} transition-[box-shadow,transform] duration-150 ease-out cursor-pointer active:scale-95 ${
                isSelected
                  ? 'ring-2 ring-primary ring-offset-2'
                  : 'hover:ring-2 hover:ring-border hover:ring-offset-1'
              }`}
              title={c.label}
              aria-label={`Select ${c.label}`}
            />
          );
        })}
      </div>
      {errorMessage && (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMessage}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Used to identify appointments for this service on your calendar grid.
      </p>
    </div>
  );
}
