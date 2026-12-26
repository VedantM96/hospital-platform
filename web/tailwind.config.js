/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#132e2c',
        muted: '#48605e',
        pine: '#0b6157',
        'pine-dark': '#084c45',
        mist: '#eef6f4',
        line: '#d9e6e2',
        paper: '#f6f9f8',
        'flag-soft': '#fff8f6',
        'flag-line': '#f1d4cd',
        'flag-ink': '#a3332b',
        'warn-soft': '#fff2d8',
        'warn-ink': '#805100',
        'ok-soft': '#e9f5ef',
        'ok-ink': '#276044',
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
