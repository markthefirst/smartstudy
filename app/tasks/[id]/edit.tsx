// D:\New folder (3)\smartstudy\app\tasks\[id]\edit.tsx
import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react'; // Added useCallback
import { StyleSheet, Text, View, TextInput, ScrollView, TouchableOpacity, Alert, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation, router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/context/ThemeContext'; 
import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { doc, getDoc, updateDoc, Timestamp } from 'firebase/firestore';
// Removed format from date-fns as we are now using DatePickerComponent

// ★ IMPORT THE DATE PICKER COMPONENT
import DatePickerComponent from '../../../components/DateTimePicker.entry'; 

// --- Type Definitions ---
type Priority = 'High' | 'Medium' | 'Low';

const TaskEditScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { id } = useLocalSearchParams(); 

    // --- State for Form Inputs ---
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [priority, setPriority] = useState<Priority>('Medium');
    // ★ CRITICAL CHANGE: Use Date | null for deadline state
    const [deadline, setDeadline] = useState<Date | null>(null); 
    const [isCompleted, setIsCompleted] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [initialLoadError, setInitialLoadError] = useState<string | null>(null);

    // --- Helper Functions ---
    const getPriorityColor = (p: Priority): string => {
        switch (p) {
            case 'High': return '#e74c3c';
            case 'Medium': return '#f39c12';
            case 'Low': return '#2ecc71';
            default: return colors.secondaryText;
        }
    };

    // --- Data Fetching (runs ONCE on load) ---
    useEffect(() => {
        if (!id || typeof id !== 'string') {
            setInitialLoadError("Invalid Task ID for editing.");
            setLoading(false);
            return;
        }

        const fetchTask = async () => {
            try {
                const taskDocRef = doc(FIREBASE_DB, 'tasks', id);
                const docSnap = await getDoc(taskDocRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    
                    // Convert Firestore Timestamp to Date object
                    const firestoreDeadline = data.deadline?.toDate();
                    const isValidDate = firestoreDeadline instanceof Date && !isNaN(firestoreDeadline.getTime());

                    // Populate state with existing data
                    setTitle(data.title || '');
                    setDescription(data.description || '');
                    setPriority(data.priority as Priority || 'Medium');
                    setIsCompleted(data.isCompleted || false);
                    
                    // ★ CHANGE: Store the Date object directly in state
                    setDeadline(isValidDate ? firestoreDeadline : null);

                } else {
                    setInitialLoadError("Task not found.");
                }
            } catch (err) {
                console.error("Error fetching task for editing:", err);
                setInitialLoadError("Failed to load task data.");
            } finally {
                setLoading(false);
            }
        };

        fetchTask();
    }, [id]);

    // --- Form Submission (UPDATE) ---
    // Wrapped in useCallback for useLayoutEffect dependency
    const handleSaveTask = useCallback(async () => {
        if (!id || typeof id !== 'string') return;
        if (!title.trim()) {
            Alert.alert("Validation", "Task Title is required.");
            return;
        }

        setIsSaving(true);

        // ★ CHANGE: Convert Date state directly to Timestamp
        let deadlineTimestamp: Timestamp | null = null;
        if (deadline) {
            deadlineTimestamp = Timestamp.fromDate(deadline);
        }

        try {
            const taskDocRef = doc(FIREBASE_DB, 'tasks', id);
            
            const taskData = {
                title: title.trim(),
                description: description.trim(),
                priority: priority,
                // Use the Timestamp derived from the DatePicker
                deadline: deadlineTimestamp, 
                isCompleted: isCompleted,
                updatedAt: Timestamp.now(), // Track when it was last updated
            };

            await updateDoc(taskDocRef, taskData);

            Alert.alert("Success", "Task updated successfully!");
            router.back(); 
        } catch (error) {
            console.error("Error updating task:", error);
            Alert.alert("Error", "Failed to update the task.");
        } finally {
            setIsSaving(false);
        }
    }, [id, title, description, priority, deadline, isCompleted]); // Dependencies for useCallback

    // --- Header Save Button ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: `Edit: ${title || 'Loading...'}`,
            headerRight: () => (
                <TouchableOpacity 
                    onPress={handleSaveTask}
                    disabled={isSaving || loading || !title.trim()}
                    style={{ marginRight: 15 }}
                >
                    {isSaving ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                        <MaterialIcons 
                            name="save" 
                            size={26} 
                            color={isSaving || loading || !title.trim() ? colors.secondaryText : colors.primary} 
                        />
                    )}
                </TouchableOpacity>
            ),
        });
    }, [colors, navigation, title, isSaving, loading, handleSaveTask]);


    if (loading) {
        return (
            <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (initialLoadError) {
        return (
            <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.danger, fontSize: 16 }}>{initialLoadError}</Text>
            </SafeAreaView>
        );
    }
    
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.container}>
                
                {/* Task Title */}
                <Text style={[styles.label, { color: colors.text }]}>Title *</Text>
                <TextInput
                    style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="Enter task title"
                    placeholderTextColor={colors.secondaryText}
                    value={title}
                    onChangeText={setTitle}
                    maxLength={100}
                />

                {/* Status Toggle */}
                <Text style={[styles.label, { color: colors.text, marginTop: 20 }]}>Status</Text>
                <TouchableOpacity 
                    onPress={() => setIsCompleted(prev => !prev)}
                    style={[
                        styles.statusButton, 
                        { backgroundColor: isCompleted ? '#2ecc71' : colors.card, borderColor: colors.border }
                    ]}
                >
                    <MaterialIcons 
                        name={isCompleted ? "check-box" : "check-box-outline-blank"} 
                        size={24} 
                        color={isCompleted ? '#fff' : colors.primary} 
                    />
                    <Text style={[styles.statusText, { color: isCompleted ? '#fff' : colors.text }]}>
                        {isCompleted ? 'Completed' : 'Pending'}
                    </Text>
                </TouchableOpacity>


                {/* Priority Selection */}
                <Text style={[styles.label, { color: colors.text, marginTop: 20 }]}>Priority</Text>
                <View style={styles.priorityContainer}>
                    {(['High', 'Medium', 'Low'] as Priority[]).map(p => (
                        <TouchableOpacity
                            key={p}
                            style={[
                                styles.priorityButton,
                                { backgroundColor: priority === p ? getPriorityColor(p) : colors.card, borderColor: getPriorityColor(p) },
                                priority === p && styles.selectedPriorityButton
                            ]}
                            onPress={() => setPriority(p)}
                        >
                            <Text style={[styles.priorityText, { color: priority === p ? '#fff' : colors.text }]}>
                                {p}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* ★ CRITICAL CHANGE: Deadline Input now uses DatePickerComponent */}
                <DatePickerComponent
                    label="Deadline (Optional)"
                    // Pass current state, falling back to a dummy Date if null for the picker logic
                    date={deadline || new Date()} 
                    onChange={setDeadline}
                    // Since it's optional, you might want to implement a 'Clear' option in the DatePicker.entry itself, 
                    // but for now, passing null to setDeadline works if you modify DatePickerComponent to handle it.
                    // For simplicity here, we assume DatePickerComponent always returns a Date, 
                    // or allows the consumer to handle clearing. We keep it nullable in state.
                />

                {/* Description */}
                <Text style={[styles.label, { color: colors.text, marginTop: 20 }]}>Description</Text>
                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="Detailed description of the task (Optional)"
                    placeholderTextColor={colors.secondaryText}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    maxLength={500}
                />

            </ScrollView>
        </SafeAreaView>
    );
};

export default TaskEditScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    container: {
        padding: 20,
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
    textArea: {
        height: 120,
        textAlignVertical: 'top',
    },
    priorityContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 5,
        marginBottom: 20, // Added margin for spacing
    },
    priorityButton: {
        flex: 1,
        padding: 12,
        marginHorizontal: 5,
        borderRadius: 8,
        borderWidth: 2,
        alignItems: 'center',
    },
    selectedPriorityButton: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    priorityText: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    statusButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        alignSelf: 'flex-start', // Prevent button from stretching
    },
    statusText: {
        fontSize: 16,
        marginLeft: 10,
        fontWeight: '600',
    }
});