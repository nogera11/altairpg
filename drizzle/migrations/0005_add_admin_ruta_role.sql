ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'admin_ruta';

ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS created_by uuid;

CREATE INDEX IF NOT EXISTS idx_user_roles_created_by
  ON public.user_roles (created_by);