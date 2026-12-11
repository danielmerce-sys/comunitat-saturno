-- Comunitat Saturno: Privacitat RGPD (S3) i inmutabilitat d'actes + auditoria (A1)

-- ============================================================================
-- 1. S3: Minimització de dades personals (cada veí veu només el seu pis; Junta tot)
-- ============================================================================

DROP POLICY IF EXISTS community_select_propietaris ON public.propietaris;
CREATE POLICY propietaris_select_own_or_board
  ON public.propietaris
  FOR SELECT
  TO authenticated
  USING (
    pis = (SELECT private.current_pis())
    OR (SELECT private.is_board_member())
  );

DROP POLICY IF EXISTS community_select_residents ON public.residents;
CREATE POLICY residents_select_own_or_board
  ON public.residents
  FOR SELECT
  TO authenticated
  USING (
    pis = (SELECT private.current_pis())
    OR (SELECT private.is_board_member())
  );

DROP POLICY IF EXISTS community_select_quotes_anuals ON public.quotes_anuals;
CREATE POLICY quotes_anuals_select_own_or_board
  ON public.quotes_anuals
  FOR SELECT
  TO authenticated
  USING (
    pis = (SELECT private.current_pis())
    OR (SELECT private.is_board_member())
  );

DROP POLICY IF EXISTS community_select_derrames_pagaments ON public.derrames_pagaments;
CREATE POLICY derrames_pagaments_select_own_or_board
  ON public.derrames_pagaments
  FOR SELECT
  TO authenticated
  USING (
    pis = (SELECT private.current_pis())
    OR (SELECT private.is_board_member())
  );

-- Perfil propi sense descarregar tota la taula de propietaris
CREATE OR REPLACE FUNCTION public.my_profile()
RETURNS SETOF public.propietaris
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT *
  FROM public.propietaris
  WHERE pis = private.current_pis()
    AND actiu = true
  LIMIT 1;
$$;

-- Directori de veïns sense correus ni telèfons per a ús comunitari
CREATE OR REPLACE FUNCTION public.get_directori_veins()
RETURNS TABLE(pis text, nom text, cognoms text, rol text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_community_member() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;
  RETURN QUERY
  SELECT p.pis, p.nom, p.cognoms, p.rol
  FROM public.propietaris p
  WHERE p.actiu = true
  ORDER BY p.id;
END;
$$;

-- Resum anònim de quotes (sense identificar pisos ni noms) per als KPIs de Tresoreria
CREATE OR REPLACE FUNCTION public.get_treasury_quotas_summary(p_year_suffix text)
RETURNS TABLE(total_collected numeric, paid_flats int, total_flats int, pending_quotas int)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_community_member() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  RETURN QUERY
  WITH active_owners AS (
    SELECT p.pis FROM public.propietaris p WHERE p.actiu = true
  ),
  flat_quarters AS (
    SELECT
      ao.pis,
      COALESCE(SUM(q.import_eur), 0) AS flat_total,
      (
        CASE WHEN EXISTS (SELECT 1 FROM public.quotes_anuals q WHERE q.pis = ao.pis AND q.any_suffix = p_year_suffix AND q.mes IN (1,2,3) AND (COALESCE(q.import_eur, 0) > 0 OR lower(COALESCE(q.valor_text, '')) = 'exempt')) THEN 1 ELSE 0 END +
        CASE WHEN EXISTS (SELECT 1 FROM public.quotes_anuals q WHERE q.pis = ao.pis AND q.any_suffix = p_year_suffix AND q.mes IN (4,5,6) AND (COALESCE(q.import_eur, 0) > 0 OR lower(COALESCE(q.valor_text, '')) = 'exempt')) THEN 1 ELSE 0 END +
        CASE WHEN EXISTS (SELECT 1 FROM public.quotes_anuals q WHERE q.pis = ao.pis AND q.any_suffix = p_year_suffix AND q.mes IN (7,8,9) AND (COALESCE(q.import_eur, 0) > 0 OR lower(COALESCE(q.valor_text, '')) = 'exempt')) THEN 1 ELSE 0 END +
        CASE WHEN EXISTS (SELECT 1 FROM public.quotes_anuals q WHERE q.pis = ao.pis AND q.any_suffix = p_year_suffix AND q.mes IN (10,11,12) AND (COALESCE(q.import_eur, 0) > 0 OR lower(COALESCE(q.valor_text, '')) = 'exempt')) THEN 1 ELSE 0 END
      )::int AS paid_q
    FROM active_owners ao
    LEFT JOIN public.quotes_anuals q
      ON q.pis = ao.pis AND q.any_suffix = p_year_suffix
    GROUP BY ao.pis
  )
  SELECT
    ROUND(COALESCE(SUM(fq.flat_total), 0), 2) AS total_collected,
    COUNT(*) FILTER (WHERE fq.paid_q = 4)::int AS paid_flats,
    COUNT(*)::int AS total_flats,
    COALESCE(SUM(4 - fq.paid_q), 0)::int AS pending_quotas
  FROM flat_quarters fq;
END;
$$;

-- ============================================================================
-- 2. A1: Taula d'auditoria (audit_log) i inmutabilitat d'actes aprovades
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor uuid DEFAULT auth.uid(),
  tbl text NOT NULL,
  op text NOT NULL,
  pk text,
  old jsonb,
  new jsonb
);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_board_read ON public.audit_log;
CREATE POLICY audit_board_read
  ON public.audit_log
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_board_member()));

CREATE INDEX IF NOT EXISTS idx_audit_log_at_desc ON public.audit_log(at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_tbl ON public.audit_log(tbl);

CREATE OR REPLACE FUNCTION private.record_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pk text;
  v_row jsonb;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_pk := COALESCE(
    v_row ->> 'id',
    v_row ->> 'id_reunio',
    v_row ->> 'id_punt',
    v_row ->> 'id_derrama',
    v_row ->> 'id_relacio',
    v_row ->> 'pis'
  );

  INSERT INTO public.audit_log (actor, tbl, op, pk, old, new)
  VALUES (
    auth.uid(),
    TG_TABLE_NAME,
    TG_OP,
    v_pk,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_reunions ON public.reunions;
CREATE TRIGGER trg_audit_reunions
  AFTER INSERT OR UPDATE OR DELETE ON public.reunions
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

DROP TRIGGER IF EXISTS trg_audit_punts_reunio ON public.punts_reunio;
CREATE TRIGGER trg_audit_punts_reunio
  AFTER INSERT OR UPDATE OR DELETE ON public.punts_reunio
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

DROP TRIGGER IF EXISTS trg_audit_derrames ON public.derrames;
CREATE TRIGGER trg_audit_derrames
  AFTER INSERT OR UPDATE OR DELETE ON public.derrames
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

DROP TRIGGER IF EXISTS trg_audit_derrames_pagaments ON public.derrames_pagaments;
CREATE TRIGGER trg_audit_derrames_pagaments
  AFTER INSERT OR UPDATE OR DELETE ON public.derrames_pagaments
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

DROP TRIGGER IF EXISTS trg_audit_quotes_anuals ON public.quotes_anuals;
CREATE TRIGGER trg_audit_quotes_anuals
  AFTER INSERT OR UPDATE OR DELETE ON public.quotes_anuals
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

DROP TRIGGER IF EXISTS trg_audit_propietaris ON public.propietaris;
CREATE TRIGGER trg_audit_propietaris
  AFTER INSERT OR UPDATE OR DELETE ON public.propietaris
  FOR EACH ROW EXECUTE FUNCTION private.record_audit_log();

-- Inmutabilitat dels acords quan l'acta està aprovada o tancada
CREATE OR REPLACE FUNCTION private.lock_approved_minutes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_estat text;
BEGIN
  SELECT r.estat INTO v_estat
  FROM public.reunions r
  WHERE r.id_reunio = COALESCE(NEW.id_reunio, OLD.id_reunio);

  IF v_estat IN ('Acta_Aprovada', 'Tancada') THEN
    IF TG_OP = 'DELETE'
      OR NEW.titol IS DISTINCT FROM OLD.titol
      OR NEW.descripcio IS DISTINCT FROM OLD.descripcio
      OR NEW.decisio_junta IS DISTINCT FROM OLD.decisio_junta
      OR NEW.detall_acord IS DISTINCT FROM OLD.detall_acord
      OR NEW.vots_favor IS DISTINCT FROM OLD.vots_favor
      OR NEW.vots_contra IS DISTINCT FROM OLD.vots_contra
      OR NEW.abstencions IS DISTINCT FROM OLD.abstencions
      OR NEW.ordre IS DISTINCT FROM OLD.ordre
    THEN
      RAISE EXCEPTION 'ACTA_LOCKED';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_minutes ON public.punts_reunio;
CREATE TRIGGER trg_lock_minutes
  BEFORE UPDATE OR DELETE ON public.punts_reunio
  FOR EACH ROW EXECUTE FUNCTION private.lock_approved_minutes();

CREATE OR REPLACE FUNCTION private.lock_approved_reunio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.estat IN ('Acta_Aprovada', 'Tancada') THEN
    IF TG_OP = 'DELETE'
      OR NEW.data IS DISTINCT FROM OLD.data
      OR NEW.tipus IS DISTINCT FROM OLD.tipus
      OR NEW.hora IS DISTINCT FROM OLD.hora
      OR NEW.lloc IS DISTINCT FROM OLD.lloc
      OR NEW.estat IS DISTINCT FROM OLD.estat
      OR NEW.assistents IS DISTINCT FROM OLD.assistents
      OR NEW.assistents_detall IS DISTINCT FROM OLD.assistents_detall
      OR NEW.doc_acta_id IS DISTINCT FROM OLD.doc_acta_id
      OR NEW.doc_acta_url IS DISTINCT FROM OLD.doc_acta_url
    THEN
      RAISE EXCEPTION 'ACTA_LOCKED';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_reunio ON public.reunions;
CREATE TRIGGER trg_lock_reunio
  BEFORE UPDATE OR DELETE ON public.reunions
  FOR EACH ROW EXECUTE FUNCTION private.lock_approved_reunio();
