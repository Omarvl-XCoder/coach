-- Tracker diario de actividad/biometría (AirPods Pro 3 hoy + Amazfit Active 3 vía Apple Salud mañana)
-- y Evaluaciones semanales con Gemini.
-- Ejecuta este script en Supabase → SQL Editor.

create table if not exists public.health_daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  fecha date not null,

  -- Actividad diaria (hoy AirPods Pro 3 / manual; mañana también Amazfit Active 3)
  kcal_entreno numeric(8, 1),
  kcal_activas_dia numeric(8, 1),
  minutos_entreno integer,
  pasos integer,
  fc_entreno_promedio numeric(5, 1),
  fc_entreno_max numeric(5, 1),

  -- Salud y recuperación (manual hoy / automático con Amazfit Active 3 → Zepp → Apple Salud)
  sueno_horas numeric(4, 2),
  sueno_score integer check (sueno_score is null or (sueno_score >= 0 and sueno_score <= 100)),
  sueno_profundo_min integer,
  sueno_rem_min integer,
  hrv_ms numeric(6, 1),
  fc_reposo numeric(5, 1),
  vo2_max numeric(5, 1),
  spo2_pct numeric(4, 1),
  readiness_score integer check (readiness_score is null or (readiness_score >= 0 and readiness_score <= 100)),

  fuente text,
  notas text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, fecha)
);

create index if not exists health_daily_metrics_user_fecha_idx
  on public.health_daily_metrics (user_id, fecha desc);

alter table public.health_daily_metrics enable row level security;

drop policy if exists "health_daily_metrics_select_own" on public.health_daily_metrics;
create policy "health_daily_metrics_select_own" on public.health_daily_metrics
  for select using (auth.uid() = user_id);

drop policy if exists "health_daily_metrics_insert_own" on public.health_daily_metrics;
create policy "health_daily_metrics_insert_own" on public.health_daily_metrics
  for insert with check (auth.uid() = user_id);

drop policy if exists "health_daily_metrics_update_own" on public.health_daily_metrics;
create policy "health_daily_metrics_update_own" on public.health_daily_metrics
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "health_daily_metrics_delete_own" on public.health_daily_metrics;
create policy "health_daily_metrics_delete_own" on public.health_daily_metrics
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.health_daily_metrics to authenticated, service_role;

-- Evaluaciones semanales generadas por Gemini cruzando entrenos, fuerza, comida, peso y recuperación
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semana date not null, -- lunes de la semana evaluada (YYYY-MM-DD)

  veredicto text not null check (veredicto in ('progresando', 'estable', 'fatiga', 'estancado')),
  score_semana integer not null check (score_semana >= 0 and score_semana <= 100),
  resumen_ejecutivo text not null,
  analisis_fuerza text not null,
  analisis_nutricion text not null,
  analisis_recuperacion text not null,

  recomendacion_calorias jsonb not null,
  recomendacion_entrenamiento jsonb not null,
  datos_snapshot jsonb not null,

  aplicado_calorias boolean not null default false,
  aplicado_rutina boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, semana)
);

create index if not exists weekly_reviews_user_semana_idx
  on public.weekly_reviews (user_id, semana desc);

alter table public.weekly_reviews enable row level security;

drop policy if exists "weekly_reviews_select_own" on public.weekly_reviews;
create policy "weekly_reviews_select_own" on public.weekly_reviews
  for select using (auth.uid() = user_id);

drop policy if exists "weekly_reviews_insert_own" on public.weekly_reviews;
create policy "weekly_reviews_insert_own" on public.weekly_reviews
  for insert with check (auth.uid() = user_id);

drop policy if exists "weekly_reviews_update_own" on public.weekly_reviews;
create policy "weekly_reviews_update_own" on public.weekly_reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "weekly_reviews_delete_own" on public.weekly_reviews;
create policy "weekly_reviews_delete_own" on public.weekly_reviews
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.weekly_reviews to authenticated, service_role;

notify pgrst, 'reload schema';
