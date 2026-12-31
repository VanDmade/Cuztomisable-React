// The ? beside a field's label - tapping it opens what the field means (help), titled with the label. Used by the
// package's fields that take `help` (Stepper, Dropdown, Slider), and by an app's own fields so they match.
import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
import { alertDialog } from '../ui/confirmDialog';

export function HelpButton({ title, help, size = 20 }: { title?: string; help: string; size?: number }) {
    const theme = useTheme();
    return (
        <Pressable
            onPress={() => alertDialog({ title, message: help, buttonText: 'Got It' })}
            accessibilityRole="button"
            accessibilityLabel={title ? `What is ${title}?` : 'What is this?'}
            hitSlop={10}>
            <Ionicons name="help-circle-outline" size={size} color={theme.color.muted} />
        </Pressable>
    );
}
