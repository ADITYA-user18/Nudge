import React from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { cn } from '@/utils/cn';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
  className,
  onPress,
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
    <AnimatedPressable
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
      style={[
        animatedStyle,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: bg,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      className={cn('items-center justify-center', className)}
    >
      {icon}
    </AnimatedPressable>
  );
}
