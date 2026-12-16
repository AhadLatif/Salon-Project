// @salon/ui — shared product UI primitives.
// Import from here; do not import directly from feature folders.
export { Avatar, type AvatarProps } from './components/avatar';
export { Badge, type BadgeProps, badgeVariants } from './components/badge';
export { Button, type ButtonProps } from './components/button';
export { Card, type CardProps } from './components/card';
export { Checkbox, type CheckboxProps } from './components/checkbox';
export { DatePicker, type DatePickerProps } from './components/date-picker';
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from './components/dialog';
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './components/dropdown-menu';
export { Input, type InputProps } from './components/input';
export { ResponsiveSurface, type ResponsiveSurfaceProps } from './components/responsive-surface';
export {
  SegmentedControl,
  type SegmentedControlOption,
  type SegmentedControlProps,
} from './components/segmented-control';
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './components/select';
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
} from './components/sheet';
export { Switch, type SwitchProps } from './components/switch';
export { Textarea, type TextareaProps } from './components/textarea';
export {
  format24hToDisplay,
  parseTimeTo24h,
  TimePicker,
  type TimePickerProps,
} from './components/time-picker';
export { cn } from './lib/utils';
