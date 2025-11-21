import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

interface DateTimePickerProps {
  label: string;
  date: Date;
  onChange: (newDate: Date) => void;
}

const PlatformDatePicker: React.FC<DateTimePickerProps> = ({ label, date, onChange }) => {
    
  // Helper to format Date object into YYYY-MM-DD string for HTML input
  const dateToHTMLString = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Handler to convert HTML string back to Date object
  const handleDateChange = (event: any) => {
    const dateString = event.target.value;
    if (dateString) {
        // Create a new Date object from the YYYY-MM-DD string
        const newDate = new Date(dateString); 
        // We set the time to noon (12:00:00) to avoid timezone issues when converting from a date-only string
        newDate.setHours(12, 0, 0, 0); 
        onChange(newDate);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      
      {/* ★ CRITICAL FIX: Use TextInput with type="date" for Web 
        This is an alias for the native HTML <input type="date">
      */}
      <View style={styles.inputContainer}>
        <TextInput
            style={styles.inputText}
            value={dateToHTMLString(date)}
            onChange={handleDateChange} 
            placeholder="Select date"
            keyboardType='default' // Required to enable the 'date' type override on web
            // The following prop triggers the HTML date picker:
            // @ts-ignore - This prop is specific to RN Web
            type="date"
            min={dateToHTMLString(new Date())}
        />
        <MaterialIcons name="calendar-today" size={20} color="#3498db" />
      </View>
    </View>
  );
};

 export default PlatformDatePicker;

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  label: { 
    fontSize: 16, 
    fontWeight: '500', 
    marginTop: 5, 
    marginBottom: 5, 
    color: '#34495e',
  },
  inputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bdc3c7',
    borderRadius: 8,
    padding: 10,
    // Fix alignment for HTML input type="date" on web
    height: 44, 
  },
  inputText: {
    flex: 1, // Allow text input to take most of the space
    fontSize: 16,
    color: '#34495e',
    padding: 0, // Ensure no padding issues inside the container
  },
});