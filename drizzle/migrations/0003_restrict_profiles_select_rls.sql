DROP POLICY IF EXISTS "Ver perfiles" ON public.profiles;

CREATE POLICY "Ver propio perfil o admin"
ON public.profiles
FOR SELECT
TO authenticated
USING ((auth.uid() = id) OR public.has_role(auth.uid(), 'admin'::public.app_role));