import { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { APP_LANGUAGES, type AppLanguage, setAppLanguage, useText } from "@/lib/i18n";
import { colors, radius } from "@/lib/theme";
import { Sheet } from "./Sheet";
import { Icon, type IconName, Txt } from "./ui";

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SheetProps {
  title: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}

/** A list of choices that slides up from the bottom. */
function OptionSheet({ title, options, value, onChange, onClose }: SheetProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <FlatList
        data={options}
        keyExtractor={(option) => option.value}
        renderItem={({ item }) => {
          const selected = item.value === value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: item.disabled }}
              disabled={item.disabled}
              onPress={() => {
                onChange(item.value);
                onClose();
              }}
              android_ripple={{ color: "#80808030" }}
              style={[
                styles.option,
                selected && { backgroundColor: colors.primaryTint },
                item.disabled && { opacity: 0.45 },
              ]}
            >
              <Txt
                kind="label"
                color={selected ? colors.onPrimaryTint : colors.ink}
                style={{ flex: 1 }}
              >
                {item.label}
              </Txt>
              {selected && <Icon name="check" color={colors.onPrimaryTint} />}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

/** A labelled setting that opens its choices when pressed. */
export function Select({
  label,
  hint,
  icon,
  disabled = false,
  ...sheet
}: Omit<SheetProps, "title" | "onClose"> & {
  label: string;
  hint?: string;
  icon?: IconName;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = sheet.options.find(({ value }) => value === sheet.value)?.label ?? sheet.value;
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="small" color={colors.muted}>
        {label}
      </Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityHint={hint}
        disabled={disabled}
        onPress={() => setOpen(true)}
        android_ripple={{ color: "#80808030" }}
        style={[styles.field, disabled && { opacity: 0.5 }]}
      >
        {icon && <Icon name={icon} size={20} color={colors.primary} />}
        <Txt kind="label" numberOfLines={1} style={{ flex: 1 }}>
          {current}
        </Txt>
        <Icon name="expand-more" color={colors.muted} />
      </Pressable>
      {hint && (
        <Txt kind="small" color={colors.muted}>
          {hint}
        </Txt>
      )}
      {open && <OptionSheet {...sheet} title={label} onClose={() => setOpen(false)} />}
    </View>
  );
}

/** Chooses the language of the app itself. */
export function LanguageMenu() {
  const { t, language } = useText();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("common.siteLanguage")}: ${APP_LANGUAGES[language].name}`}
        onPress={() => setOpen(true)}
        hitSlop={4}
        style={styles.menu}
      >
        <Icon name="language" />
        <Txt kind="label">{APP_LANGUAGES[language].short}</Txt>
      </Pressable>
      {open && (
        <OptionSheet
          title={t("common.siteLanguage")}
          options={Object.entries(APP_LANGUAGES).map(([value, { name }]) => ({
            value,
            label: name,
          }))}
          value={language}
          onChange={(value) => setAppLanguage(value as AppLanguage)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.small,
    overflow: "hidden",
  },
  field: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.low,
    overflow: "hidden",
  },
  menu: { height: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8 },
});
