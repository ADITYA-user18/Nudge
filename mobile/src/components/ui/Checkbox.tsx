import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { cn } from '@/utils/cn';

interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  size?: number;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  disabled = false,
  size = 24,
  className,
}: CheckboxProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(checked ? 1 : 0);
  const boxScale = useSharedValue(1);

  useEffect(() => {
    scale.value = withSpring(checked ? 1 : 0, { damping: 14, stiffness: 260 });
  }, [checked, scale]);

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: withTiming(checked ? 1 : 0, { duration: 120 }),
  }));

  const boxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: boxScale.value }],
  }));

  const handlePress = () => {
    if (disabled) return;
    boxScale.value = withSpring(0.88, { damping: 15, stiffness: 300 }, () => {
      boxScale.value = withSpring(1, { damping: 15, stiffness: 300 });
    });
    if (!checked) {
      void haptics.success();
    } else {
      void haptics.light();
    }
    onCheckedChange(!checked);
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      hitSlop={8}
      className={cn(
        'flex-row items-center gap-2.5',
        disabled && 'opacity-50',
        className
      )}
    >
      <Animated.View
        style={[
          boxStyle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: checked ? colors.success : colors.border,
            backgroundColor: checked ? colors.success : 'transparent',
          },
        ]}
        className="items-center justify-center"
      >
        <Animated.View style={checkStyle}>
          <MaterialIcons name="check" size={size * 0.65} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>
      {label ? (
        <Text style={{ color: colors.text }} className="text-sm font-medium">
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}
