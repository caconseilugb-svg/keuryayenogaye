/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'sans-serif'] },
      colors: {
        terracotta: {
          50: '#fdf8f6',
          100: '#f9ebe4',
          500: '#c86d51',
          600: '#b3573c',
          700: '#96452e',
        },
        karite: {
          50: '#f6f8f5',
          100: '#e8eee5',
          500: '#5c7c54',
          600: '#486341',
          700: '#394f34',
        },
        cacao: { 800: '#2d221e', 900: '#1f1613' },
      },
    },
  },
  plugins: [],
}
