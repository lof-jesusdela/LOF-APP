-- Bloque 126 · Sesiones presenciales que no gastan del bono (regalo o pagada aparte)
-- Pégalo en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez. No toca ningún dato existente.
-- no_gasta = null → cuenta en el bono (como siempre)
-- no_gasta = {"tipo":"regalo","motivo":"Llegué tarde"} o {"tipo":"pagada","importe":35,"forma":"Efectivo","pago_id":123}
alter table public.presenciales add column if not exists no_gasta jsonb;
