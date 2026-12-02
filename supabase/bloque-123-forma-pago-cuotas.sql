-- Bloque 123 · Forma de pago en las cuotas de alumnos (transferencia, Bizum, efectivo, tarjeta)
-- Pégalo en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez.
alter table public.pagos add column if not exists forma_pago text;
