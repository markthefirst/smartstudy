// D:\New folder (3)\smartstudy\app\tasks\[id].tsx
import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { deleteDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPE DEFINITIONS ---

// Reuse the TaskItem type definition
type TaskItem = {
    id: string;
    title: string;
    description?: string; // Adding description for the detail view
    deadline: Date | null;
    priority: 'High' | 'Medium' | 'Low';
    isCompleted: boolean;
};

// Type for the DetailRow component props
type DetailRowProps = {
    icon: keyof typeof MaterialIcons.glyphMap; 
    label: string;
    value: string;
    color: string;
};

// --- HELPER FUNCTIONS ---

const getPriorityColor = (priority: TaskItem['priority']): string => {
    switch (priority) {
        case 'High': return '#e74c3c';
        case 'Medium': return '#f39c12';
        case 'Low': return '#2ecc71';
        default: return '#7f8c8d';
    }
};

// --- COMPONENTS ---

// Helper Component for consistent layout
const DetailRow = ({ icon, label, value, color }: DetailRowProps) => {
    return (
        <View style={detailStyles.row}>
            <MaterialIcons name={icon} size={20} color={color} style={detailStyles.icon} />
            <Text style={[detailStyles.label, { color: '#888' }]}>{label}:</Text>
            <Text style={[detailStyles.value, { color: color }]}>{value}</Text>
        </View>
    );
};


// --- MAIN TASK DETAIL SCREEN COMPONENT ---

const TaskDetailScreen = () => {
    const { id } = useLocalSearchParams();
    const { colors } = useTheme();
    const navigation = useNavigation();

    const [task, setTask] = useState<TaskItem | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // --- Data Fetching ---
    useEffect(() => {
        if (!id || typeof id !== 'string') {
            setError("Invalid Task ID.");
            setLoading(false);
            return;
        }

        const fetchTask = async () => {
            try {
                const taskDocRef = doc(FIREBASE_DB, 'tasks', id);
                const docSnap = await getDoc(taskDocRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    
                    const firestoreDeadline = data.deadline?.toDate();
                    const isValidDate = firestoreDeadline instanceof Date && !isNaN(firestoreDeadline.getTime());

                    setTask({
                        id: docSnap.id,
                        title: data.title,
                        description: data.description || 'No description provided.',
                        deadline: isValidDate ? firestoreDeadline : null,
                        priority: data.priority,
                        isCompleted: data.isCompleted || false,
                    } as TaskItem);
                } else {
                    setError("Task not found.");
                }
            } catch (err) {
                console.error("Error fetching task details:", err);
                setError("Failed to load task details.");
            } finally {
                setLoading(false);
            }
        };

        fetchTask();
    }, [id]);

    // --- Toggle Completed Status ---
    const toggleCompleted = async () => {
        if (!task || typeof id !== 'string') return;
        
        try {
            const taskDocRef = doc(FIREBASE_DB, 'tasks', id);
            await updateDoc(taskDocRef, {
                isCompleted: !task.isCompleted,
            });
            
            // Update local state
            setTask(prev => prev ? { ...prev, isCompleted: !prev.isCompleted } : null);
        } catch (e) {
            Alert.alert("Error", "Failed to update task status.");
            console.error("Error updating task:", e);
        }
    };

    // --- Delete Functionality ---
    const deleteTask = async () => {
        Alert.alert(
            "Delete Task",
            "Are you sure you want to permanently delete this task?",
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            if (typeof id === 'string') {
                                await deleteDoc(doc(FIREBASE_DB, 'tasks', id));
                                router.replace('/tasks'); // Navigate back to the main list
                            }
                        } catch (e) {
                            Alert.alert("Error", "Failed to delete task.");
                            console.error("Error deleting task:", e);
                        }
                    },
                },
            ]
        );
    };

    // --- Header Configuration (Edit and Delete Buttons) ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: task ? task.title : "Task Details",
            headerRight: () => (
                <View style={styles.headerRightContainer}>
                    {/* EDIT BUTTON */}
                    <TouchableOpacity 
                        onPress={() => router.push(`/tasks/${id}/edit` as any)}
                        style={{ marginRight: 15 }}
                    >
                        <MaterialIcons name="edit" size={26} color={colors.primary} />
                    </TouchableOpacity>
                    
                    {/* DELETE BUTTON */}
                    <TouchableOpacity 
                        onPress={deleteTask}
                        style={{ marginRight: 15 }}
                    >
                        <MaterialIcons name="delete" size={26} color={colors.danger} />
                    </TouchableOpacity>
                </View>
            ),
        });
    }, [colors, navigation, task, id]);


    if (loading) {
        return (
            <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (error || !task) {
        return (
            <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.danger, fontSize: 16 }}>{error || "Task data is missing."}</Text>
            </SafeAreaView>
        );
    }
    
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.container}>
                
                <Text style={[styles.detailTitle, { color: colors.text }]}>{task.title}</Text>
                
                {/* Completed Checkbox */}
                <TouchableOpacity 
                    style={[styles.completedCheckbox, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={toggleCompleted}
                >
                    <MaterialIcons 
                        name={task.isCompleted ? "check-box" : "check-box-outline-blank"} 
                        size={28} 
                        color={task.isCompleted ? colors.success : colors.secondaryText} 
                    />
                    <Text style={[styles.completedText, { color: colors.text }]}>
                        {task.isCompleted ? "Completed" : "Mark as Completed"}
                    </Text>
                </TouchableOpacity>
                
                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <DetailRow 
                        icon="format-list-numbered" 
                        label="Priority" 
                        value={task.priority} 
                        color={getPriorityColor(task.priority)} 
                    />
                    <DetailRow 
                        icon="event" 
                        label="Deadline" 
                        value={task.deadline ? task.deadline.toLocaleDateString() : 'N/A'} 
                        color={colors.secondaryText} 
                    />
                    <DetailRow 
                        icon="check-circle" 
                        label="Status" 
                        value={task.isCompleted ? 'Completed' : 'Pending'} 
                        color={task.isCompleted ? '#2ecc71' : colors.warning} 
                    />
                </View>

                <View style={[styles.descriptionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.primary }]}>Description</Text>
                    <Text style={[styles.descriptionText, { color: colors.text }]}>{task.description}</Text>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
};


export default TaskDetailScreen;


// --- STYLING ---

const detailStyles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#ccc',
    },
    icon: {
        marginRight: 10,
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        minWidth: 80,
    },
    value: {
        fontSize: 16,
        flex: 1,
        textAlign: 'right',
    },
});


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
    detailTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 20,
    },
    completedCheckbox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 20,
    },
    completedText: {
        fontSize: 18,
        fontWeight: '600',
        marginLeft: 10,
    },
    infoCard: {
        borderRadius: 10,
        padding: 15,
        marginBottom: 20,
        borderWidth: StyleSheet.hairlineWidth,
    },
    descriptionCard: {
        borderRadius: 10,
        padding: 15,
        borderWidth: StyleSheet.hairlineWidth,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    descriptionText: {
        fontSize: 16,
        lineHeight: 24,
    },
    headerRightContainer: {
        flexDirection: 'row',
    }
});