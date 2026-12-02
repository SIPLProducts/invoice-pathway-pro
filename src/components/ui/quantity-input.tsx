import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { isQuantityDraft } from "@/lib/quantity";

type Props = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange"> & {
  value: string | number;
  onValueChange: (value: string) => void;
};

/** Text-based decimal entry has no steppers or wheel/arrow increment behavior. */
export function QuantityInput({ value, onValueChange, ...props }: Props) {
  return <Input {...props} type="text" inputMode="decimal" value={value}
    onChange={(event) => {
      const next = event.currentTarget.value;
      if (isQuantityDraft(next)) onValueChange(next);
    }} />;
}