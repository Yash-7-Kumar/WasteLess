import { useState } from "react";
import { Controller } from "react-hook-form";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { dateToDmy, isoToDate, maskDmy, parseDmy } from "@/lib/utils";

// Date input that always reads and shows dd/mm/yy. The form value is that
// display string; convert it with parseDmy() before sending it anywhere.
// Dates can be typed or picked from the calendar popover.
export default function DateField({ control, label, name = "date" }) {
  const [open, setOpen] = useState(false);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const iso = parseDmy(field.value);
        const selected = iso ? isoToDate(iso) : undefined;

        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel
              htmlFor={name}
              className="flex items-center gap-2 text-base font-medium"
            >
              <CalendarDays className="h-4 w-4 text-emerald-600" />
              {label}
            </FieldLabel>
            <div className="relative">
              <Input
                {...field}
                id={name}
                inputMode="numeric"
                autoComplete="off"
                placeholder="dd/mm/yy"
                maxLength={10}
                className="h-12 pr-12 text-base"
                aria-invalid={fieldState.invalid}
                onChange={(e) => field.onChange(maskDmy(e.target.value))}
              />
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                  aria-label="Pick a date from the calendar"
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-gray-400 transition hover:text-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <CalendarDays className="h-5 w-5" />
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={8}
                  className="w-auto p-2"
                >
                  <Calendar
                    mode="single"
                    required
                    weekStartsOn={1}
                    selected={selected}
                    defaultMonth={selected}
                    onSelect={(day) => {
                      field.onChange(dateToDmy(day));
                      field.onBlur();
                      setOpen(false);
                    }}
                    className="[--cell-size:--spacing(10)] [--primary:var(--color-emerald-600)] [--primary-foreground:white]"
                  />
                </PopoverContent>
              </Popover>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        );
      }}
    />
  );
}
