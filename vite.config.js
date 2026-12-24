import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development, the Django server (npm run api, port 8000) answers these paths, so the site,
// the API and the admin panel share one address: http://localhost:5173
// Set API_PORT when the Django server runs on another port.
const django = `http://127.0.0.1:${process.env.API_PORT || 8000}`
const proxy = Object.fromEntries(['/api', '/media', '/manage', '/django-static'].map((p) => [p, { target: django, changeOrigin: false }]))

export default defineConfig({ plugins: [react()], server: { proxy }, preview: { proxy } })
