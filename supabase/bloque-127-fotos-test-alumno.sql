-- Bloque 127 · El alumno sube las fotos de su test de movilidad articular
-- Bucket privado «planificacion», solo en su carpeta y con nombre «prueba-…» (el coach ya las ve todas; el alumno ya ve las suyas por el Bloque 40)
drop policy if exists "planificacion_alumno_sube_pruebas" on storage.objects;
create policy "planificacion_alumno_sube_pruebas" on storage.objects for insert to authenticated
  with check (bucket_id = 'planificacion' and (storage.foldername(name))[1] = auth.uid()::text and storage.filename(name) like 'prueba-%');
