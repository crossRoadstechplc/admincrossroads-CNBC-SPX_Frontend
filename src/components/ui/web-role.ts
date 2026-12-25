import { Platform } from 'react-native';

/** Makes a real <p>, <blockquote> or <strong>. React Native's own types and platforms do not know these roles. */
export const webRole = (role: 'paragraph' | 'blockquote' | 'strong') => (Platform.OS === 'web' ? ({ role } as object) : null);
