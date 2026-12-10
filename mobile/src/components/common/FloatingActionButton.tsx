import React from 'react';
import { Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';

interface FloatingActionButtonProps {
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
}

export function FloatingActionButton({
  onPress,
  onLongPress,
  accessibilityLabel = 'Create reminder',
}: FloatingActionButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          position: 'absolute',
          bottom: 20,
          right: 20,
          zIndex: 40,
        },
      ]}
    >
      <Pressable
        accessibilityLabel={accessibilityLabel}
        onPressIn={() => {
          scale.value = withSpring(0.9, { damping: 16, stiffness: 280 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 16, stiffness: 280 });
        }}
        onPress={() => {
          void haptics.medium();
          onPress();
        }}
        onLongPress={() => {
          if (onLongPress) {
            void haptics.medium();
            onLongPress();
          }
        }}
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 10,
          elevation: 6,
        }}
      >
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}
