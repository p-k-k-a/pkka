import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { useTheme } from "@react-navigation/native";
import type { RefObject } from "react";
import PhoneInput from "react-native-phone-input";

type PhoneNumberInputProps = {
  phoneInputRef: RefObject<PhoneInput | null>;
  initialValue?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
};

export function PhoneNumberInput({
  phoneInputRef,
  initialValue,
  onChange,
  onBlur,
}: PhoneNumberInputProps) {
  const { colors } = useTheme();
  const theme = useThemeColors();
  const scheme = useAppColorScheme();
  return (
    <PhoneInput
      ref={phoneInputRef}
      initialValue={initialValue}
      initialCountry="pl"
      autoFormat
      onSelectCountry={() => onChange("")}
      onChangePhoneNumber={(value) => {
        const dialCode = phoneInputRef.current?.getCountryCode();
        onChange(value === `+${dialCode}` || value === "+" ? "" : value);
      }}
      textProps={{
        onBlur,
        placeholder: "000 000 000",
        keyboardType: "phone-pad",
        autoComplete: "tel",
      }}
      style={{
        height: 48,
        borderWidth: 1,
        borderColor: `${theme.mutedForeground}${scheme === "dark" ? "99" : "B3"}`,
        borderRadius: 5,
        backgroundColor: colors.background,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
      }}
      textStyle={{
        color: colors.text,
        fontSize: 16,
        flex: 1,
      }}
      flagStyle={{ width: 24, height: 16, borderWidth: 0 }}
      offset={8}
    />
  );
}
