-- Entrenamientos importados desde Apple Salud / Fitness (iPhone, Apple Watch, AirPods Pro 3)
-- Ejecuta este script en Supabase → SQL Editor.

create table if not exists public.health_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Identificador estable para no duplicar (UUID de Health Auto Export o hash tipo+inicio)
  external_id text not null,

  tipo text not null,               -- tipo normalizado: fuerza, caminata, carrera, hiit, ...
  tipo_original text,               -- HKWorkoutActivityType... o nombre recibido
  fecha date not null,              -- fecha local (USER_TIMEZONE)
  inicio timestamptz not null,
  fin timestamptz not null,
  duracion_seg integer not null check (duracion_seg >= 0),

  kcal_activas numeric(8, 1),
  kcal_basales numeric(8, 1),
  distancia_km numeric(8, 3),
  pasos integer,

  fc_promedio numeric(5, 1),
  fc_min numeric(5, 1),
  fc_max numeric(5, 1),
  -- Serie de frecuencia cardiaca reducida: [{ "t": segundos_desde_inicio, "bpm": 120 }]
  fc_muestras jsonb,

  fuente text,                      -- p. ej. "iPhone de Omar", "Fitness"
  origen text not null default 'xml' check (origen in ('xml', 'auto_export', 'atajo')),
  metadata jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, external_id)
);

create index if not exists health_workouts_user_fecha_idx
  on public.health_workouts (user_id, fecha desc);

create index if not exists health_workouts_user_tipo_idx
  on public.health_workouts (user_id, tipo, fecha desc);

alter table public.health_workouts enable row level security;

drop policy if exists "health_workouts_select_own" on public.health_workouts;
create policy "health_workouts_select_own" on public.health_workouts
  for select using (auth.uid() = user_id);

drop policy if exists "health_workouts_insert_own" on public.health_workouts;
create policy "health_workouts_insert_own" on public.health_workouts
  for insert with check (auth.uid() = user_id);

drop policy if exists "health_workouts_update_own" on public.health_workouts;
create policy "health_workouts_update_own" on public.health_workouts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "health_workouts_delete_own" on public.health_workouts;
create policy "health_workouts_delete_own" on public.health_workouts
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.health_workouts to authenticated, service_role;
notify pgrst, 'reload schema';
