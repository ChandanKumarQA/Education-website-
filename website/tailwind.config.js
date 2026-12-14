/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#129EAD',
          dark: '#0E8491',
          light: '#E6F6F8',
        },
        secondary: {
          DEFAULT: '#0D223F',
          light: '#16325C',
        },
        navy: {
          900: '#0D223F',
          700: '#16325C',
        },
        accent: '#E53935',
        surface: '#F5F7FA',
        card: '#FFFFFF',
        ink: {
          DEFAULT: '#252B36',
          muted: '#858B96',
        },
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(13, 34, 63, 0.06), 0 1px 4px -1px rgba(13, 34, 63, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(13, 34, 63, 0.1), 0 4px 10px -2px rgba(13, 34, 63, 0.05)',
      },
    },
  },
  plugins: [],
};
