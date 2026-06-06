/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  // PrimeReact ships its own component styles; we use Tailwind for layout.
  corePlugins: { preflight: true },
  plugins: [],
};
