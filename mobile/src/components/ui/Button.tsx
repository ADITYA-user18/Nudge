import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { cn } from '@/utils/cn';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
}

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  className,
  fullWidth = false,
  onPress,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isDisabled = disabled || loading;

  const getBackgroundColor = (): string => {
    if (variant === 'primary') return colors.primary;
    if (variant === 'secondary') return colors.primarySoft;
    if (variant === 'danger') return colors.danger;
    return 'transparent';
  };

  const getTextColor = (): string => {
    if (variant === 'primary' || variant === 'danger') return '#FFFFFF';
    if (variant === 'secondary') return colors.primary;
    return colors.text;
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-9 px-3 rounded-lg',
    md: 'h-11 px-4 rounded-xl',
    lg: 'h-13 px-5 rounded-xl',
  };

  const textSizeClasses: Record<ButtonSize, string> = {
    sm: 'text-xs font-semibold',
    md: 'text-sm font-semibold',
    lg: 'text-base font-semibold',
  };

  return (
    <AnimatedPressable
      {...props}
      disabled={isDisabled}
      onPressIn={() => {
        if (!isDisabled) {
          scale.value = withSpring(0.97, { damping: 20, stiffness: 300 });
        }
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 20, stiffness: 300 });
      }}
      onPress={(e) => {
        if (isDisabled) return;
        void haptics.light();
        onPress?.(e);
      }}
      style={[
        animatedStyle,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: variant === 'outline' ? colors.border : 'transparent',
          borderWidth: variant === 'outline' ? 1 : 0,
          opacity: isDisabled ? 0.55 : 1,
        },
      ]}
      className={cn(
        'flex-row items-center justify-center gap-2',
        sizeClasses[size],
        fullWidth && 'w-full',
        className
      )}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <>
          {leftIcon ? <View>{leftIcon}</View> : null}
          <Text
            style={{ color: getTextColor() }}
            className={textSizeClasses[size]}
            numberOfLines={1}
          >
            {label}
          </Text>
          {rightIcon ? <View>{rightIcon}</View> : null}
        </>
      )}
    </AnimatedPressable>
  );
}
