-- Comunitat Saturno: Revocar execució anònima de RPCs SECURITY DEFINER
REVOKE ALL ON FUNCTION public.get_directori_veins() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_directori_veins() TO authenticated;

REVOKE ALL ON FUNCTION public.get_treasury_quotas_summary(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_treasury_quotas_summary(text) TO authenticated;
