import { ThemeProvider } from '@/context/ThemeContext';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import React from 'react';

interface IconProps {
    name: any;
    size?: number;
    color: string;
    IconComponent?: typeof MaterialIcons | typeof FontAwesome5;
}

const TabBarIcon = ({ name, size = 24, color, IconComponent = MaterialIcons }: IconProps) => {
    if (name === 'medal') {
        return <FontAwesome5 name={name} size={20} color={color} />;
    }
    return <IconComponent name={name} size={size} color={color} />;
};

export default function RootLayout() {
    return (
        <ThemeProvider>
            <Stack
                screenOptions={{
                    headerShown: false,
                }}
            >
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen 
                    name="quiz-player" 
                    options={{ 
                        headerShown: true, 
                        title: "Quiz Player",
                    }} 
                />
            </Stack>
        </ThemeProvider>
    );
}
