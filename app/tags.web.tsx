import { EmptyState, Header, Screen } from '@/components/ui';

// Web has no NFC: react-native-nfc-manager throws on import there and took the whole app down.
export default function Tags() {
  return (
    <Screen header={<Header title="NFC tags" />}>
      <EmptyState icon="radio-outline" title="Tags are written on the phone" detail="Open Nikao on your phone to write or lock an NFC tag." />
    </Screen>
  );
}
