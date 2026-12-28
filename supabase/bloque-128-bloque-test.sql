-- Bloque 128 · Parte «Test» dentro de un entreno (el alumno rellena sus test físicos desde su entreno de hoy)
alter table public.bloques_sesion drop constraint if exists bloques_sesion_tipo_check;
alter table public.bloques_sesion add constraint bloques_sesion_tipo_check check (tipo in ('fuerza', 'cardio', 'movilidad', 'invisible', 'test'));
