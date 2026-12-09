/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: '#F8FAFC',
          dark: '#10131A',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#191E29',
        },
        primary: {
          DEFAULT: '#635BFF',
          dark: '#8982FF',
        },
        foreground: {
          DEFAULT: '#172033',
          dark: '#F8FAFC',
        },
        muted: {
          DEFAULT: '#718096',
          dark: '#A1A1AA',
        },
        border: {
          DEFAULT: '#E5E7EB',
          dark: '#303746',
        },
      },
    },
  },
  plugins: [],
};
