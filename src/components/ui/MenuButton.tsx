// A menu button (the hamburger, by default) that drops a list of choices down from where it sits - for a top bar's
// right side (TopNav rightActions) or anywhere else. Tapping a choice closes the menu and then runs it; tapping
// anywhere else just closes it. A choice can be red (danger), and divider draws a line above it to group them.
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useRef, useState } from 'react';
import { Modal, Pressable, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';

type IconName = keyof typeof Ionicons.glyphMap;

export type MenuItem = {
    label: string;
    icon?: IconName;
    onPress: () => void;
    danger?: boolean;
    divider?: boolean;
};

type Props = {
    items: MenuItem[];
    icon?: IconName;
    size?: number;
    color?: string;
    accessibilityLabel?: string;
    // How wide the dropped list is
    width?: number;
};

export function MenuButton({ items, icon = 'menu', size = 26, color, accessibilityLabel = 'Menu', width = 230 }: Props) {
    const theme = useTheme();
    const { color: colors } = theme;
    const button = useRef<View>(null);
    const window = useWindowDimensions();
    const [at, setAt] = useState<{ top: number; right: number } | null>(null);

    const open = () => {
        button.current?.measureInWindow((x, y, w, h) => {
            setAt({ top: y + h + 6, right: Math.max(8, window.width - (x + w)) });
        });
    };
    const close = () => setAt(null);
    const choose = (item: MenuItem) => {
        close();
        // Once the menu has gone - a choice that opens a sheet would otherwise fight it
        setTimeout(item.onPress, 150);
    };

    return (
        <>
            <View ref={button} collapsable={false}>
                <TouchableOpacity onPress={open} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={8} style={{ paddingHorizontal: 4 }}>
                    <Ionicons name={icon} size={size} color={color ?? colors.primary} />
                </TouchableOpacity>
            </View>
            <Modal visible={!!at} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
                <Pressable style={{ flex: 1 }} onPress={close}>
                    {!!at && (
                        <View
                            style={{
                                position: 'absolute',
                                top: at.top,
                                right: at.right,
                                width,
                                backgroundColor: colors.surface,
                                borderRadius: theme.radius.lg,
                                borderWidth: 1,
                                borderColor: colors.border,
                                overflow: 'hidden',
                                elevation: 8,
                                shadowColor: '#000',
                                shadowOpacity: 0.18,
                                shadowRadius: 12,
                                shadowOffset: { width: 0, height: 4 },
                            }}>
                            {items.map((item, index) => (
                                <TouchableOpacity
                                    key={`${item.label}-${index}`}
                                    onPress={() => choose(item)}
                                    accessibilityRole="menuitem"
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: theme.spacing.sm,
                                        paddingHorizontal: theme.spacing.md,
                                        paddingVertical: 12,
                                        borderTopWidth: index > 0 && item.divider ? 1 : 0,
                                        borderTopColor: colors.border,
                                    }}>
                                    {!!item.icon && <Ionicons name={item.icon} size={20} color={item.danger ? colors.danger : colors.primary} />}
                                    <Text style={[theme.typography.variants.body, { flex: 1 }, item.danger ? { color: colors.danger } : null]}>{item.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </Pressable>
            </Modal>
        </>
    );
}
