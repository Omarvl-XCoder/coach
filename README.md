# Coach — Entrenamiento y Nutrición Personal

Aplicación web personal (usuario único) construida con **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Recharts**, **Supabase (Postgres + Auth + RLS)**, **Google Gemini API (JSON validado con Zod)**, **Resend** y **Vercel Cron Jobs**.

## Funcionalidades
- **Acceso privado de usuario único:** Supabase Auth + validación estricta en `src/proxy.ts` (`ALLOWED_USER_EMAIL`) + Row Level Security (`auth.uid() = user_id`) en las 7 tablas.
- **Onboarding y cálculo en código:** Mifflin-St Jeor por factor de actividad, macros con fórmula y explicación de una línea, más importación del plan base real de FatSecret (3,144 kcal).
- **Rutina y pantalla «Hoy»:** Carga de rutina base del Excel (5 días) o generación con Gemini respetando equipo y lesiones, con registro rápido de series (`kg`, `lb`, `placas`, `discos`) mostrando tu última marca.
- **Menú semanal y lista del súper:** Generación con tus alimentos habituales, validación automática de ±5% en código (regenera si no cumple), modo preparación por lotes (≤ 3 días/semana) y lista interactiva agrupada por sección.
- **Check-in semanal, ajustes y progreso:** Comparación semanal y tendencia de 4 semanas, reglas automáticas en código (calorías, volumen -20%, ejercicio estancado), alertas médicas con pausa de cargas y gráficas Recharts.
- **Apple Salud y Fitness (AirPods Pro 3 / Apple Watch):** Pantalla `/actividad` con importación directa de `export.zip` / `export.xml` en el navegador (streaming sin subir datos médicos privados) y webhook `/api/health/ingest` para sincronización automática desde iPhone (**Health Auto Export** o **Atajos de iOS**). Incluye curva y zonas de frecuencia cardiaca, calorías activas, récords personales, rachas semanales y cruce con tus series del gimnasio.
- **Recordatorio semanal:** Ruta `/api/cron/weekly-checkin` protegida con `CRON_SECRET` ejecutada los domingos por Vercel Cron vía Resend.

## Configuración de Apple Salud / Fitness
1. Ejecuta la migración [supabase/migrations/20261211_health_workouts.sql](supabase/migrations/20261211_health_workouts.sql) en Supabase → SQL Editor.
2. *(Opcional, para sincronización automática desde el iPhone)* Agrega `HEALTH_INGEST_TOKEN` (un secreto de al menos 16 caracteres) en `.env.local` y en Vercel.
3. En la app, abre **Actividad** para importar tu `export.zip` de Apple Salud o copiar la URL del webhook (`/api/health/ingest`).

## Instalación local
1. Clona el repositorio e instala dependencias:
   ```bash
   npm install