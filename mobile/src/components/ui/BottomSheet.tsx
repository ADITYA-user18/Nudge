import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './IconButton';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxHeightPercent?: number;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  maxHeightPercent = 75,
}: BottomSheetProps) {
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Animated.View
        entering={FadeIn.duration(180)}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(0,0,0,0.5)',
        }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(220).damping(22)}
          style={{
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            maxHeight: `${maxHeightPercent}%`,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingBottom: 24,
            paddingTop: 12,
            width: '100%',
            maxWidth: 480,
            alignSelf: 'center',
          }}
        >
          <View className="items-center pb-2">
            <View
              style={{ backgroundColor: colors.border }}
              className="h-1 w-10 rounded-full"
            />
          </View>
          {title ? (
            <View
              style={{ borderBottomColor: colors.border }}
              className="flex-row items-center justify-between border-b px-5 pb-3"
            >
              <Text style={{ color: colors.text }} className="text-base font-bold">
                {title}
              </Text>
              <IconButton
                accessibilityLabel="Close sheet"
                size="sm"
                onPress={onClose}
                icon={
                  <MaterialIcons name="close" size={18} color={colors.textSecondary} />
                }
              />
            </View>
          ) : null}
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
