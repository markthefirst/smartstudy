import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { EmailAuthProvider, reauthenticateWithCredential, signOut, updateEmail, updateProfile } from 'firebase/auth';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FIREBASE_AUTH } from '../../constants/firebaseConfig';
import { useTheme } from '../../context/ThemeContext';

export default function ProfileScreen() {
    const { colors, theme, toggleTheme } = useTheme();
    const user = FIREBASE_AUTH.currentUser;

    const [displayName, setDisplayName] = useState(user?.displayName || '');
    const [email, setEmail] = useState(user?.email || '');
    const [password, setPassword] = useState(''); // Used for re-authentication
    const [loading, setLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentPassword, setCurrentPassword] = useState(''); // For email update

    // --- NOTIFICATION STATE ---
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [studyReminders, setStudyReminders] = useState(true);
    const [newCardAlerts, setNewCardAlerts] = useState(false);

    // --- RE-AUTHENTICATION CHECK ---
    const handleReauthenticate = async (): Promise<boolean> => {
        if (!user || !currentPassword) {
            Alert.alert("Error", "Please enter your current password to proceed with changes.");
            return false;
        }
        
        setLoading(true);
        try {
            const credential = EmailAuthProvider.credential(user.email!, currentPassword);
            await reauthenticateWithCredential(user, credential);
            setLoading(false);
            return true;
        } catch (error: any) {
            setLoading(false);
            if (error.code === 'auth/wrong-password') {
                Alert.alert("Authentication Failed", "The current password you entered is incorrect.");
            } else {
                Alert.alert("Authentication Failed", "Could not verify user. Please try again.");
                console.error("Re-auth error:", error);
            }
            return false;
        }
    };

    // --- PROFILE UPDATE LOGIC ---
    const handleUpdateProfile = async () => {
        if (!user) return;
        
        setLoading(true);

        const displayNameChanged = displayName.trim() !== (user.displayName || '');
        const emailChanged = email.trim() !== user.email;

        if (!displayNameChanged && !emailChanged) {
            setIsEditing(false);
            setLoading(false);
            return;
        }

        try {
            let needsReauth = false;
            
            // 1. Handle Display Name Update
            if (displayNameChanged) {
                await updateProfile(user, { displayName: displayName.trim() });
                Alert.alert("Success", "Display name updated.");
            }

            // 2. Handle Email Update
            if (emailChanged) {
                // Must re-authenticate before updating email
                needsReauth = true; 
            }

            if (needsReauth) {
                // We ask for password in the main UI and store it in currentPassword state
                const reauthenticated = await handleReauthenticate();

                if (reauthenticated) {
                    await updateEmail(user, email.trim());
                    Alert.alert("Success", "Email updated. You may need to verify your new email.");
                } else {
                    // If reauthentication failed, stop the process
                    setLoading(false);
                    return;
                }
            }

            // Reset state and exit editing mode
            setIsEditing(false);
            setCurrentPassword(''); // Clear password field for security
            
        } catch (error: any) {
            console.error("Update profile failed:", error);
            let message = "Failed to update profile. Please try again.";
            if (error.code === 'auth/invalid-email') {
                message = "The email address format is invalid.";
            } else if (error.code === 'auth/requires-recent-login') {
                 // Should be caught by reauthenticate, but as a fallback
                message = "Please sign out and sign in again before changing your email.";
            }
            Alert.alert("Update Failed", message);
            // Revert changes on failure
            setDisplayName(user.displayName || '');
            setEmail(user.email || '');

        } finally {
            setLoading(false);
        }
    };

    // --- GENERAL ACTIONS ---
    const handleLogout = async () => {
        try {
            await signOut(FIREBASE_AUTH);
            router.replace('/login');
        } catch (error) {
            console.error("Error signing out:", error);
            Alert.alert("Logout Failed", "Please try again.");
        }
    };

    const toggleEditMode = () => {
        setIsEditing(!isEditing);
        if (isEditing) {
            // Revert unsaved changes when canceling edit mode
            setDisplayName(user?.displayName || '');
            setEmail(user?.email || '');
            setCurrentPassword(''); // Clear password
        }
    };

    // --- RENDER HEADER BUTTONS ---
    const renderHeaderRight = () => {
        if (loading) {
            return <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 15 }} />;
        }
        if (isEditing) {
            return (
                <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity onPress={toggleEditMode} style={{ marginRight: 15 }}>
                        <Text style={[styles.headerButtonText, { color: colors.danger }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleUpdateProfile}>
                        <Text style={[styles.headerButtonText, { color: colors.primary, fontWeight: 'bold' }]}>Save</Text>
                    </TouchableOpacity>
                </View>
            );
        }
        return (
            <TouchableOpacity onPress={toggleEditMode} style={{ marginRight: 5 }}>
                <MaterialIcons name="edit" size={24} color={colors.primary} />
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: 'Profile & Settings',
                    headerRight: renderHeaderRight,
                }} 
            />
            <ScrollView style={styles.container}>

                {/* --- PROFILE HEADER --- */}
                <View style={{ alignItems: 'center', marginBottom: 25, marginTop: 10 }}>
                    <View style={{ 
                        width: 90, 
                        height: 90, 
                        borderRadius: 45, 
                        backgroundColor: colors.primary, 
                        justifyContent: 'center', 
                        alignItems: 'center',
                        marginBottom: 12,
                        shadowColor: colors.text,
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.3,
                        shadowRadius: 5,
                        elevation: 8
                    }}>
                        <Text style={{ fontSize: 36, fontWeight: 'bold', color: '#fff' }}>
                            {displayName ? displayName.charAt(0).toUpperCase() : (user?.email?.charAt(0).toUpperCase() || 'U')}
                        </Text>
                    </View>
                    <Text style={{ fontSize: 22, fontWeight: 'bold', color: colors.text, marginBottom: 4 }}>
                        {displayName || 'Smart Student'}
                    </Text>
                    <Text style={{ fontSize: 14, color: colors.secondaryText }}>
                        {user?.email}
                    </Text>
                </View>

                {/* --- STATISTICS --- */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 25 }}>
                    {[
                        { label: 'Decks', value: '12', color: colors.primary, icon: 'style' },
                        { label: 'Avg Score', value: '88%', color: colors.secondary, icon: 'grade' },
                        { label: 'Streak', value: '5 Days', color: colors.success, icon: 'local-fire-department' }
                    ].map((stat, index) => (
                        <View key={index} style={{ 
                            flex: 1, 
                            backgroundColor: colors.card, 
                            paddingVertical: 15,
                            paddingHorizontal: 10, 
                            borderRadius: 16, 
                            alignItems: 'center',
                            marginHorizontal: 6,
                            borderWidth: 1,
                            borderColor: colors.border,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: 0.05,
                            shadowRadius: 3,
                            elevation: 2
                        }}>
                            <MaterialIcons name={stat.icon as any} size={24} color={stat.color} style={{ marginBottom: 8 }} />
                            <Text style={{ fontSize: 18, fontWeight: 'bold', color: colors.text }}>{stat.value}</Text>
                            <Text style={{ fontSize: 12, color: colors.secondaryText, marginTop: 2 }}>{stat.label}</Text>
                        </View>
                    ))}
                </View>

                {/* --- USER INFO SECTION --- */}
                <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.card }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>User Information</Text>
                    
                    {/* Display Name */}
                    <Text style={[styles.label, { color: colors.secondaryText }]}>Display Name:</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                        value={displayName}
                        onChangeText={setDisplayName}
                        editable={isEditing && !loading}
                        placeholder="Your Name"
                        placeholderTextColor={colors.secondaryText}
                    />

                    {/* Email */}
                    <Text style={[styles.label, { color: colors.secondaryText }]}>Email:</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                        value={email}
                        onChangeText={setEmail}
                        editable={isEditing && !loading}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholderTextColor={colors.secondaryText}
                    />
                    
                    {/* Re-authentication Password Input (Visible only when editing and email is changed) */}
                    {isEditing && email.trim() !== user?.email && (
                        <View style={styles.warningBox}>
                            <Text style={[styles.warningText, { color: colors.danger }]}>
                                Required: Enter current password to change email.
                            </Text>
                            <TextInput
                                style={[styles.input, { color: colors.text, borderColor: colors.danger, backgroundColor: colors.background, marginTop: 10 }]}
                                value={currentPassword}
                                onChangeText={setCurrentPassword}
                                editable={!loading}
                                secureTextEntry
                                placeholder="Current Password"
                                placeholderTextColor={colors.secondaryText}
                            />
                        </View>
                    )}
                </View>

                {/* --- STUDY PREFERENCES --- */}
                <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.card, marginTop: 20 }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Study Preferences</Text>
                    
                    <TouchableOpacity style={styles.settingItem} onPress={() => Alert.alert("Daily Goal", "Set your daily study time goal.")}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <MaterialIcons name="timer" size={24} color={colors.primary} style={{ marginRight: 12 }} />
                            <Text style={[styles.settingText, { color: colors.text }]}>Daily Goal</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={{ color: colors.secondaryText, marginRight: 8 }}>30 mins</Text>
                            <MaterialIcons name="chevron-right" size={24} color={colors.secondaryText} />
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem} onPress={() => Alert.alert("Difficulty", "Adjust the difficulty of AI-generated quizzes.")}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <MaterialIcons name="school" size={24} color={colors.secondary} style={{ marginRight: 12 }} />
                            <Text style={[styles.settingText, { color: colors.text }]}>Quiz Difficulty</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={{ color: colors.secondaryText, marginRight: 8 }}>Normal</Text>
                            <MaterialIcons name="chevron-right" size={24} color={colors.secondaryText} />
                        </View>
                    </TouchableOpacity>
                </View>

                {/* --- APP SETTINGS SECTION --- */}
                <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.card, marginTop: 20 }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>App Settings</Text>
                    
                    {/* Theme Toggle */}
                    <View style={styles.settingItem}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <MaterialIcons name={theme === 'dark' ? "light-mode" : "dark-mode"} size={24} color={colors.text} style={{ marginRight: 10 }} />
                            <Text style={[styles.settingText, { color: colors.text }]}>Dark Mode</Text>
                        </View>
                        <Switch
                            trackColor={{ false: colors.secondaryText, true: colors.primary }}
                            thumbColor={colors.card}
                            onValueChange={() => toggleTheme()}
                            value={theme === 'dark'}
                            style={{ transform: [{ scaleX: .9 }, { scaleY: .9 }] }}
                        />
                    </View>
                    
                    {/* Notification Settings (Expanded) */}
                    <View style={{ marginTop: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                            <MaterialIcons name="notifications" size={24} color={colors.text} style={{ marginRight: 10 }} />
                            <Text style={[styles.settingText, { color: colors.text, fontWeight: 'bold' }]}>Notifications</Text>
                        </View>

                        {/* Master Toggle */}
                        <View style={[styles.subSettingItem, { borderBottomColor: colors.borderLight }]}>
                            <Text style={[styles.subSettingText, { color: colors.text }]}>Enable Notifications</Text>
                            <Switch
                                trackColor={{ false: colors.secondaryText, true: colors.success }}
                                thumbColor={colors.card}
                                onValueChange={setNotificationsEnabled}
                                value={notificationsEnabled}
                            />
                        </View>

                        {/* Sub-toggles (Conditional) */}
                        {notificationsEnabled && (
                            <>
                                <View style={[styles.subSettingItem, { borderBottomColor: colors.borderLight }]}>
                                    <Text style={[styles.subSettingText, { color: colors.secondaryText }]}>Daily Study Reminders</Text>
                                    <Switch
                                        trackColor={{ false: colors.secondaryText, true: colors.primary }}
                                        thumbColor={colors.card}
                                        onValueChange={setStudyReminders}
                                        value={studyReminders}
                                        style={{ transform: [{ scaleX: .8 }, { scaleY: .8 }] }}
                                    />
                                </View>
                                <View style={[styles.subSettingItem, { borderBottomColor: 'transparent' }]}>
                                    <Text style={[styles.subSettingText, { color: colors.secondaryText }]}>New Card Alerts</Text>
                                    <Switch
                                        trackColor={{ false: colors.secondaryText, true: colors.primary }}
                                        thumbColor={colors.card}
                                        onValueChange={setNewCardAlerts}
                                        value={newCardAlerts}
                                        style={{ transform: [{ scaleX: .8 }, { scaleY: .8 }] }}
                                    />
                                </View>
                            </>
                        )}
                    </View>
                </View>

                {/* --- ACCOUNT ACTIONS --- */}
                <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.card, marginTop: 20 }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Account</Text>
                    
                    {/* Logout Button */}
                    <TouchableOpacity 
                        style={styles.actionButton} 
                        onPress={handleLogout}
                        disabled={loading}
                    >
                        <MaterialIcons name="logout" size={24} color={colors.danger} />
                        <Text style={[styles.actionButtonText, { color: colors.danger }]}>Sign Out</Text>
                    </TouchableOpacity>

                    {/* Delete Account (Placeholder for safety) */}
                    <TouchableOpacity 
                        style={styles.actionButton} 
                        onPress={() => Alert.alert("Account Deletion", "This action is permanent and requires separate password confirmation. Are you sure you want to proceed?")}
                        disabled={loading}
                    >
                        <MaterialIcons name="person-remove" size={24} color={colors.danger} />
                        <Text style={[styles.actionButtonText, { color: colors.danger }]}>Delete Account</Text>
                    </TouchableOpacity>
                </View>

                <View style={{ height: 50 }} />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: {
        flex: 1,
        padding: 20,
    },
    headerButtonText: {
        fontSize: 16,
        paddingHorizontal: 5,
    },

    // --- Sections & Inputs ---
    section: {
        borderRadius: 12,
        padding: 15,
        borderWidth: 1,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 15,
        borderBottomWidth: 1,
        paddingBottom: 8,
        // Theming will need borderBottomColor: colors.border if you pass it down
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 5,
        marginTop: 10,
    },
    input: {
        width: '100%',
        padding: 12,
        borderWidth: 1,
        borderRadius: 8,
        fontSize: 16,
        marginBottom: 10,
    },
    warningBox: {
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'red', // Fixed red for warning visibility
        marginBottom: 15,
        marginTop: 5,
    },
    warningText: {
        fontSize: 14,
        fontWeight: '500',
    },

    // --- Settings List ---
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f030', // Use a light transparent line
    },
    settingText: {
        flex: 1,
        fontSize: 16,
        fontWeight: '500',
    },
    subSettingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        paddingLeft: 34, // Indent to align with text above
        borderBottomWidth: 1,
    },
    subSettingText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '400',
    },

    // --- Actions ---
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f030', 
    },
    actionButtonText: {
        fontSize: 16,
        fontWeight: '600',
        marginLeft: 10,
    }
});