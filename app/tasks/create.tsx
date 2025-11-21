import React, { useState, useLayoutEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext'; 
import DateTimePicker from '@react-native-community/datetimepicker';
import { FIREBASE_DB, FIREBASE_AUTH } from '@/constants/firebaseConfig';
import { collection, addDoc, Timestamp, serverTimestamp } from 'firebase/firestore'; 

type Priority = 'High' | 'Medium' | 'Low';

const getPriorityColor = (priority: Priority, colors: any): string => {
    switch (priority) {
        case 'High': return '#e74c3c';
        case 'Medium': return '#f39c12';
        case 'Low': return '#2ecc71';
        default: return colors.secondaryText;
    }
};

const TaskCreateScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [deadline, setDeadline] = useState<Date | null>(null);
    const [priority, setPriority] = useState<Priority>('Medium');
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [loading, setLoading] = useState(false);

    // --- Header Configuration ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: "Create New Task",
            headerBackTitleVisible: false,
        });
    }, [navigation]);

    // --- Date Picker Handlers ---
    const onDateChange = (event: any, selectedDate?: Date) => {
        setShowDatePicker(false);
        if (selectedDate) {
            setDeadline(selectedDate);
        }
    };

    const formatDate = (date: Date | null): string => {
        return date ? date.toLocaleDateString() : 'Set Deadline (Optional)';
    };

    // --- Submission Logic ---
    const addTask = async () => {
        if (!title.trim()) {
            Alert.alert("Missing Title", "Please enter a title for your task.");
            return;
        }

        const user = FIREBASE_AUTH.currentUser;
        if (!user) {
            Alert.alert("Authentication Error", "You must be logged in to create a task.");
            return;
        }

        setLoading(true);

        try {
            await addDoc(collection(FIREBASE_DB, 'tasks'), {
                userId: user.uid, 
                title: title.trim(),
                description: description.trim(),
                deadline: deadline ? Timestamp.fromDate(deadline) : null,
                priority: priority,
                isCompleted: false,
                createdAt: serverTimestamp(), 
            });

           
            Alert.alert("Success", "Task created successfully!");
            
            
            router.replace('/(tabs)/tasks'); 

        } catch (error) {
            console.error("Error adding document: ", error);
            Alert.alert("Error", "Failed to save the task. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.container}>
                
                {/* Task Title Input */}
                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.text }]}>Title *</Text>
                    <TextInput
                        style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                        placeholder="e.g., Finish Project Report"
                        placeholderTextColor={colors.secondaryText}
                        value={title}
                        onChangeText={setTitle}
                        editable={!loading}
                    />
                </View>

                {/* Description Input */}
                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.text }]}>Description</Text>
                    <TextInput
                        style={[styles.input, styles.multilineInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                        placeholder="Detailed notes, steps, or requirements..."
                        placeholderTextColor={colors.secondaryText}
                        value={description}
                        onChangeText={setDescription}
                        multiline
                        numberOfLines={4}
                        editable={!loading}
                    />
                </View>

                {/* Priority Selection */}
                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.text }]}>Priority</Text>
                    <View style={styles.priorityContainer}>
                        {(['High', 'Medium', 'Low'] as Priority[]).map((p) => (
                            <TouchableOpacity
                                key={p}
                                style={[
                                    styles.priorityButton,
                                    { backgroundColor: priority === p ? getPriorityColor(p, colors) : colors.card, borderColor: priority === p ? getPriorityColor(p, colors) : colors.border }
                                ]}
                                onPress={() => setPriority(p)}
                                disabled={loading}
                            >
                                <Text style={[styles.priorityButtonText, { color: priority === p ? '#fff' : colors.text }]}>{p}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Deadline Picker */}
                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.text }]}>Deadline</Text>
                    <TouchableOpacity 
                        style={[styles.deadlineButton, { borderColor: colors.border, backgroundColor: colors.card }]}
                        onPress={() => setShowDatePicker(true)}
                        disabled={loading}
                    >
                        <MaterialIcons 
                            name="calendar-today" 
                            size={20} 
                            color={colors.primary} 
                            style={styles.deadlineIcon} 
                        />
                        <Text style={[styles.deadlineText, { color: deadline ? colors.text : colors.secondaryText }]}>
                            {formatDate(deadline)}
                        </Text>
                        {deadline && (
                            <TouchableOpacity onPress={() => setDeadline(null)} style={styles.clearButton} disabled={loading}>
                                <MaterialIcons name="close" size={18} color={colors.danger} />
                            </TouchableOpacity>
                        )}
                    </TouchableOpacity>

                    {showDatePicker && (
                        <DateTimePicker
                            value={deadline || new Date()}
                            mode="date"
                            display="default"
                            onChange={onDateChange}
                            minimumDate={new Date()}
                        />
                    )}
                </View>
                
                {/* Save Button */}
                <TouchableOpacity
                    style={[styles.saveButton, { backgroundColor: colors.primary }]}
                    onPress={addTask}
                    disabled={loading || !title.trim()}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <Text style={styles.saveButtonText}>
                            Save Task
                        </Text>
                    )}
                </TouchableOpacity>

            </ScrollView>
        </SafeAreaView>
    );
};

export default TaskCreateScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    container: {
        padding: 20,
    },
    section: {
        marginBottom: 20,
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    input: {
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    multilineInput: {
        height: 100,
        textAlignVertical: 'top',
    },
    priorityContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 5,
    },
    priorityButton: {
        flex: 1,
        padding: 12,
        borderRadius: 8,
        borderWidth: 2,
        marginHorizontal: 4,
        alignItems: 'center',
    },
    priorityButtonText: {
        fontWeight: 'bold',
        fontSize: 14,
    },
    deadlineButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderWidth: 1,
        borderRadius: 8,
    },
    deadlineIcon: {
        marginRight: 10,
    },
    deadlineText: {
        flex: 1,
        fontSize: 16,
    },
    clearButton: {
        padding: 5,
    },
    saveButton: {
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 20,
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
});