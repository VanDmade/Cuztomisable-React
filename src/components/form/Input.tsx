// src/components/form/Input.tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useMemo, useRef } from 'react';
import {
    Animated,
    Pressable,
    StyleProp,
    Text,
    TextInput,
    TextInputProps,
    TextStyle,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../../providers/ThemeProvider';
import { Theme } from '../../theme/theme';
import { alertDialog } from '../ui/confirmDialog';
import { makeFormStyles } from './styles';

type FormInputProps = {
    theme?: Theme;
    label?: string;
    error?: string;
    disabled?: boolean;
    hideDetails?: boolean;
    capitalOnly?: boolean;
    fontSize?: number;
    onChangeText?: (text: string) => void;
    onClearError?: () => void;
    containerStyle?: StyleProp<ViewStyle>;
    inputStyle?: StyleProp<TextStyle>;
    // What the field is for - a ? at the far right of the box opens it (titled with the label)
    help?: string;
} & TextInputProps;

export const FormInput: React.FC<FormInputProps> = ({
    theme,
    label,
    error,
    disabled = false,
    hideDetails = false,
    capitalOnly = false,
    fontSize,
    onChangeText,
    onClearError,
    style,
    containerStyle,
    inputStyle,
    help,
    ...inputProps
}) => {
    const activeTheme = theme ?? useTheme();
    const formStyles = useMemo(() => makeFormStyles(activeTheme), [activeTheme]);
    const fadeAnim = useRef(new Animated.Value(error ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: error ? 1 : 0,
            duration: 150,
            useNativeDriver: true,
        }).start();
    }, [error]);

    const handleChangeText = (text: string) => {
        onChangeText?.(text);
        if (error && onClearError) {
            onClearError();
        }
    };

    return (
        <View style={[formStyles.wrapper, containerStyle]}>
            {label && <Text style={formStyles.label}>{label}</Text>}

            <View>
            <TextInput
                {...inputProps}
                autoCapitalize={capitalOnly ? 'characters' : 'none'}
                editable={!disabled}
                style={[
                    inputProps.multiline ? [formStyles.inputGrowing, { textAlignVertical: 'top' as const }] : formStyles.input,
                    disabled && formStyles.inputDisabled,
                    error && formStyles.errorBorder,
                    fontSize ? { fontSize } : null,
                    style,
                    inputStyle,
                    help ? { paddingRight: 44 } : null,
                ]}
                placeholderTextColor={activeTheme.color.muted}
                onChangeText={handleChangeText}
            />
            {!!help && (
                <Pressable
                    onPress={() => alertDialog({ title: label, message: help, buttonText: 'Got It' })}
                    accessibilityRole="button"
                    accessibilityLabel={label ? `What is ${label}?` : 'What is this?'}
                    hitSlop={8}
                    style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="help-circle-outline" size={22} color={activeTheme.color.muted} />
                </Pressable>
            )}
            </View>

            {!hideDetails && (
                <Animated.View style={[formStyles.errorContainer, { opacity: fadeAnim }]}>
                    <Text style={activeTheme.typography.variants.error}>
                        {error || ' '}
                    </Text>
                </Animated.View>
            )}
        </View>
    );
};