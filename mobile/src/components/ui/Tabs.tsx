import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { haptics } from '@/utils/haptics';
import { cn } from '@/utils/cn';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  className?: string;
}

export function Tabs<T extends string = string>({
  tabs,
  value,
  onChange,
  scrollable = false,
  className,
}: TabsProps<T>) {
  const { colors } = useTheme();

  const content = (
    <View
      style={{ backgroundColor: colors.mutedBg }}
      className={cn('flex-row rounded-xl p-1 gap-1', className)}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            onPress={() => {
              void haptics.selection();
              onChange(tab.value);
            }}
            style={{
              backgroundColor: active ? colors.surface : 'transparent',
            }}
            className={cn(
              'flex-row items-center justify-center gap-1.5 rounded-lg px-3 py-2',
              !scrollable && 'flex-1'
            )}
          >
            <Text
              style={{
                color: active ? colors.text : colors.textSecondary,
              }}
              className="text-xs font-semibold"
              numberOfLines={1}
            >
              {tab.label}
            </Text>
            {typeof tab.count === 'number' ? (
              <View
                style={{
                  backgroundColor: active ? colors.primarySoft : colors.border,
                }}
                className="rounded-full px-1.5 py-0.5"
              >
                <Text
                  style={{
                    color: active ? colors.primary : colors.textSecondary,
                  }}
                  className="text-[10px] font-bold"
                >
                  {tab.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {content}
      </ScrollView>
    );
  }

  return content;
}
