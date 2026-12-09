import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { cn } from '@/utils/cn';

interface LoadingIndicatorProps {
  label?: string;
  size?: 'small' | 'large';
  fullScreen?: boolean;
}

export function LoadingIndicator({
  label,
  size = 'large',
  fullScreen = false,
}: LoadingIndicatorProps) {
  const { colors } = useTheme();

  return (
    <View
      className={cn(
        'items-center justify-center gap-3',
        fullScreen ? 'flex-1' : 'py-8'
      )}
    >
      <ActivityIndicator size={size} color={colors.primary} />
      {label ? (
        <Text style={{ color: colors.textSecondary }} className="text-sm">
          {label}
        </Text>
      ) : null}
    </View>
  );
}

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  className?: string;
}

export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius = 8,
  className,
}: SkeletonProps) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.9, { duration: 850 }), -1, true);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.mutedBg,
        },
      ]}
      className={className}
    />
  );
}
