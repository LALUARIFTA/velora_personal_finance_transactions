export default {
  content: ['./index.html', './src/**/*.js'],
  theme: {
      extend: {
        fontFamily: {
          sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
          serif: ['Instrument Serif', 'Georgia', 'serif']
        },
        colors: {
          brand: {
            50: '#ECFDF5',
            100: '#D1FAE5',
            200: '#A7F3D0',
            300: '#6EE7B7',
            400: '#34D399',
            500: '#10B981',
            600: '#059669',
            700: '#047857',
            800: '#065F46',
            900: '#064E3B'
          },
          accent: {
            50: '#FFFBEB',
            100: '#FEF3C7',
            200: '#FDE68A',
            400: '#FBBF24',
            500: '#F59E0B',
            600: '#D97706'
          }
        },
        boxShadow: {
          'card': '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px rgba(15, 23, 42, 0.03)',
          'rail': '0 2px 12px rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(226, 232, 240, 0.8)',
          'brand-glow': '0 4px 14px -2px rgba(5, 150, 105, 0.38)',
          'float-bar': '0 12px 28px -6px rgba(5, 150, 105, 0.42), 0 4px 10px -2px rgba(15, 23, 42, 0.12)'
        }
      }
    }
};
