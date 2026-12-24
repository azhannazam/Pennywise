"use client";

import * as React from "react";
import { Input } from "./input";

type NumberInputProps = Omit<React.ComponentProps<typeof Input>, "type" | "value" | "onChange"> & {
  value: number;
  onValueChange: (value: number) => void;
};

/**
 * A number box for react-hook-form fields. It starts empty instead of showing a 0
 * you have to delete, and keeps what you type as text, so "0.5" can be typed
 * key by key without the leading 0 disappearing. An empty box counts as 0.
 */
export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onValueChange, ...rest }, ref) => {
    const [text, setText] = React.useState(value ? String(value) : "");

    // When the form changes the value itself (e.g. reset after saving), show the new value.
    React.useEffect(() => {
      setText((prev) => (Number(prev || 0) === value ? prev : value ? String(value) : ""));
    }, [value]);

    return (
      <Input
        {...rest}
        ref={ref}
        type="number"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onValueChange(e.target.value === "" ? 0 : Number(e.target.value));
        }}
      />
    );
  }
);
NumberInput.displayName = "NumberInput";
