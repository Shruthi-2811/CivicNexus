/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        civic: {
          50: '#eef4fb',
          100: '#dce8f5',
          200: '#b9d0e9',
          300: '#8ab0d8',
          400: '#5488bd',
          500: '#2563A6',
          600: '#1d4f85',
          700: '#123B63',
          800: '#0e2d4b',
          900: '#0a2137',
        },
        leaf: {
          50: '#eaf6f1',
          100: '#d0ebe0',
          500: '#26966F',
          600: '#1e7a59',
          700: '#186146',
        },
        sun: {
          100: '#fdf1dc',
          500: '#E9A23B',
          600: '#c98424',
        },
        berry: {
          100: '#fbe3e2',
          500: '#D9534F',
          600: '#b8403c',
        },
      },
    },
  },
  plugins: [],
};
