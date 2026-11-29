// src/components/form/Range.tsx
// Picking a whole number from a short range (1-5, say - or every step, 2 to 14 in twos) - a row of numbered stops on a track, tapped rather than
// typed. Every stop up to the chosen one is filled in, so how much of the range is used reads at a glance. Stops past
// `limit` (when given) are shown but can't be picked - e.g. what a higher plan would allow. Same label, helper and
// error lines as the other form fields, so it sits in a form with them.
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
import { makeFormStyles } from './styles';

type FormRangeProps = {
    label: string;
    value: number | null;
    onChange: (next: number) => void;
    min?: number;
    max: number;
    // Every how many - 2 gives 2, 4, 6... (a value between stops picks none, but fills the track up to it)
    step?: number;
    // The highest that can actually be picked, when it's lower than max - the rest show locked
    limit?: number;
    // Under the stops - e.g. "Up to 3 on your plan"
    helperText?: string;
    error?: string | string[];
    disabled?: boolean;
};

const STOP = 34;

export const FormRange: React.FC<FormRangeProps> = ({
    label,
    value,
    onChange,
    min = 1,
    max,
    step = 1,
    limit,
    helperText,
    error,
    disabled = false,
}) => {
    const theme = useTheme();
    const formStyles = React.useMemo(() => makeFormStyles(theme), [theme]);
    const highest = Math.min(max, limit ?? max);
    const stops = Array.from({ length: Math.max(0, Math.floor((max - min) / step) + 1) }, (_, i) => min + i * step);
    const hasError = !!(error && (Array.isArray(error) ? error.length : true));
    const errorText = Array.isArray(error) ? error.join('\n') : error;
    // How far along the track is filled - to the chosen stop
    const filled = value == null || stops.length < 2 ? 0 : (Math.min(Math.max(value, min), max) - min) / (max - min);

    return (
        <View style={formStyles.wrapper}>
            <Text style={formStyles.label}>{label}</Text>
            <View style={{ height: STOP, justifyContent: 'center', marginTop: 2 }}>
                {/* The track behind the stops, filled up to the chosen one */}
                <View style={{ position: 'absolute', left: STOP / 2, right: STOP / 2, height: 4, borderRadius: 2, backgroundColor: theme.color.border }}>
                    <View style={{ width: `${filled * 100}%`, height: 4, borderRadius: 2, backgroundColor: theme.color.primary }} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {stops.map((stop) => {
                        const locked = stop > highest;
                        const on = value != null && stop <= value;
                        const chosen = stop === value;
                        return (
                            <Pressable
                                key={stop}
                                onPress={() => onChange(stop)}
                                disabled={disabled || locked}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: chosen, disabled: disabled || locked }}
                                accessibilityLabel={`${label}: ${stop}${locked ? ', not on this plan' : ''}`}
                                hitSlop={6}
                                style={{
                                    width: STOP,
                                    height: STOP,
                                    borderRadius: STOP / 2,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderWidth: 2,
                                    borderColor: locked ? theme.color.border : theme.color.primary,
                                    backgroundColor: on ? theme.color.primary : theme.color.surface,
                                    opacity: locked ? 0.45 : disabled ? 0.6 : 1,
                                    transform: [{ scale: chosen ? 1.12 : 1 }],
                                }}>
                                <Text
                                    style={{
                                        fontSize: 14,
                                        fontWeight: '700',
                                        color: on ? theme.color.buttonText.primary : locked ? theme.color.muted : theme.color.primary,
                                    }}>
                                    {stop}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            </View>
            {!!helperText && !hasError && <Text style={[formStyles.helper, { marginTop: 6 }]}>{helperText}</Text>}
            <View style={formStyles.errorContainer}>
                {hasError && <Text style={formStyles.error}>{errorText}</Text>}
            </View>
        </View>
    );
};
