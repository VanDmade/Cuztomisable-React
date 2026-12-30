// src/components/form/Stepper.tsx
// A number picked with - and + either side of it, all one box as tall as any other field - one border round the lot, lines
// between, the number in the middle. Hold a button to keep stepping; editable lets them type it too.
// value null is "nothing set": the box shows placeholder (a default, or "No limit") in grey, the first + or - starts
// from start, and the x clears it back (clearable). help puts a ? at the far right of the label that opens it.
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
import { Theme } from '../../theme/theme';
import { alertDialog } from '../ui/confirmDialog';
import { FIELD_HEIGHT, makeFormStyles } from './styles';

type FormStepperProps = {
    theme?: Theme;
    label?: string;
    value: number | null;
    onChange: (next: number | null) => void;
    min?: number;
    max?: number;
    // How much each press moves it - 1, 0.1...
    step?: number;
    // Where the first press starts from when nothing's set - min by default
    start?: number;
    // What shows while nothing's set
    placeholder?: string;
    // After the number - "miles", "days"
    unit?: string;
    // An x to clear it back to nothing set
    clearable?: boolean;
    // What the field is for - a ? at the far right of the label opens it
    help?: string;
    // A line under it
    helper?: string;
    // Typed in as well as stepped
    editable?: boolean;
    error?: string;
    disabled?: boolean;
    hideDetails?: boolean;
};

// A held button repeats - slowly at first, then faster and faster, down to the quickest
const FIRST_WAIT_MS = 400;
const QUICKEST_MS = 40;

export const FormStepper: React.FC<FormStepperProps> = ({
    theme,
    label,
    value,
    onChange,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
    step = 1,
    start,
    placeholder,
    unit,
    clearable = false,
    help,
    helper,
    editable = false,
    error,
    disabled = false,
    hideDetails = false,
}) => {
    const activeTheme = theme ?? useTheme();
    const formStyles = useMemo(() => makeFormStyles(activeTheme), [activeTheme]);
    const decimals = (String(step).split('.')[1] ?? '').length;
    // The latest value, for a held button
    const current = useRef(value);
    current.current = value;
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clamp = (next: number) => Math.min(max, Math.max(min, Number(next.toFixed(decimals))));
    const move = (by: number) => {
        const from = current.current;
        const next = from === null ? clamp(start ?? min) : clamp(from + by * step);
        current.current = next;
        onChange(next);
    };
    const stop = () => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
    };
    const hold = (by: number) => {
        stop();
        const again = (wait: number) => {
            timer.current = setTimeout(() => {
                move(by);
                again(Math.max(QUICKEST_MS, wait * 0.85));
            }, wait);
        };
        again(FIRST_WAIT_MS);
    };
    useEffect(() => stop, []);

    const off = (by: number) => disabled || (value !== null && (by < 0 ? value <= min : value >= max));
    const color = activeTheme.color;

    // Typing - the placeholder only shows while they're not (on Android an empty centred box with one puts the cursor at
    // its far right)
    const [typing, setTyping] = useState(false);
    const typed = (text: string) => {
        const clean = text.replace(decimals ? /[^0-9.]/g : /[^0-9]/g, '');
        if (clean === '') {
            onChange(clearable ? null : min);
            return;
        }
        const number = Number(clean);
        if (!Number.isNaN(number)) {
            onChange(Math.min(max, Math.max(min, number)));
        }
    };

    const button = (by: number) => (
        <Pressable
            onPress={() => move(by)}
            onLongPress={() => hold(by)}
            onPressOut={stop}
            disabled={off(by)}
            accessibilityRole="button"
            accessibilityLabel={`${by < 0 ? 'Less' : 'More'}${label ? ` ${label}` : ''}`}
            style={[
                { width: FIELD_HEIGHT + 8, height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: color.light },
                by < 0 ? { borderRightWidth: 1, borderRightColor: color.border } : { borderLeftWidth: 1, borderLeftColor: color.border },
            ]}>
            <Ionicons name={by < 0 ? 'remove' : 'add'} size={24} color={off(by) ? color.border : color.primary} />
        </Pressable>
    );
    const shown = value === null ? '' : `${value.toFixed(decimals)}`;

    return (
        <View style={formStyles.wrapper}>
            {(!!label || !!help) && (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={[formStyles.label, { marginBottom: 0, flex: 1 }]}>{label}</Text>
                    {!!help && (
                        <Pressable
                            onPress={() => alertDialog({ title: label, message: help, buttonText: 'Got It' })}
                            accessibilityRole="button"
                            accessibilityLabel={label ? `What is ${label}?` : 'What is this?'}
                            hitSlop={10}>
                            <Ionicons name="help-circle-outline" size={20} color={color.muted} />
                        </Pressable>
                    )}
                </View>
            )}

            <View
                style={[
                    {
                        height: FIELD_HEIGHT,
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: color.border,
                        borderRadius: 10,
                        overflow: 'hidden',
                        backgroundColor: disabled ? color.border : color.surface,
                    },
                    error ? formStyles.errorBorder : null,
                ]}>
                {button(-1)}
                <View
                    accessibilityLabel={label}
                    accessibilityValue={{ text: value === null ? placeholder ?? 'Not set' : `${value}${unit ? ` ${unit}` : ''}` }}
                    style={{ flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    {editable ? (
                        <TextInput
                            value={shown}
                            placeholder={typing ? '' : placeholder ?? '0'}
                            placeholderTextColor={color.muted}
                            keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
                            editable={!disabled}
                            onFocus={() => setTyping(true)}
                            onBlur={() => setTyping(false)}
                            onChangeText={typed}
                            style={{ flex: 1, height: '100%', textAlign: 'center', fontSize: activeTheme.typography.sizes.sm, color: color.text }} />
                    ) : (
                        <Text style={{ fontSize: activeTheme.typography.sizes.sm, color: value === null ? color.muted : color.text }}>
                            {value === null ? placeholder ?? '' : shown}
                            {value !== null && !!unit && <Text style={{ color: color.muted }}>{` ${unit}`}</Text>}
                        </Text>
                    )}
                    {clearable && value !== null && !disabled && (
                        <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel={`Clear${label ? ` ${label}` : ''}`} hitSlop={8}>
                            <Ionicons name="close-circle" size={16} color={color.muted} />
                        </Pressable>
                    )}
                </View>
                {button(1)}
            </View>

            {!!helper && <Text style={formStyles.helper}>{helper}</Text>}
            {!hideDetails && (
                <View style={formStyles.errorContainer}>
                    <Text style={activeTheme.typography.variants.error}>{error || ' '}</Text>
                </View>
            )}
        </View>
    );
};
