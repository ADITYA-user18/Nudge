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
  fullWidth = false,
  onPress,
  style,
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

  const sizeStyles: Record<ButtonSize, { height: number; paddingHorizontal: number; borderRadius: number; fontSize: number }> = {
    sm: { height: 36, paddingHorizontal: 12, borderRadius: 10, fontSize: 12 },
    md: { height: 44, paddingHorizontal: 16, borderRadius: 12, fontSize: 14 },
    lg: { height: 50, paddingHorizontal: 20, borderRadius: 14, fontSize: 16 },
  };

  const metrics = sizeStyles[size];

  return (
    <Animated.View
      style={[
        animatedStyle,
        fullWidth ? { width: '100%' } : { alignSelf: 'center' },
      ]}
    >
      <Pressable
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
        style={(state) => [
          {
            height: metrics.height,
            paddingHorizontal: metrics.paddingHorizontal,
            borderRadius: metrics.borderRadius,
            backgroundColor: getBackgroundColor(),
            borderColor: variant === 'outline' ? colors.border : 'transparent',
            borderWidth: variant === 'outline' ? 1 : 0,
            opacity: isDisabled ? 0.55 : 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            width: fullWidth ? '100%' : undefined,
          },
          typeof style === 'function' ? style(state) : style,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={getTextColor()} />
        ) : (
          <>
            {leftIcon ? <View>{leftIcon}</View> : null}
            <Text
              style={{
                color: getTextColor(),
                fontSize: metrics.fontSize,
                fontWeight: '600',
              }}
              numberOfLines={1}
            >
              {label}
            </Text>
            {rightIcon ? <View>{rightIcon}</View> : null}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
