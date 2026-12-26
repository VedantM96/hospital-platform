/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0d6e6e',
        'primary-hover': '#0a5a5a',
        surface: '#ffffff',
        'surface-container': '#f4f6f6',
        'surface-container-low': '#eef1f1',
        'on-surface': '#1a1c1c',
        'on-surface-variant': '#5b6363',
        'outline-variant': '#d5dbdb',
        error: '#b3261e',
        'error-container': '#f9dedc',
        'on-error-container': '#8c1d18',
        warning: '#8a6d00',
        'warning-container': '#fdf0c8',
        'on-warning-container': '#6b5600',
        success: '#1e7a34',
        'success-container': '#e2f3e6',
        'on-success-container': '#14532d',
      },
    },
  },
  plugins: [],
}
