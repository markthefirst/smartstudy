import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Dimensions, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@react-navigation/native';

const { width } = Dimensions.get('window');

const slides = [
  {
    id: 1,
    title: 'Welcome to SmartStudy',
    description: 'Your AI-enhanced study companion for smarter learning at Kabarak University.',
    image: require('../assets/onboarding1.png'),
  },
  {
    id: 2,
    title: 'Organize Effortlessly',
    description: 'Keep your notes, flashcards, and study plans all in one place.',
    image: require('../assets/onboarding2.png'),
  },
  {
    id: 3,
    title: 'Achieve More',
    description: 'Track your progress and get personalized recommendations to improve your learning.',
    image: require('../assets/onboarding3.png'),
  },
];

export default function OnboardingScreen() {
  const [index, setIndex] = useState(0);
  const { colors } = useTheme();
  const router = useRouter();

  const nextSlide = () => {
    if (index < slides.length - 1) {
      setIndex(index + 1);
    } else {
      router.replace('/login');
    }
  };

  const skip = () => router.replace('/login');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Image source={slides[index].image} style={styles.image} resizeMode="contain" />

      <Text style={[styles.title, { color: colors.text }]}>{slides[index].title}</Text>
      <Text style={[styles.description, { color: colors.text }]}>{slides[index].description}</Text>

      <View style={styles.dotsContainer}>
        {slides.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              { backgroundColor: i === index ? colors.primary : '#ccc' },
            ]}
          />
        ))}
      </View>

      <View style={styles.buttonsContainer}>
        {index < slides.length - 1 ? (
          <>
            <TouchableOpacity onPress={skip} style={[styles.button, { backgroundColor: colors.border }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>Skip</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={nextSlide} style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={[styles.buttonText, { color: '#fff' }]}>Next</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity onPress={nextSlide} style={[styles.button, { backgroundColor: colors.primary, width: '80%' }]}>
            <Text style={[styles.buttonText, { color: '#fff' }]}>Get Started</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  image: {
    width: width * 0.8,
    height: 250,
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 15,
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.8,
    marginBottom: 25,
  },
  dotsContainer: {
    flexDirection: 'row',
    marginBottom: 30,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 5,
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '80%',
  },
  button: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
