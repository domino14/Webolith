import { NumberInput, Stack, Switch } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";

export interface FsrsFormValues {
  retentionPercent: number;
  enableShortTerm: boolean;
  maxIntervalDays: number;
}

export const validateRetentionPercent = (value: number): string | null => {
  if (value < 70 || value > 97) {
    return "Retention rate must be between 70% and 97%";
  }
  return null;
};

// word_db_server's default and limit.
export const DEFAULT_MAX_INTERVAL_DAYS = 5 * 365;
const MAX_MAX_INTERVAL_DAYS = 36500;

// The value is "" while the input is empty.
export const validateMaxIntervalDays = (
  value: number | string,
): string | null => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_MAX_INTERVAL_DAYS
  ) {
    return `Maximum interval must be between 1 and ${MAX_MAX_INTERVAL_DAYS} days`;
  }
  return null;
};

interface FsrsSettingsFieldsProps {
  values: FsrsFormValues;
  getInputProps: UseFormReturnType<FsrsFormValues>["getInputProps"];
  mt?: string;
}

export function FsrsSettingsFields({
  values,
  getInputProps,
  mt,
}: FsrsSettingsFieldsProps) {
  return (
    <Stack gap="md" mt={mt}>
      <NumberInput
        label="Desired retention rate"
        description="Target probability of recalling a word during review (70%–97%)"
        suffix="%"
        min={70}
        max={97}
        decimalScale={2}
        {...getInputProps("retentionPercent")}
      />
      <NumberInput
        label="Maximum interval"
        description="The longest a word can go before you see it again (365 days is a year). Cards already scheduled further out keep their due date until you next review them."
        suffix=" days"
        min={1}
        max={MAX_MAX_INTERVAL_DAYS}
        allowDecimal={false}
        {...getInputProps("maxIntervalDays")}
      />
      <Switch
        label="Use short-term scheduler"
        description="Prioritize rapid study of recently-missed words"
        checked={values.enableShortTerm}
        {...getInputProps("enableShortTerm")}
      />
    </Stack>
  );
}
