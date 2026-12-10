import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';

interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  onConfirm?: () => void;
  loading?: boolean;
  children?: React.ReactNode;
}

export function Dialog({
  visible,
  onClose,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  onConfirm,
  loading = false,
  children,
}: DialogProps) {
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
        entering={FadeIn.duration(160)}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.5)',
          paddingHorizontal: 24,
        }}
      >
        <Pressable
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          onPress={onClose}
        />
        <Animated.View
          entering={ZoomIn.duration(180)}
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            width: '100%',
            maxWidth: 380,
            borderRadius: 16,
            padding: 20,
            gap: 12,
          }}
        >
          <Text style={{ color: colors.text }} className="text-lg font-bold">
            {title}
          </Text>
          {description ? (
            <Text style={{ color: colors.textSecondary }} className="text-sm leading-5">
              {description}
            </Text>
          ) : null}
          {children}
          <View className="mt-2 flex-row justify-end gap-2.5">
            <Button label={cancelLabel} variant="ghost" onPress={onClose} />
            {onConfirm ? (
              <Button
                label={confirmLabel}
                variant={confirmVariant}
                onPress={onConfirm}
                loading={loading}
              />
            ) : null}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
