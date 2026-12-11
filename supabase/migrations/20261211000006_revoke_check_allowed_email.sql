-- Comunitat Saturno: Eliminar RPC pública d'enumeració de correus (S5)
DROP FUNCTION IF EXISTS public.check_allowed_email(text);
