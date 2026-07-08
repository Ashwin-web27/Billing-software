import { useContext } from 'react';
import { ThemeContext } from '../contexts/ThemeContext';

export const useAppTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useAppTheme must be used within an AppThemeProvider');
  }
  return context;
};
