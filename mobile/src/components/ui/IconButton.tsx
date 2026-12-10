import React from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';

interface IconButtonProps extends Omit<PressableProps, 'children'> {
  icon: React.ReactNode;
  variant?: 'default' | 'subtle' | 'primary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  accessibilityLabel: string;
  className?: string;
}

export function IconButton({
  icon,
  variant = 'subtle',
  size = 'md',
  disabled = false,
  onPress,
  style,
  ...props
}: IconButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
      ? colors.dangerSoft
      : variant === 'subtle'
      ? colors.mutedBg
      : 'transparent';

  const dim = size === 'sm' ? 32 : size === 'lg' ? 46 : 38;

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        {...props}
        disabled={disabled}
        onPressIn={() => {
          if (!disabled) scale.value = withSpring(0.92, { damping: 20, stiffness: 300 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 20, stiffness: 300 });
        }}
        onPress={(e) => {
          if (disabled) return;
          void haptics.light();
          onPress?.(e);
        }}
        style={(state) => [
          {
            width: dim,
            height: dim,
            borderRadius: dim / 2,
            backgroundColor: bg,
            opacity: disabled ? 0.5 : 1,
            alignItems: 'center',
            justifyContent: 'center',
          },
          typeof style === 'function' ? style(state) : style,
        ]}
      >
        {icon}
      </Pressable>
    </Animated.View>
  );
}
