# Coach — Entrenamiento y Nutrición Personal

Aplicación web personal (usuario único) construida con **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Recharts**, **Supabase (Postgres + Auth + RLS)**, **Google Gemini API (JSON validado con Zod)**, **Resend** y **Vercel Cron Jobs**.

## Funcionalidades
- **Acceso privado de usuario único:** Supabase Auth + validación estricta en `src/proxy.ts` (`ALLOWED_USER_EMAIL`) + Row Level Security (`auth.uid() = user_id`) en las 7 tablas.
- **Onboarding y cálculo en código:** Mifflin-St Jeor por factor de actividad, macros con fórmula y explicación de una línea, más importación del plan base real de FatSecret (3,144 kcal).
- **Rutina y pantalla «Hoy»:** Carga de rutina base del Excel (5 días) o generación con Gemini respetando equipo y lesiones, con registro rápido de series (`kg`, `lb`, `placas`, `discos`) mostrando tu última marca.
- **Menú semanal y lista del súper:** Generación con tus alimentos habituales, validación automática de ±5% en código (regenera si no cumple), modo preparación por lotes (≤ 3 días/semana) y lista interactiva agrupada por sección.
- **Check-in semanal, ajustes y progreso:** Comparación semanal y tendencia de 4 semanas, reglas automáticas en código (calorías, volumen -20%, ejercicio estancado), alertas médicas con pausa de cargas y gráficas Recharts.
- **Apple Salud y Fitness (AirPods Pro 3 + Amazfit Active 3 Ready):** Pantalla `/actividad` con tracker diario Lunes–Domingo (calorías de entreno, series del gym, comidas, peso y sueño), importación directa de `export.zip` / `export.xml` en streaming, webhook `/api/health/ingest` (compatible con Atajos de iOS, Health Auto Export y métricas biométricas de reloj como HRV, FC en reposo, VO2 max y fases de sueño), tabla de progresión de fuerza y **Evaluación semanal con Gemini** que propone ajustes concretos de calorías/macros y series aplicables en 1 toque.
- **Recordatorio semanal:** Ruta `/api/cron/weekly-checkin` protegida con `CRON_SECRET` ejecutada los domingos por Vercel Cron vía Resend.

## Configuración de Apple Salud / Fitness y Coach Intelligence
1. Ejecuta en Supabase → SQL Editor las migraciones:
   - [supabase/migrations/20261211_health_workouts.sql](supabase/migrations/20261211_health_workouts.sql)
   - [supabase/migrations/20261211_coach_intelligence.sql](supabase/migrations/20261211_coach_intelligence.sql)
2. *(Opcional, para sincronización automática desde el iPhone)* Agrega `HEALTH_INGEST_TOKEN` (un secreto de al menos 16 caracteres) en `.env.local` y en Vercel.
3. En la app, abre **Actividad** para registrar tus datos diarios, evaluar tu semana con Gemini, importar tu `export.zip` de Apple Salud o copiar la URL del webhook (`/api/health/ingest`).

## Instalación local
1. Clona el repositorio e instala dependencias:
   ```bash
   npm install