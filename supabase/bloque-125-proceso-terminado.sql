-- Bloque 125 · «🏁 Terminar proceso»: permite el estado «terminado» en el servicio del alumno.
-- estado_desde = último día del proceso · estado_hasta = domingo de esa semana (último día con acceso a la app).
-- Pégalo entero en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez.
alter table public.servicios drop constraint if exists servicios_estado_check;
alter table public.servicios add constraint servicios_estado_check check (estado in ('activo', 'pausado', 'regreso', 'terminado'));
