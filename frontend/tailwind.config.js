/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#287A3D',
          'green-dark': '#1F6130',
          'green-light': '#EAF5E8',
          earth: '#A66B3F',
          'earth-light': '#F6EFE8',
        },
        surface: {
          primary: '#FFFFFF',
          secondary: '#F8FAF6',
          border: '#E3E9E1',
        },
        ink: {
          primary: '#17221A',
          secondary: '#647067',
        },
        status: {
          warning: '#E5A11B',
          error: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(23, 34, 26, 0.06), 0 1px 3px rgba(23, 34, 26, 0.04)',
        card: '0 4px 20px -4px rgba(23, 34, 26, 0.08)',
      },
    },
  },
  plugins: [],
};
