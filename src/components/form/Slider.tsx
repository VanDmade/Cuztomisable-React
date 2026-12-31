// src/components/form/Slider.tsx
// A slider - drag the thumb (or tap the track) to pick a number between min and max, in steps. The value shows on the
// right of the label as it moves (format it with `format`, e.g. px); onChange runs once when it's let go, so
// whatever it saves isn't written on every pixel of the drag. Pure JS (no native module), with the same label and
// error lines as the other form fields.
import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
import { HelpButton } from './HelpButton';
import { makeFormStyles } from './styles';

type FormSliderProps = {
    label: string;
    // What it means, behind a ? just after the label
    help?: string;
    value: number;
    onChange: (next: number) => void;
    min: number;
    max: number;
    step?: number;
    // How the value reads next to the label - "6 px"
    format?: (value: number) => string;
    error?: string | string[];
    disabled?: boolean;
    // The label in the screen's own style, to match the headings around it
    labelStyle?: StyleProp<TextStyle>;
    // The value to the right of the track, in the text colour, instead of beside the label in the primary colour
    valueBeside?: boolean;
    // The value's own style, over the primary-coloured one
    valueStyle?: StyleProp<TextStyle>;
    // What the two ends mean, under each end of the track - ['Lowest', 'Highest']
    ends?: [string, string];
};

const THUMB = 26;
const TRACK = 6;

export const FormSlider: React.FC<FormSliderProps> = ({
    label,
    help,
    value,
    onChange,
    min,
    max,
    step = 1,
    format = (current) => String(current),
    error,
    disabled = false,
    labelStyle,
    valueBeside = false,
    ends,
    valueStyle,
}) => {
    const theme = useTheme();
    const formStyles = React.useMemo(() => makeFormStyles(theme), [theme]);
    const hasError = !!(error && (Array.isArray(error) ? error.length : true));
    const errorText = Array.isArray(error) ? error.join('\n') : error;

    // Where the thumb is while it's being dragged - the saved value otherwise
    const [live, setLive] = useState(value);
    const dragging = useRef(false);
    useEffect(() => {
        if (!dragging.current) {
            setLive(value);
        }
    }, [value]);

    // The track's place on the screen, so a finger's position can be turned into a value
    const trackRef = useRef<View>(null);
    const track = useRef({ x: 0, width: 1 });
    const measure = () => trackRef.current?.measureInWindow((x, _y, width) => {
        track.current = { x, width: Math.max(1, width) };
    });

    // Kept current for the responder, which is made once
    const latest = useRef({ min, max, step, onChange, disabled, live });
    latest.current = { min, max, step, onChange, disabled, live };

    const valueAt = (pageX: number) => {
        const { min: low, max: high, step: by } = latest.current;
        const ratio = Math.min(1, Math.max(0, (pageX - track.current.x) / track.current.width));
        const raw = low + ratio * (high - low);
        return Math.min(high, Math.max(low, Math.round((raw - low) / by) * by + low));
    };

    const responder = useRef(PanResponder.create({
        onStartShouldSetPanResponder: () => !latest.current.disabled,
        onMoveShouldSetPanResponder: () => !latest.current.disabled,
        // A scroll view doesn't get to take over mid-drag
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
            dragging.current = true;
            measure();
            setLive(valueAt(event.nativeEvent.pageX));
        },
        onPanResponderMove: (_event, gesture) => {
            setLive(valueAt(gesture.moveX));
        },
        onPanResponderRelease: (_event, gesture) => {
            dragging.current = false;
            const next = valueAt(gesture.moveX || gesture.x0);
            setLive(next);
            latest.current.onChange(next);
        },
        onPanResponderTerminate: () => {
            dragging.current = false;
            latest.current.onChange(latest.current.live);
        },
    })).current;

    const ratio = max > min ? (Math.min(max, Math.max(min, live)) - min) / (max - min) : 0;

    return (
        <View style={formStyles.wrapper}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[formStyles.label, labelStyle]}>{label}</Text>
                    {!!help && <HelpButton title={label} help={help} size={18} />}
                </View>
                {!valueBeside && <Text style={[{ fontSize: 14, fontWeight: '700', color: theme.color.primary }, valueStyle]}>{format(live)}</Text>}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View
                {...responder.panHandlers}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={label}
                accessibilityValue={{ min, max, now: live, text: format(live) }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(event) => {
                    const next = Math.min(max, Math.max(min, live + (event.nativeEvent.actionName === 'increment' ? step : -step)));
                    setLive(next);
                    onChange(next);
                }}
                style={{ flex: 1, height: THUMB + 12, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
                {/* The track, filled up to the thumb */}
                <View
                    ref={trackRef}
                    onLayout={measure}
                    style={{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: theme.color.border, marginHorizontal: THUMB / 2 }}>
                    <View style={{ width: `${ratio * 100}%`, height: TRACK, borderRadius: TRACK / 2, backgroundColor: theme.color.primary }} />
                </View>
                {/* The thumb */}
                <View
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        left: `${ratio * 100}%`,
                        marginLeft: -ratio * THUMB,
                        width: THUMB,
                        height: THUMB,
                        borderRadius: THUMB / 2,
                        backgroundColor: theme.color.surface,
                        borderWidth: 3,
                        borderColor: theme.color.primary,
                        shadowColor: '#000',
                        shadowOpacity: 0.15,
                        shadowRadius: 3,
                        shadowOffset: { width: 0, height: 1 },
                        elevation: 2,
                    }} />
            </View>
            {valueBeside && (
                <Text style={[{ marginLeft: theme.spacing.md, minWidth: 44, textAlign: 'right', fontSize: 16, fontWeight: '700', color: theme.color.text }, valueStyle]}>
                    {format(live)}
                </Text>
            )}
            </View>
            {!!ends && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -4, marginRight: valueBeside ? 44 + theme.spacing.md : 0 }}>
                    <Text style={[formStyles.helper, { marginTop: 0 }]}>{ends[0]}</Text>
                    <Text style={[formStyles.helper, { marginTop: 0 }]}>{ends[1]}</Text>
                </View>
            )}
            {/* The ends take the room an empty error line would - so there's no extra gap under them */}
            {(!ends || hasError) && (
                <View style={formStyles.errorContainer}>
                    {hasError && <Text style={formStyles.error}>{errorText}</Text>}
                </View>
            )}
        </View>
    );
};
