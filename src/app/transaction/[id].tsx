import { View } from 'react-native';
import { Text } from '../../design/ui';
import { colors } from '../../design/tokens';

export default function Screen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <Text variant="title3">transaction/[id]</Text>
    </View>
  );
}
