/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Satu aksen: biru RSUD AMI. Warna lain hanya slate netral & status.
        aksen: {
          50: '#eff6fb',
          100: '#dcebf7',
          200: '#b9d7ef',
          300: '#8bbce2',
          400: '#559cd2',
          500: '#1170B3',
          600: '#0f66a3',
          700: '#0d5588',
          800: '#0c476f',
          900: '#0a3a5b',
          DEFAULT: '#1170B3',
        },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        cetak: ['Times New Roman', 'Times', 'serif'],
      },
      borderRadius: {
        // Skala kecil & konsisten: 8px untuk kontrol, 12px untuk kartu/modal.
        kontrol: '8px',
        kartu: '12px',
      },
      boxShadow: {
        kartu: '0 1px 2px 0 rgb(15 23 42 / 0.05)',
      },
    },
  },
  plugins: [],
}
