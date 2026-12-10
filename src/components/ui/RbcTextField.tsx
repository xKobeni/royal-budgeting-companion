import {
  Description,
  FieldError,
  Input,
  InputGroup,
  Label,
  TextField,
} from "heroui-native";
import type { JSX } from "react";
import { Text } from "react-native";
import type { KeyboardTypeOptions, TextInputProps } from "react-native";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";

export interface RbcTextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  description?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  keyboardType?: KeyboardTypeOptions;
  inputMode?: TextInputProps["inputMode"];
  maxLength?: number;
  accessibilityLabel?: string;
  prefix?: string;
  className?: string;
}

export function RbcTextField({
  label,
  value,
  onChangeText,
  placeholder,
  description,
  error,
  isRequired = false,
  isDisabled = false,
  keyboardType,
  inputMode,
  maxLength,
  accessibilityLabel,
  prefix,
  className,
}: RbcTextFieldProps): JSX.Element {
  const { effectiveReducedMotion } = useMotionPreference();
  const isInvalid = Boolean(error && error.trim().length > 0);

  return (
    <TextField
      isInvalid={isInvalid}
      isDisabled={isDisabled}
      isRequired={isRequired}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
      className={className}
    >
      <Label>{label}</Label>
      {prefix ? (
        <InputGroup className="relative w-full">
          <InputGroup.Prefix isDecorative>
            <Text className="text-foreground">{prefix}</Text>
          </InputGroup.Prefix>
          <InputGroup.Input
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            keyboardType={keyboardType}
            inputMode={inputMode}
            maxLength={maxLength}
            accessibilityLabel={accessibilityLabel ?? label}
            className="min-h-[48px] rounded-2xl border border-border px-3.5"
          />
        </InputGroup>
      ) : (
        <Input
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={keyboardType}
          inputMode={inputMode}
          maxLength={maxLength}
          accessibilityLabel={accessibilityLabel ?? label}
          className="min-h-[48px] rounded-2xl border border-border px-3.5"
        />
      )}
      {description ? <Description hideOnInvalid>{description}</Description> : null}
      <FieldError>{error}</FieldError>
    </TextField>
  );
}
