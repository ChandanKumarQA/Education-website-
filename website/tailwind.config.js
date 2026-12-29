/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4338CA',
          dark: '#3730A3',
          light: '#EEF2FF',
          soft: '#A5B4FC',
        },
        accent: {
          DEFAULT: '#0F766E',
          dark: '#115E59',
          light: '#CCFBF1',
          soft: '#5EEAD4',
        },
        secondary: {
          DEFAULT: '#0F172A',
          light: '#1E293B',
        },
        navy: {
          900: '#0F172A',
          700: '#1E293B',
        },
        success: '#15803D',
        warning: '#B45309',
        danger: '#B91C1C',
        surface: '#F8FAFC',
        card: '#FFFFFF',
        ink: {
          DEFAULT: '#0F172A',
          muted: '#475569',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(15, 23, 42, 0.06), 0 1px 4px -1px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};
