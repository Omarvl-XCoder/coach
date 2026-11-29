# Coach — Entrenamiento y Nutrición Personal

Aplicación web personal (usuario único) construida con **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Recharts**, **Supabase (Postgres + Auth + RLS)**, **Google Gemini API (JSON validado con Zod)**, **Resend** y **Vercel Cron Jobs**.

## Funcionalidades
- **Acceso privado de usuario único:** Supabase Auth + validación estricta en `src/proxy.ts` (`ALLOWED_USER_EMAIL`) + Row Level Security (`auth.uid() = user_id`) en las 7 tablas.
- **Onboarding y cálculo en código:** Mifflin-St Jeor por factor de actividad, macros con fórmula y explicación de una línea, más importación del plan base real de FatSecret (3,144 kcal).
- **Rutina y pantalla «Hoy»:** Carga de rutina base del Excel (5 días) o generación con Gemini respetando equipo y lesiones, con registro rápido de series (`kg`, `lb`, `placas`, `discos`) mostrando tu última marca.
- **Menú semanal y lista del súper:** Generación con tus alimentos habituales, validación automática de ±5% en código (regenera si no cumple), modo preparación por lotes (≤ 3 días/semana) y lista interactiva agrupada por sección.
- **Check-in semanal, ajustes y progreso:** Comparación semanal y tendencia de 4 semanas, reglas automáticas en código (calorías, volumen -20%, ejercicio estancado), alertas médicas con pausa de cargas y gráficas Recharts.
- **Recordatorio semanal:** Ruta `/api/cron/weekly-checkin` protegida con `CRON_SECRET` ejecutada los domingos por Vercel Cron vía Resend.

## Instalación local
1. Clona el repositorio e instala dependencias:
   ```bash
   npm install