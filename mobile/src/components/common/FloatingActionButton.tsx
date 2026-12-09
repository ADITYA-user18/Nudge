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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
    <AnimatedPressable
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
      style={[
        animatedStyle,
        {
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.35,
          shadowRadius: 10,
          elevation: 6,
        },
      ]}
      className="absolute bottom-5 right-5 h-14 w-14 items-center justify-center rounded-full"
    >
      <MaterialIcons name="add" size={28} color="#FFFFFF" />
    </AnimatedPressable>
  );
}
