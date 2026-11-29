-- Base de datos: NutritecBD (autenticación con Supabase Auth + columna contrasena opcional)

-- Limpiar tablas anteriores
DROP TABLE IF EXISTS public.bloqueo CASCADE;
DROP TABLE IF EXISTS public.disponibilidad CASCADE;
DROP TABLE IF EXISTS public.actividad CASCADE;
DROP TABLE IF EXISTS public.racha CASCADE;
DROP TABLE IF EXISTS public.notificacion CASCADE;
DROP TABLE IF EXISTS public.citas CASCADE;
DROP TABLE IF EXISTS public.alumno CASCADE;
DROP TABLE IF EXISTS public.nutriologo CASCADE;
DROP TABLE IF EXISTS public.admin CASCADE;

-- ADMIN
CREATE TABLE public.admin (
  id_admin uuid NOT NULL,
  nombre text NOT NULL,
  correo text NOT NULL UNIQUE,
  contrasena text,
  CONSTRAINT admin_pkey PRIMARY KEY (id_admin),
  CONSTRAINT admin_id_admin_fkey FOREIGN KEY (id_admin) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- NUTRIÓLOGO
CREATE TABLE public.nutriologo (
  id_nut uuid NOT NULL,
  nombre text NOT NULL,
  correo text NOT NULL UNIQUE,
  contrasena text,
  CONSTRAINT nutriologo_pkey PRIMARY KEY (id_nut),
  CONSTRAINT nutriologo_id_nut_fkey FOREIGN KEY (id_nut) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ALUMNO
CREATE TABLE public.alumno (
  no_control text NOT NULL,
  user_id uuid UNIQUE,
  nombre_completo text NOT NULL,
  correo_institucional text NOT NULL UNIQUE,
  contrasena text,
  CONSTRAINT alumno_pkey PRIMARY KEY (no_control),
  CONSTRAINT alumno_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- CITAS
CREATE TABLE public.citas (
  id_cita bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  no_control text NOT NULL,
  id_nut uuid NOT NULL,
  lugar text,
  fecha date NOT NULL,
  hora time without time zone NOT NULL,
  razon text,
  estado text NOT NULL DEFAULT 'programada',
  CONSTRAINT citas_pkey PRIMARY KEY (id_cita),
  CONSTRAINT citas_no_control_fkey FOREIGN KEY (no_control) REFERENCES public.alumno(no_control),
  CONSTRAINT citas_id_nut_fkey FOREIGN KEY (id_nut) REFERENCES public.nutriologo(id_nut)
);

-- NOTIFICACIONES
CREATE TABLE public.notificacion (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  user_id uuid NOT NULL,
  icon text,
  title text,
  text text,
  fecha timestamptz DEFAULT now(),
  leida boolean DEFAULT false,
  CONSTRAINT notificacion_pkey PRIMARY KEY (id),
  CONSTRAINT notificacion_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- RACHA
CREATE TABLE public.racha (
  user_id uuid NOT NULL,
  n integer NOT NULL DEFAULT 0,
  ult date,
  CONSTRAINT racha_pkey PRIMARY KEY (user_id),
  CONSTRAINT racha_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ACTIVIDAD (puntos)
CREATE TABLE public.actividad (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  user_id uuid,
  no_control text,
  usuario text,
  actividad text NOT NULL,
  puntos integer NOT NULL DEFAULT 0,
  fecha timestamptz DEFAULT now(),
  CONSTRAINT actividad_pkey PRIMARY KEY (id),
  CONSTRAINT actividad_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT actividad_no_control_fkey FOREIGN KEY (no_control) REFERENCES public.alumno(no_control) ON DELETE CASCADE
);

-- BLOQUEO
CREATE TABLE public.bloqueo (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_nut uuid NOT NULL,
  fecha date NOT NULL,
  hora time without time zone NOT NULL,
  CONSTRAINT bloqueo_pkey PRIMARY KEY (id),
  CONSTRAINT bloqueo_unique UNIQUE (id_nut, fecha, hora),
  CONSTRAINT bloqueo_id_nut_fkey FOREIGN KEY (id_nut) REFERENCES public.nutriologo(id_nut) ON DELETE CASCADE
);

-- DISPONIBILIDAD
CREATE TABLE public.disponibilidad (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_nut uuid NOT NULL,
  dia_semana integer NOT NULL,
  hora text NOT NULL,
  CONSTRAINT disponibilidad_pkey PRIMARY KEY (id),
  CONSTRAINT disponibilidad_unique UNIQUE (id_nut, dia_semana, hora),
  CONSTRAINT disponibilidad_id_nut_fkey FOREIGN KEY (id_nut) REFERENCES public.nutriologo(id_nut) ON DELETE CASCADE
);

-- RLS HABILITADO
ALTER TABLE public.admin ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutriologo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumno ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.racha ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actividad ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bloqueo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disponibilidad ENABLE ROW LEVEL SECURITY;

-- FUNCIONES HELPER
CREATE OR REPLACE FUNCTION public.es_admin() RETURNS boolean
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin WHERE id_admin = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.es_nutriologo() RETURNS boolean
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (SELECT 1 FROM public.nutriologo WHERE id_nut = auth.uid());
$$;

-- POLÍTICAS: ADMIN
CREATE POLICY "admin_todo_alumno" ON public.alumno FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_nutri" ON public.nutriologo FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_citas" ON public.citas FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_notif" ON public.notificacion FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_racha" ON public.racha FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_actividad" ON public.actividad FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_bloqueo" ON public.bloqueo FOR ALL USING (public.es_admin());
CREATE POLICY "admin_todo_dispo" ON public.disponibilidad FOR ALL USING (public.es_admin());
CREATE POLICY "admin_se_ve" ON public.admin FOR SELECT USING (id_admin = auth.uid());

-- POLÍTICAS: ALUMNO
CREATE POLICY "alumno_su_perfil" ON public.alumno FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "alumno_crea_perfil" ON public.alumno FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "alumno_actualiza_perfil" ON public.alumno FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "alumno_sus_citas" ON public.citas FOR SELECT USING (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid())
);
CREATE POLICY "alumno_crea_cita" ON public.citas FOR INSERT WITH CHECK (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid())
);
CREATE POLICY "alumno_cancela_cita" ON public.citas FOR UPDATE USING (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid())
) WITH CHECK (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid())
);
CREATE POLICY "alumno_sus_notif" ON public.notificacion FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "alumno_crea_notif" ON public.notificacion FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "alumno_actualiza_notif" ON public.notificacion FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "alumno_su_racha" ON public.racha FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "alumno_sus_actividades" ON public.actividad FOR SELECT USING (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid())
);
CREATE POLICY "alumno_crea_actividad" ON public.actividad FOR INSERT WITH CHECK (
  no_control IN (SELECT no_control FROM public.alumno WHERE user_id = auth.uid()) OR user_id = auth.uid()
);

-- POLÍTICAS: NUTRIÓLOGO
CREATE POLICY "nutri_su_perfil" ON public.nutriologo FOR SELECT USING (id_nut = auth.uid());
CREATE POLICY "nutri_sus_citas" ON public.citas FOR SELECT USING (id_nut = auth.uid());
CREATE POLICY "nutri_actualiza_cita" ON public.citas FOR UPDATE USING (id_nut = auth.uid()) WITH CHECK (id_nut = auth.uid());
CREATE POLICY "nutri_sus_bloqueos" ON public.bloqueo FOR ALL USING (id_nut = auth.uid()) WITH CHECK (id_nut = auth.uid());
CREATE POLICY "nutri_sus_dispo" ON public.disponibilidad FOR ALL USING (id_nut = auth.uid()) WITH CHECK (id_nut = auth.uid());

-- Ver nutriólogos (para agendar)
CREATE POLICY "ver_nutriologos" ON public.nutriologo FOR SELECT USING (auth.role() = 'authenticated');

-- PERMISOS PARA authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nutriologo TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alumno TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.citas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notificacion TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.racha TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.actividad TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bloqueo TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.disponibilidad TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;