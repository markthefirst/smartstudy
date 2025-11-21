import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

// --- Helper Component for Tab Icons ---
const TabBarIcon = ({ name, size = 24, color }: { name: any, size?: number, color: string }) => {
    // Note: 'medal' is the only FontAwesome5 icon currently used.
    if (name === 'medal') {
        return <FontAwesome5 name={name} size={20} color={color} />;
    }
    return <MaterialIcons name={name} size={size} color={color} />;
};

export default function TabLayout() {
    const { colors } = useTheme(); 

    // Define Header Styling once for theme consistency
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
    
    // Define the custom style for the tab bar using the theme colors
    const tabBarStyle = {
        backgroundColor: colors.card, 
        height: 60 + (Platform.OS === 'ios' ? 0 : 5), 
        paddingTop: 5,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border, 
        shadowOpacity: 0, 
        elevation: 0,
    };

    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: colors.primary, 
                tabBarInactiveTintColor: colors.secondaryText,
                tabBarStyle: tabBarStyle,
                // Ensure headers are shown by default for all tab screens
                headerShown: true, 
                ...themedHeaderOptions,
            }}
        >
            {/* VISIBLE TABS (MAX 5) */}
            
            {/* 1. Home Dashboard */}
            <Tabs.Screen
                name="index" 
                options={{
                    title: 'Home',
                    tabBarIcon: (props) => (<TabBarIcon name="home" {...props} />),
                    headerTitle: "SmartStudy Dashboard",
                }}
            />
            
            {/* 2. Notes Tab */}
            <Tabs.Screen
                name="notes/index" 
                options={{
                    title: 'Notes',
                    tabBarIcon: (props) => (<TabBarIcon name="notes" {...props} />),
                    headerTitle: "My Notes",
                }}
            />
            
            {/* 3. AI Chat Tab */}
            <Tabs.Screen
                name="chat/index" 
                options={{
                    title: 'Chat',
                    tabBarIcon: (props) => (<TabBarIcon name="chat" {...props} />),
                    headerTitle: "AI Study Tutor",
                }}
            />
            
            {/* 4. Flashcards Tab */}
            <Tabs.Screen
                name="flashcards/index" 
                options={{
                    title: 'Cards',
                    tabBarIcon: (props) => (<TabBarIcon name="layers" {...props} />), 
                    headerTitle: "Flashcards",
                }}
            />

            {/* 5. Quiz Tab */}
            <Tabs.Screen
                name="quiz/index" 
                options={{
                    title: 'Quiz',
                    tabBarIcon: (props) => (<TabBarIcon name="medal" {...props} />), 
                    headerTitle: "Practice Quizzes",
                }}
            />
            
            {/* ----------------- HIDDEN/NON-TAB SCREENS ----------------- */}
            
            {/* Tasks Screens (accessible from Home dashboard) */}
            <Tabs.Screen name="tasks/index" options={{ title: 'Tasks', href: null }} />
            <Tabs.Screen name="tasks/create" options={{ title: 'Create Task', href: null }} />

            {/* Quiz Screens */}
            <Tabs.Screen name="quiz/[id]" options={{ title: 'Quiz Session', href: null }} />
            <Tabs.Screen name="quiz/create" options={{ title: 'Create Quiz', href: null }} />
            <Tabs.Screen name="quiz/select-deck" options={{ title: 'Select Deck', href: null }} />
            
            {/* Flashcards Screens */}
            <Tabs.Screen name="flashcards/[id]/index" options={{ title: 'Deck Details', href: null }} />
            <Tabs.Screen name="flashcards/[id]/edit" options={{ title: 'Edit Deck', href: null }} />
            <Tabs.Screen name="flashcards/[id]/study" options={{ title: 'Study Session', href: null }} /> 
            <Tabs.Screen name="flashcards/create" options={{ title: 'New Deck', href: null }} />
            
            {/* Profile and Settings */}
            <Tabs.Screen name="profile" options={{ title: 'Profile', href: null }} />
            
        </Tabs>
    );
}