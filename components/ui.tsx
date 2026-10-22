import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, palette } from '@/constants/theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export const Title = ({ children }: { children: ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Body = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <Text style={[s.body, muted && { color: palette.textSecondary }]}>{children}</Text>
);
export const ErrorText = ({ children }: { children: ReactNode }) =>
  children ? <Text style={[s.body, { color: palette.error }]}>{children}</Text> : null;

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        primary ? s.primary : s.secondary,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      <Text style={[s.buttonText, { color: primary ? '#fff' : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export const Input = (props: TextInputProps) => (
  <TextInput placeholderTextColor={palette.textMuted} style={s.input} {...props} />
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  content: { padding: 24, gap: 16, flexGrow: 1 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 38, color: palette.text },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: palette.text },
  button: { borderRadius: 14, paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center' },
  primary: { backgroundColor: palette.honey },
  secondary: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder },
  buttonText: { fontFamily: fonts.sansBold, fontSize: 16 },
  input: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: palette.text,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.cardBorder,
    borderRadius: 12,
    padding: 14,
  },
});
