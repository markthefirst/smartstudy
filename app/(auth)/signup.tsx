import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@react-navigation/native';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth'; // Import updateProfile

import { FIREBASE_AUTH } from '../../constants/firebaseConfig'; 

export default function SignupScreen() {
    const { colors } = useTheme();
    const router = useRouter();

    const [name, setName] = useState(''); // Added state for name
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const auth = FIREBASE_AUTH;
    
    // Check if the signup button should be disabled
    const isSignupDisabled = loading || !name.trim() || !email.trim() || !password.trim();

    const handleSignup = async () => {
        // --- Input Validation Checks ---
        const trimmedName = name.trim();
        const trimmedEmail = email.trim();
        const trimmedPassword = password.trim();

        if (!trimmedName || !trimmedEmail || !trimmedPassword) {
            Alert.alert('Input Error', 'Please fill in all fields.');
            return;
        }
        
        if (trimmedPassword.length < 6) {
            Alert.alert('Password Error', 'Password must be at least 6 characters long.');
            return;
        }
        
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) {
            Alert.alert('Email Error', 'Please ensure the email address is valid (e.g., student@kabarak.ac.ke).');
            return;
        }
        // --- End Validation Checks ---

        setLoading(true);
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
            
            // --- Save User's Name to Firebase Profile ---
            if (userCredential.user && trimmedName) {
                await updateProfile(userCredential.user, {
                    displayName: trimmedName,
                });
            }
            
            Alert.alert('Success', 'Account created successfully! You are now logged in.');
            router.replace('/(tabs)'); 

        } catch (error: any) {
            console.error(error);
            let message = 'An unexpected error occurred during signup.';
            
            // Refined Error Handling
            if (error.code === 'auth/email-already-in-use') {
                message = 'This email is already in use. Try logging in or resetting your password.';
            } else if (error.code === 'auth/weak-password') {
                // This is redundant due to client-side check but kept for safety
                message = 'Password should be at least 6 characters.'; 
            } else if (error.code === 'auth/invalid-email') {
                message = 'Invalid email format.';
            }
            Alert.alert('Signup Failed', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Text style={[styles.title, { color: colors.primary }]}>Create Your SmartStudy Account</Text>
            <Text style={[styles.subtitle, { color: colors.text }]}>Join Kabarak's AI-powered learning platform.</Text>

            {/* Name Input - Now functional */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Full Name"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setName}
                value={name}
                autoCapitalize="words"
                textContentType="name" // Accessibility/Autofill
                autoComplete="name"
                editable={!loading}
            />

            {/* Email Input */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Kabarak Email Address"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setEmail}
                value={email}
                keyboardType="email-address"
                autoCapitalize="none"
                textContentType="emailAddress" // Accessibility/Autofill
                autoComplete="email"
                editable={!loading}
            />

            {/* Password Input */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Password (min 6 characters)"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setPassword}
                value={password}
                secureTextEntry
                textContentType="newPassword" // Tells OS this is a new password field
                autoComplete="new-password"
                editable={!loading}
            />

            {/* Signup Button - Disabled logic improved */}
            <TouchableOpacity 
                style={[styles.button, { backgroundColor: isSignupDisabled ? `${colors.primary}99` : colors.primary }]} 
                onPress={handleSignup}
                disabled={isSignupDisabled}
                accessibilityLabel="Create New Account"
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.buttonText}>Sign Up</Text>
                )}
            </TouchableOpacity>

            {/* Login Redirect Link */}
            <TouchableOpacity onPress={() => router.replace('/login')}>
                <Text style={[styles.link, { color: colors.text, fontSize: 16 }]}>
                    Already have an account? <Text style={{ color: colors.primary, fontWeight: '700' }}>Log In</Text>
                </Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        marginBottom: 30,
        textAlign: 'center',
    },
    input: {
        width: '100%',
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 15,
        fontSize: 16,
    },
    button: {
        width: '100%',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 20,
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    link: {
        fontSize: 14,
        fontWeight: '600',
        marginTop: 10,
    },
});