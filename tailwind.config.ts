import type { Config } from 'tailwindcss';
const config: Config = { content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { colors: { ink: '#101014', panel: '#19191f', muted: '#a1a1aa', accent: '#a78bfa' } } }, plugins: [] };
export default config;
