/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1d4ed8', // blue-700 (Sesuai keputusan, Biru Sedang)
          hover: '#1e40af',   // blue-800
          dark: '#1e3a8a',    // blue-900
          deeper: '#172554',  // blue-950
        },
        "brand-red": {
          DEFAULT: '#F43F5E', // Rose 500 (Lebih modern dari red standar)
          hover: '#E11D48',
        },
        "brand-green": {
          DEFAULT: '#10B981', // emerald-500
          hover: '#059669', // emerald-600
        },
        "brand-amber": {
          DEFAULT: '#F59E0B', // amber-500
          hover: '#D97706', // amber-600
        },
        danger: {
          DEFAULT: '#F43F5E', 
          hover: '#E11D48',
        },
        success: {
          DEFAULT: '#10B981', 
          hover: '#059669', 
        },
        warning: {
          DEFAULT: '#F59E0B', 
          hover: '#D97706', 
        },
        background: '#F8FAFC', // Slate 50 (Lebih bersih)
        surface: {
          DEFAULT: '#F8FAFC',
          variant: '#F1F5F9',
          container: '#FFFFFF',
          "container-high": '#F1F5F9',
          "container-lowest": '#ffffff',
          "container-low": '#F8FAFC',
        },
        "on-surface": '#0F172A', // Slate 900
        "on-surface-variant": '#64748B', // Slate 500
        outline: {
          DEFAULT: '#CBD5E1', // Slate 300
          variant: '#E2E8F0', // Slate 200
        },
        "primary-fixed": "#DBEAFE",
        "on-primary-fixed": "#1E3A8A",
        "primary-container": "#2563EB",
        "on-primary-container": "#EFF6FF",
        "secondary-fixed": "#F1F5F9",
        "on-secondary-fixed": "#0F172A",
        "tertiary-fixed": "#FFF1F2",
        "on-tertiary-fixed": "#9F1239",
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'sans-serif'],
      },
      boxShadow: {
        'premium': '0 10px 30px -10px rgba(0, 0, 0, 0.05), 0 4px 10px -5px rgba(0, 0, 0, 0.02)',
        'premium-hover': '0 20px 40px -15px rgba(37, 99, 235, 0.1), 0 8px 20px -10px rgba(37, 99, 235, 0.05)',
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)',
      },
      spacing: {
        unit: '8px',
        gutter: '24px',
        "section-gap": '48px',
        "container-margin": '32px',
        "card-padding": '24px',
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
        full: '9999px',
      }
    },
  },
  plugins: [],
};
