-- Centralitza les dades fiscals i generals de la comunitat a comunitat_config
INSERT INTO public.comunitat_config (key, value)
VALUES (
  'community_info',
  jsonb_build_object(
    'name', 'Comunitat Saturno',
    'address', 'Camí Nou, 14 · Caldes d''Estrac',
    'cif', 'H59118687',
    'iban', 'ES47 2100 0543 7902 0011 8898'
  )
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value || public.comunitat_config.value,
    updated_at = now();
