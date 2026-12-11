-- Comunitat Saturno: Integritat d'insercions de veïns i format d'IDs (S1/S8)

-- 1. Trigger per forçar camps segurs quan un veí (no Junta) proposa un tema
CREATE OR REPLACE FUNCTION private.enforce_member_topic_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pis text;
  v_nom text;
BEGIN
  IF private.is_board_member() THEN
    RETURN NEW;
  END IF;

  SELECT p.pis, p.nom INTO v_pis, v_nom
  FROM public.propietaris p
  WHERE p.pis = private.current_pis()
  LIMIT 1;

  IF v_pis IS NULL THEN
    RAISE EXCEPTION 'COMMUNITY_MEMBER_REQUIRED';
  END IF;

  NEW.id           := 'T-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  NEW.proposat_per := v_pis || ' (' || COALESCE(v_nom, '') || ')';
  NEW.estat        := 'Obert';
  NEW.data_alta    := current_date;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_member_topic_insert ON public.temes_pendents;
CREATE TRIGGER trg_enforce_member_topic_insert
  BEFORE INSERT ON public.temes_pendents
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_member_topic_insert();

-- 2. Trigger per forçar id_relacio i pujat_per quan un veí (no Junta) adjunta un document
CREATE OR REPLACE FUNCTION private.enforce_member_doc_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pis text;
  v_nom text;
BEGIN
  IF private.is_board_member() THEN
    RETURN NEW;
  END IF;

  SELECT p.pis, p.nom INTO v_pis, v_nom
  FROM public.propietaris p
  WHERE p.pis = private.current_pis()
  LIMIT 1;

  IF v_pis IS NULL THEN
    RAISE EXCEPTION 'COMMUNITY_MEMBER_REQUIRED';
  END IF;

  NEW.id_relacio := 'DOC-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  NEW.pujat_per  := v_pis || ' (' || COALESCE(v_nom, '') || ')';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_member_doc_insert ON public.actuacions_documents;
CREATE TRIGGER trg_enforce_member_doc_insert
  BEFORE INSERT ON public.actuacions_documents
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_member_doc_insert();

-- 3. Restringir política d'inserció de documents per veïns a enllaços de Google Drive/Docs sobre temes existents
DROP POLICY IF EXISTS actuacions_documents_member_insert_topic ON public.actuacions_documents;
CREATE POLICY actuacions_documents_member_insert_topic
  ON public.actuacions_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_community_member())
    AND tipus_entitat = 'Tema_Pendent'
    AND url ~ '^https://(drive|docs)\.google\.com/'
    AND EXISTS (SELECT 1 FROM public.temes_pendents t WHERE t.id = id_entitat)
  );

-- 4. Defensa en profunditat: format segur per a claus primàries TEXT
ALTER TABLE public.temes_pendents
  DROP CONSTRAINT IF EXISTS temes_id_format,
  ADD CONSTRAINT temes_id_format CHECK (id ~ '^[A-Z]{1,4}-[0-9A-F]{6,12}$|^[0-9]+$');

ALTER TABLE public.reunions
  DROP CONSTRAINT IF EXISTS reunions_id_format,
  ADD CONSTRAINT reunions_id_format CHECK (id_reunio ~ '^REU-[0-9]{4}-[0-9A-F]{4,12}$');

ALTER TABLE public.punts_reunio
  DROP CONSTRAINT IF EXISTS punts_reunio_id_format,
  ADD CONSTRAINT punts_reunio_id_format CHECK (id_punt ~ '^P-[0-9A-F]{4,12}(-[0-9]+)?$');

ALTER TABLE public.derrames
  DROP CONSTRAINT IF EXISTS derrames_id_format,
  ADD CONSTRAINT derrames_id_format CHECK (id_derrama ~ '^DER-[0-9A-F]{6,12}$');

ALTER TABLE public.actuacions_documents
  DROP CONSTRAINT IF EXISTS actuacions_documents_id_format,
  ADD CONSTRAINT actuacions_documents_id_format CHECK (id_relacio ~ '^DOC-[0-9A-F]{4,12}$');
