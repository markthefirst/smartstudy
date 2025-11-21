// D:\New folder (3)\smartstudy-34abdd1f3f6fdb497c00559c31c7c6b0e28fe6c6\app\(tabs)\tasks\create.tsx

import DatePickerComponent from '@/components/DateTimePicker.entry';
import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import {
    addDoc,
    collection,
    serverTimestamp,
    Timestamp
} from 'firebase/firestore';
import React, { useCallback, useLayoutEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../../context/ThemeContext';


// --- Helper Component: Priority Button ---
const PriorityButton = ({ 
    priority, 
    currentPriority, 
    onPress, 
    colors 
}: { 
    priority: 'High' | 'Medium' | 'Low', 
    currentPriority: string, 
    onPress: (p: 'High' | 'Medium' | 'Low') => void,
    colors: ReturnType<typeof useTheme>['colors']
}) => {
    const isSelected = priority === currentPriority;
    
    let color;
    if (priority === 'High') color = colors.danger;
    else if (priority === 'Medium') color = '#f39c12';
    else color = '#2ecc71';

    return (
        <TouchableOpacity 
            style={[
                priorityStyles.button, 
                { borderColor: color, marginHorizontal: 5, },
                isSelected && { backgroundColor: color, borderWidth: 1.5 }
            ]} 
            onPress={() => onPress(priority)}
        >
            <Text style={[
                priorityStyles.text, 
                { color: isSelected ? '#ffffff' : color }
            ]}>
                {priority}
            </Text>
        </TouchableOpacity>
    );
};

// --- Helper Component: Category Chip ---
const CategoryChip = ({ 
    category, 
    isSelected, 
    onPress, 
    colors 
}: { 
    category: string, 
    isSelected: boolean, 
    onPress: (c: string) => void,
    colors: ReturnType<typeof useTheme>['colors']
}) => (
    <TouchableOpacity 
        style={[
            categoryStyles.chip, 
            { 
                borderColor: isSelected ? colors.primary : colors.border,
                backgroundColor: isSelected ? colors.primary : colors.card
            }
        ]} 
        onPress={() => onPress(category)}
    >
        <Text style={[
            categoryStyles.text, 
            { color: isSelected ? '#fff' : colors.text }
        ]}>
            {category}
        </Text>
    </TouchableOpacity>
);


// --- Main Screen Component ---
export default function CreateTaskScreen() {
    const { colors } = useTheme(); 
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [deadline, setDeadline] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)); 
    const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
    const [category, setCategory] = useState('');
    const [loading, setLoading] = useState(false);
    
    const user = FIREBASE_AUTH.currentUser; 
    const navigation = useNavigation();

    const categories = ['Homework', 'Study', 'Project', 'Exam', 'Reading', 'Other'];

    const handleCreateTask = useCallback(async () => {
        if (!user || !title.trim()) {
            Alert.alert("Required", "Task title is required.");
            return;
        }

        setLoading(true);

        try {
            const newTask = {
                userId: user.uid,
                title: title.trim(),
                description: description.trim(),
                priority: priority,
                category: category || 'Other',
                isCompleted: false,
                createdAt: serverTimestamp(), 
                dueDate: Timestamp.fromDate(deadline), 
            };

            const tasksRef = collection(FIREBASE_DB, 'tasks');
            await addDoc(tasksRef, newTask);

            router.back(); 

        } catch (error) {
            console.error("Error creating new task:", error);
            Alert.alert("Error", "Failed to create task. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [title, description, priority, category, deadline, user]); 

    
    // ★ CRITICAL FIX: Configure the header with a save button using useLayoutEffect
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: "Create Task",
            headerRight: () => (
                <TouchableOpacity 
                    onPress={handleCreateTask} 
                    disabled={loading || !title.trim()}
                    style={{ marginRight: 10 }}
                >
                    {loading ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                        <MaterialIcons 
                            name="done" 
                            size={28} 
                            color={loading || !title.trim() ? colors.secondaryText : colors.primary} 
                        />
                    )}
                </TouchableOpacity>
            ),
            headerLeft: () => (
                <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 10 }}>
                    <MaterialIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
            ),
        });
    }, [navigation, loading, title, colors, handleCreateTask]);


    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView style={styles.container}>

                <Text style={[styles.label, { color: colors.text }]}>Task Title *</Text>
                <TextInput
                    style={[
                        styles.input, 
                        { 
                            backgroundColor: colors.card, 
                            borderColor: colors.secondaryText,
                            color: colors.text
                        }
                    ]}
                    value={title}
                    onChangeText={setTitle}
                    placeholder="e.g., Finish Chapter 5 Summary"
                    placeholderTextColor={colors.secondaryText}
                    editable={!loading}
                />

                <Text style={[styles.label, { color: colors.text }]}>Description (Optional)</Text>
                <TextInput
                    style={[
                        styles.input,
                        styles.textArea,
                        { 
                            backgroundColor: colors.card, 
                            borderColor: colors.secondaryText,
                            color: colors.text
                        }
                    ]}
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Add details about the task..."
                    placeholderTextColor={colors.secondaryText}
                    multiline
                    numberOfLines={4}
                    editable={!loading}
                />

                {/* Date Picker Component */}
                <DatePickerComponent
                    label="Deadline"
                    date={deadline}
                    onChange={setDeadline}
                />

                <Text style={[styles.label, { color: colors.text }]}>Priority</Text>
                <View style={priorityStyles.container}>
                    <PriorityButton 
                        priority="High" 
                        currentPriority={priority} 
                        onPress={setPriority} 
                        colors={colors}
                    />
                    <PriorityButton 
                        priority="Medium" 
                        currentPriority={priority} 
                        onPress={setPriority} 
                        colors={colors}
                    />
                    <PriorityButton 
                        priority="Low" 
                        currentPriority={priority} 
                        onPress={setPriority} 
                        colors={colors}
                    />
                </View>

                <Text style={[styles.label, { color: colors.text }]}>Category</Text>
                <View style={categoryStyles.container}>
                    {categories.map((cat) => (
                        <CategoryChip
                            key={cat}
                            category={cat}
                            isSelected={category === cat}
                            onPress={setCategory}
                            colors={colors}
                        />
                    ))}
                </View>
                
                <View style={styles.spacer} />

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, },
    container: { flex: 1, padding: 20 },
    label: { fontSize: 16, fontWeight: '500', marginTop: 15, marginBottom: 5 },
    input: {
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        marginBottom: 10,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    spacer: {
        height: 30,
    }
});

const priorityStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    button: {
        flex: 1,
        padding: 10,
        borderRadius: 8,
        borderWidth: 1.5,
        alignItems: 'center',
        marginHorizontal: 5,
    },
    text: {
        fontWeight: 'bold',
        fontSize: 14,
    }
});

const categoryStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 20,
        gap: 8,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    text: {
        fontSize: 13,
        fontWeight: '600',
    }
});
