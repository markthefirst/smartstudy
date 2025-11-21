import { Stack } from 'expo-router';
import React from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export default function AuthLayout() {
    const { colors } = useTheme();

    const themedHeaderOptions = {
        headerStyle: {
            backgroundColor: colors.background,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.border,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
            fontWeight: '700' as const,
        },
    };

    return (
        <Stack
            screenOptions={{
                ...themedHeaderOptions,
            }}
        >
            <Stack.Screen 
                name="login" 
                options={{ 
                    headerShown: false,
                }} 
            />
            <Stack.Screen 
                name="signup" 
                options={{ 
                    headerShown: false,
                }} 
            />
            <Stack.Screen 
                name="reset-password" 
                options={{ 
                    presentation: 'modal',
                    headerShown: true,
                    title: "Reset Password",
                }} 
            />
        </Stack>
    );
}
