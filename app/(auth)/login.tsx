import React, { useState } from 'react';
import { Platform } from 'react-native';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ActivityIndicator
} from 'react-native';
import {
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithCredential,
    signInWithPopup,
} from 'firebase/auth'; 
import { useRouter } from 'expo-router';
import { useTheme } from '@react-navigation/native';
import { FontAwesome } from '@expo/vector-icons';
import { GoogleSignin } from '@react-native-google-signin/google-signin'; 
import { FIREBASE_AUTH } from '../../constants/firebaseConfig'; 

export default function LoginScreen() {
    const { colors } = useTheme();
    const router = useRouter();
    
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false); 
    const auth = FIREBASE_AUTH;
    
    // Check if the standard login button should be disabled
    const isLoginDisabled = loading || !email.trim() || !password.trim();

    // ----------------------------------------------------
    // 1. Email and Password Login
    // ----------------------------------------------------
    const handleLogin = async () => {
        if (isLoginDisabled) return;
        
        setLoading(true);
        try {
            await signInWithEmailAndPassword(auth, email.trim(), password.trim());
            // Using replace to clear login screen from stack
            router.replace('/(tabs)'); 
        } catch (error) {
            console.error(error);
            let message = 'An unexpected error occurred during login.';

            // Check if error is a Firebase Auth Error type to extract code
            if (error && typeof error === 'object' && 'code' in error) {
                const errorCode = (error as { code: string }).code;

                if (errorCode === 'auth/invalid-email' || errorCode === 'auth/invalid-credential' || errorCode === 'auth/user-not-found' || errorCode === 'auth/wrong-password') {
                    message = 'Invalid email or password.';
                } else if (errorCode === 'auth/too-many-requests') {
                    message = 'Access temporarily blocked due to too many failed login attempts. Try again later.';
                }
            } else {
                // Handle non-Firebase errors
                message = 'A connection error occurred. Please check your network.';
            }

            Alert.alert('Login Failed', message);
        } finally {
            setLoading(false);
        }
    };

    // ----------------------------------------------------
    // 2. Google Sign-In Login (Web/Mobile)
    // ----------------------------------------------------
    const handleGoogleLogin = async () => {
        setLoading(true);
        const provider = new GoogleAuthProvider();

        try {
            if (Platform.OS === 'web') {
                // --- WEB LOGIC: Uses Firebase Web SDK (signInWithPopup) ---
                await signInWithPopup(auth, provider);
                
            } else {
                // --- MOBILE LOGIC: Uses @react-native-google-signin/google-signin ---
                await GoogleSignin.hasPlayServices();
                
                // Get user info and ID token. Casting to 'any' is common practice here 
                // due to potential mismatch between library types and Firebase SDK types.
                const userInfo: any = await GoogleSignin.signIn();
                const idToken = userInfo.idToken; 

                if (!idToken) {
                    // This handles user cancelling the modal before token generation
                    console.log("Google Sign-In cancelled or ID token not found.");
                    setLoading(false);
                    return; 
                }

                const googleCredential = GoogleAuthProvider.credential(idToken);
                await signInWithCredential(auth, googleCredential);
            }

            // Success: Navigate to the main app screen
            router.replace('/(tabs)');

        } catch (error) {
            console.error("Google Login Error:", error);
            let message = "Google Sign-In failed. Please try again.";

            // Check for common error codes from both Firebase and GoogleSignin library
            if (error && typeof error === 'object' && 'code' in error) {
                const errorCode = (error as { code: string }).code;

                if (errorCode === 'USER_CANCELED' || errorCode === 'auth/popup-closed-by-user' || errorCode === '12501') {
                    message = "Sign-in was cancelled by the user.";
                } else if (errorCode.startsWith('auth/')) {
                    // Generic Firebase error
                    message = `Sign-in failed: ${errorCode.split('/').pop()?.replace(/-/g, ' ') || 'Unknown error'}.`;
                }
            }
            
            Alert.alert("Login Failed", message);
            
            // Clean up mobile session if sign-in failed (ensures subsequent attempts work)
            if (Platform.OS !== 'web' && await GoogleSignin.getCurrentUser()) {
                await GoogleSignin.signOut();
            }

        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Text style={[styles.title, { color: colors.primary }]}>SmartStudy Login</Text>
            <Text style={[styles.subtitle, { color: colors.text }]}>Welcome back to Kabarak</Text>

            {/* Google Button */}
            <TouchableOpacity 
                style={[styles.googleButton, { borderColor: colors.border }]} 
                onPress={handleGoogleLogin} 
                disabled={loading}
                accessibilityLabel="Continue with Google"
            >
                <FontAwesome name="google" size={20} color="#DB4437" style={{ marginRight: 10 }} />
                <Text style={[styles.googleButtonText, { color: colors.text }]}>
                    Continue with Google
                </Text>
            </TouchableOpacity>
            
            {/* Divider */}
            <View style={styles.dividerContainer}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text style={[styles.dividerText, { color: colors.text }]}>OR</Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Email/Username Input */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Registration Number or Email"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setEmail}
                value={email}
                keyboardType="email-address"
                autoCapitalize="none"
                textContentType="emailAddress" // Autofill improvement
                autoComplete="email"         // Autofill improvement (Android)
                editable={!loading}
            />

            {/* Password Input */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Password"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setPassword}
                value={password}
                secureTextEntry
                textContentType="password" // Autofill improvement
                autoComplete="password" // Autofill improvement (Android)
                editable={!loading}
            />

            {/* Login Button (Kabarak Maroon) */}
            <TouchableOpacity 
                style={[styles.button, { backgroundColor: isLoginDisabled ? `${colors.primary}99` : colors.primary }]} 
                onPress={handleLogin}
                disabled={isLoginDisabled}
                accessibilityLabel="Log in to your account"
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.buttonText}>Log In</Text>
                )}
            </TouchableOpacity>

            {/* Forgot Password Link */}
            <TouchableOpacity onPress={() => router.push('/reset-password')} disabled={loading}>
                <Text style={[styles.link, { color: colors.primary }]}>Forgot Password?</Text>
            </TouchableOpacity>
            
            {/* Sign Up Redirect Link */}
            <TouchableOpacity onPress={() => router.push('/signup')} disabled={loading}>
                <Text style={[styles.link, { color: colors.text, marginTop: 15, fontSize: 16 }]}>
                    Don't have an account? <Text style={{ color: colors.primary, fontWeight: '700' }}>Sign Up</Text>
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
        fontSize: 30,
        fontWeight: '800',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        marginBottom: 40,
    },
    input: {
        width: '100%',
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 15,
        fontSize: 16,
    },
    googleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 10,
    },
    googleButtonText: {
        fontSize: 16,
        fontWeight: '600',
    },
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        marginVertical: 15,
    },
    dividerLine: {
        flex: 1,
        height: 1,
    },
    dividerText: {
        marginHorizontal: 15,
        fontSize: 14,
        opacity: 0.6,
    },
    button: {
        width: '100%',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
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
    },
});