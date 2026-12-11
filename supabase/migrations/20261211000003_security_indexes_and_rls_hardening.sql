-- Comunitat Saturno: Enduriment de seguretat (RLS, triggers) i índexs de rendiment

-- 1. Índexs faltants en claus foranes i consultes freqüents
CREATE INDEX IF NOT EXISTS idx_actuacions_docs_moviment
  ON public.actuacions_documents(id_moviment_banc)
  WHERE id_moviment_banc IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_derrames_pagaments_moviment
  ON public.derrames_pagaments(id_moviment_banc)
  WHERE id_moviment_banc IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_derrames_pagaments_pis
  ON public.derrames_pagaments(pis);

CREATE INDEX IF NOT EXISTS idx_quotes_anuals_pis
  ON public.quotes_anuals(pis);

CREATE INDEX IF NOT EXISTS idx_reunions_ordre_data
  ON public.reunions(ordre ASC, data DESC);

CREATE INDEX IF NOT EXISTS idx_serveis_config_ordre
  ON public.serveis_config(ordre ASC, id ASC);

-- 2. Normalització automàtica de correus a minúscules en propietaris
CREATE OR REPLACE FUNCTION private.normalize_propietari_emails()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.correu := lower(trim(COALESCE(NEW.correu, '')));
  IF NEW.emails IS NOT NULL THEN
    NEW.emails := ARRAY(
      SELECT DISTINCT lower(trim(e))
      FROM unnest(NEW.emails) AS e
      WHERE trim(e) <> ''
    );
  ELSE
    NEW.emails := '{}';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_propietari_emails ON public.propietaris;
CREATE TRIGGER trg_normalize_propietari_emails
  BEFORE INSERT OR UPDATE ON public.propietaris
  FOR EACH ROW
  EXECUTE FUNCTION private.normalize_propietari_emails();

-- Normalitzar dades existents
UPDATE public.propietaris
SET correu = lower(trim(COALESCE(correu, ''))),
    emails = ARRAY(
      SELECT DISTINCT lower(trim(e))
      FROM unnest(COALESCE(emails, '{}')) AS e
      WHERE trim(e) <> ''
    );

-- 3. Reforçar protecció de camps privilegiats per a no-Junta
CREATE OR REPLACE FUNCTION private.protect_propietari_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_board_member() THEN
    NEW.rol := OLD.rol;
    NEW.pis := OLD.pis;
    NEW.actiu := OLD.actiu;
    NEW.correu := OLD.correu;
    NEW.emails := OLD.emails;
    -- Només permetre vincular auth_user_id si era NULL i coincideix amb auth.uid()
    IF OLD.auth_user_id IS NOT NULL THEN
      NEW.auth_user_id := OLD.auth_user_id;
    ELSIF NEW.auth_user_id IS NOT NULL AND NEW.auth_user_id <> auth.uid() THEN
      NEW.auth_user_id := OLD.auth_user_id;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 4. Comparació insensible a majúscules a current_owner_record
CREATE OR REPLACE FUNCTION private.current_owner_record()
RETURNS TABLE(pis TEXT, rol TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.pis, p.rol
  FROM public.propietaris p
  WHERE auth.uid() IS NOT NULL
    AND p.actiu = true
    AND (
      p.auth_user_id = auth.uid()
      OR lower(COALESCE(auth.jwt() ->> 'email', '')) = ANY(p.emails)
    )
  LIMIT 1;
$$;
