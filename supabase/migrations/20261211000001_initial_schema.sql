-- Comunitat Saturno: Esquema inicial en PostgreSQL (Supabase)
-- Migrat des de Google Sheets (Comunitat saturno veins i despeses)

-- 1. Esquema privat per a funcions d'autorització (no exposat a Data API)
CREATE SCHEMA IF NOT EXISTS private;

-- 2. Configuració global de la comunitat
CREATE TABLE IF NOT EXISTS public.comunitat_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Propietaris
CREATE TABLE IF NOT EXISTS public.propietaris (
  id BIGSERIAL PRIMARY KEY,
  pis TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL DEFAULT '',
  cognoms TEXT NOT NULL DEFAULT '',
  correu TEXT NOT NULL DEFAULT '',
  emails TEXT[] NOT NULL DEFAULT '{}',
  telefon TEXT NOT NULL DEFAULT '',
  rol TEXT NOT NULL DEFAULT 'Veí' CHECK (rol IN ('Veí', 'President', 'Secretari')),
  idioma TEXT NOT NULL DEFAULT 'ca' CHECK (idioma IN ('ca', 'es')),
  actiu BOOLEAN NOT NULL DEFAULT true,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_propietaris_auth_user_id ON public.propietaris(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_propietaris_emails ON public.propietaris USING GIN(emails);

-- 4. Residents
CREATE TABLE IF NOT EXISTS public.residents (
  id BIGSERIAL PRIMARY KEY,
  pis TEXT NOT NULL REFERENCES public.propietaris(pis) ON UPDATE CASCADE ON DELETE CASCADE,
  nom TEXT NOT NULL DEFAULT '',
  cognoms TEXT NOT NULL DEFAULT '',
  correu TEXT NOT NULL DEFAULT '',
  telefon TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_residents_pis ON public.residents(pis);

-- 5. Proveïdors històrics i Serveis configurats
CREATE TABLE IF NOT EXISTS public.proveidors (
  id BIGSERIAL PRIMARY KEY,
  servei TEXT NOT NULL,
  nom TEXT NOT NULL DEFAULT '',
  telefon TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  ordre INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.serveis_config (
  id BIGSERIAL PRIMARY KEY,
  seccio TEXT NOT NULL,
  clau TEXT NOT NULL,
  valor TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  ordre INT NOT NULL DEFAULT 0,
  UNIQUE (seccio, clau)
);

-- 6. Moviments bancaris
CREATE TABLE IF NOT EXISTS public.moviments_banc (
  id_hash TEXT PRIMARY KEY,
  data DATE NOT NULL,
  concepte TEXT NOT NULL,
  import NUMERIC(12,2) NOT NULL,
  saldo NUMERIC(12,2) NOT NULL DEFAULT 0,
  tipus TEXT NOT NULL CHECK (tipus IN ('Ingrés', 'Despesa')),
  categoria TEXT NOT NULL DEFAULT 'Altres',
  estat_conciliacio TEXT NOT NULL DEFAULT 'Pendent',
  referencia_pis_factura TEXT NOT NULL DEFAULT '',
  data_importacio TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_moviments_banc_data ON public.moviments_banc(data DESC);

-- 7. Quotes anuals (substitueix 'Ingresos XX')
CREATE TABLE IF NOT EXISTS public.quotes_anuals (
  id BIGSERIAL PRIMARY KEY,
  any_suffix TEXT NOT NULL,
  pis TEXT NOT NULL REFERENCES public.propietaris(pis) ON UPDATE CASCADE ON DELETE CASCADE,
  nom TEXT NOT NULL DEFAULT '',
  mes INT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  import_eur NUMERIC(10,2),
  valor_text TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (any_suffix, pis, mes)
);

CREATE INDEX IF NOT EXISTS idx_quotes_anuals_any ON public.quotes_anuals(any_suffix);

-- 8. Derrames i pagaments de derrames
CREATE TABLE IF NOT EXISTS public.derrames (
  id_derrama TEXT PRIMARY KEY,
  titol TEXT NOT NULL,
  descripcio TEXT NOT NULL DEFAULT '',
  any_num INT NOT NULL,
  import_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  import_per_pis NUMERIC(12,2) NOT NULL DEFAULT 0,
  data_limit DATE,
  estat TEXT NOT NULL DEFAULT 'Planificada',
  id_obra TEXT NOT NULL DEFAULT '',
  id_punt_acta TEXT NOT NULL DEFAULT '',
  data_creacio DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS public.derrames_pagaments (
  id BIGSERIAL PRIMARY KEY,
  id_derrama TEXT NOT NULL REFERENCES public.derrames(id_derrama) ON DELETE CASCADE,
  pis TEXT NOT NULL REFERENCES public.propietaris(pis) ON UPDATE CASCADE ON DELETE CASCADE,
  nom TEXT NOT NULL DEFAULT '',
  import_assignat NUMERIC(12,2) NOT NULL DEFAULT 0,
  import_pagat NUMERIC(12,2) NOT NULL DEFAULT 0,
  data_pagament DATE,
  estat TEXT NOT NULL DEFAULT 'Pendent',
  id_moviment_banc TEXT REFERENCES public.moviments_banc(id_hash) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE (id_derrama, pis)
);

CREATE INDEX IF NOT EXISTS idx_derrames_pagaments_derrama ON public.derrames_pagaments(id_derrama);

-- 9. Reformes i incidències
CREATE TABLE IF NOT EXISTS public.reformes_incidencies (
  id TEXT PRIMARY KEY,
  any_num INT,
  titol TEXT NOT NULL,
  descripcio TEXT NOT NULL DEFAULT '',
  proveidor TEXT NOT NULL DEFAULT '',
  pressupost_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  import_final_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  estat TEXT NOT NULL DEFAULT 'Pendent',
  enllac_drive TEXT NOT NULL DEFAULT '',
  data_actualitzacio DATE DEFAULT CURRENT_DATE
);

-- 10. Temes pendents
CREATE TABLE IF NOT EXISTS public.temes_pendents (
  id TEXT PRIMARY KEY,
  data_alta DATE DEFAULT CURRENT_DATE,
  titol TEXT NOT NULL,
  detall TEXT NOT NULL DEFAULT '',
  proposat_per TEXT NOT NULL DEFAULT '',
  estat TEXT NOT NULL DEFAULT 'Obert',
  prioritat TEXT NOT NULL DEFAULT 'Mitjana'
);

-- 11. Reunions i punts de reunió
CREATE TABLE IF NOT EXISTS public.reunions (
  id_reunio TEXT PRIMARY KEY,
  tipus TEXT NOT NULL DEFAULT 'Ordinària',
  data DATE NOT NULL,
  hora TEXT NOT NULL DEFAULT '19:00',
  lloc TEXT NOT NULL DEFAULT 'Comunitat Saturno',
  estat TEXT NOT NULL DEFAULT 'Esborrany',
  assistents TEXT NOT NULL DEFAULT '',
  doc_convocatoria_id TEXT NOT NULL DEFAULT '',
  doc_convocatoria_url TEXT NOT NULL DEFAULT '',
  doc_acta_id TEXT NOT NULL DEFAULT '',
  doc_acta_url TEXT NOT NULL DEFAULT '',
  observacions TEXT NOT NULL DEFAULT '',
  ordre INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.punts_reunio (
  id_punt TEXT PRIMARY KEY,
  id_reunio TEXT NOT NULL REFERENCES public.reunions(id_reunio) ON DELETE CASCADE,
  ordre INT NOT NULL DEFAULT 1,
  titol TEXT NOT NULL,
  descripcio TEXT NOT NULL DEFAULT '',
  origen_tema_id TEXT NOT NULL DEFAULT '',
  decisio_junta TEXT NOT NULL DEFAULT 'Pendent',
  detall_acord TEXT NOT NULL DEFAULT '',
  requereix_actuacio BOOLEAN NOT NULL DEFAULT false,
  estat_execucio TEXT NOT NULL DEFAULT 'N/A',
  responsable TEXT NOT NULL DEFAULT '',
  data_limit DATE,
  data_compliment DATE,
  id_actuacio_obra TEXT NOT NULL DEFAULT '',
  notes_seguiment TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_punts_reunio_reunio ON public.punts_reunio(id_reunio);

-- 12. Documents vinculats a Google Drive (només consulta)
CREATE TABLE IF NOT EXISTS public.actuacions_documents (
  id_relacio TEXT PRIMARY KEY,
  tipus_entitat TEXT NOT NULL,
  id_entitat TEXT NOT NULL,
  tipus_doc TEXT NOT NULL DEFAULT 'Altre',
  nom_doc TEXT NOT NULL,
  drive_file_id TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  id_moviment_banc TEXT REFERENCES public.moviments_banc(id_hash) ON DELETE SET NULL,
  data_alta DATE DEFAULT CURRENT_DATE,
  pujat_per TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_actuacions_docs_entitat ON public.actuacions_documents(tipus_entitat, id_entitat);

-- 13. Històric de pressupostos anuals ('Despeses 20', 'Despeses 21', 'Despeses 26')
CREATE TABLE IF NOT EXISTS public.pressupostos_anuals (
  id BIGSERIAL PRIMARY KEY,
  any_suffix TEXT NOT NULL,
  categoria TEXT NOT NULL,
  mes INT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  estimat_eur NUMERIC(12,2),
  real_eur NUMERIC(12,2),
  UNIQUE (any_suffix, categoria, mes)
);

-- =====================================================================
-- FUNCIONS D'AUTORITZACIÓ (SECURITY DEFINER en esquema privat)
-- =====================================================================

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

CREATE OR REPLACE FUNCTION private.is_community_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM private.current_owner_record());
$$;

CREATE OR REPLACE FUNCTION private.is_board_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.current_owner_record() r
    WHERE r.rol IN ('President', 'Secretari')
  );
$$;

CREATE OR REPLACE FUNCTION private.current_pis()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.pis FROM private.current_owner_record() r LIMIT 1;
$$;

-- RPC pública per comprovar si un correu pertany a un propietari actiu abans d'enviar OTP
CREATE OR REPLACE FUNCTION public.check_allowed_email(target_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.propietaris p
    WHERE p.actiu = true
      AND lower(trim(target_email)) = ANY(p.emails)
  );
$$;

-- Trigger per evitar que un veí no-junta s'autoassigni rol de President/Secretari o canviï de pis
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
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_propietari ON public.propietaris;
CREATE TRIGGER trg_protect_propietari
  BEFORE UPDATE ON public.propietaris
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_propietari_privileged_fields();

-- Permisos d'execució
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_owner_record() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_community_member() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_board_member() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_pis() TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_allowed_email(TEXT) TO anon, authenticated;

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) A TOTES LES TAULES
-- =====================================================================

ALTER TABLE public.comunitat_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.propietaris ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proveidors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.serveis_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moviments_banc ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes_anuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.derrames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.derrames_pagaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reformes_incidencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.temes_pendents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reunions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.punts_reunio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actuacions_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pressupostos_anuals ENABLE ROW LEVEL SECURITY;

-- Polítiques de lectura comunitària i escriptura Junta (patró uniforme)
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'comunitat_config', 'proveidors', 'serveis_config', 'moviments_banc',
    'quotes_anuals', 'derrames', 'derrames_pagaments', 'reformes_incidencies',
    'reunions', 'punts_reunio', 'actuacions_documents', 'pressupostos_anuals'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('CREATE POLICY "community_select_%1$s" ON public.%1$s FOR SELECT TO authenticated USING ((SELECT private.is_community_member()));', t);
    EXECUTE format('CREATE POLICY "board_insert_%1$s" ON public.%1$s FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_board_member()));', t);
    EXECUTE format('CREATE POLICY "board_update_%1$s" ON public.%1$s FOR UPDATE TO authenticated USING ((SELECT private.is_board_member())) WITH CHECK ((SELECT private.is_board_member()));', t);
    EXECUTE format('CREATE POLICY "board_delete_%1$s" ON public.%1$s FOR DELETE TO authenticated USING ((SELECT private.is_board_member()));', t);
  END LOOP;
END $$;

-- Propietaris: lectura comunitària, edició pròpia o Junta
CREATE POLICY "community_select_propietaris" ON public.propietaris
  FOR SELECT TO authenticated USING ((SELECT private.is_community_member()));
CREATE POLICY "self_or_board_update_propietaris" ON public.propietaris
  FOR UPDATE TO authenticated
  USING (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()))
  WITH CHECK (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()));
CREATE POLICY "board_insert_propietaris" ON public.propietaris
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_board_member()));
CREATE POLICY "board_delete_propietaris" ON public.propietaris
  FOR DELETE TO authenticated USING ((SELECT private.is_board_member()));

-- Residents: lectura comunitària, edició del propi pis o Junta
CREATE POLICY "community_select_residents" ON public.residents
  FOR SELECT TO authenticated USING ((SELECT private.is_community_member()));
CREATE POLICY "self_or_board_insert_residents" ON public.residents
  FOR INSERT TO authenticated
  WITH CHECK (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()));
CREATE POLICY "self_or_board_update_residents" ON public.residents
  FOR UPDATE TO authenticated
  USING (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()))
  WITH CHECK (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()));
CREATE POLICY "self_or_board_delete_residents" ON public.residents
  FOR DELETE TO authenticated
  USING (pis = (SELECT private.current_pis()) OR (SELECT private.is_board_member()));

-- Temes pendents: qualsevol veí pot proposar temes, només la Junta els modifica o esborra
CREATE POLICY "community_select_temes_pendents" ON public.temes_pendents
  FOR SELECT TO authenticated USING ((SELECT private.is_community_member()));
CREATE POLICY "community_insert_temes_pendents" ON public.temes_pendents
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_community_member()));
CREATE POLICY "board_update_temes_pendents" ON public.temes_pendents
  FOR UPDATE TO authenticated USING ((SELECT private.is_board_member())) WITH CHECK ((SELECT private.is_board_member()));
CREATE POLICY "board_delete_temes_pendents" ON public.temes_pendents
  FOR DELETE TO authenticated USING ((SELECT private.is_board_member()));
