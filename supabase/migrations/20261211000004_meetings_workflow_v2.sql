-- Comunitat Saturno: Millora del flux de Propostes de temes, Convocatòries, Gestió de reunió i Actes

ALTER TABLE public.reunions
  ADD COLUMN IF NOT EXISTS convocatoria_versio INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS convocatoria_motiu_canvi TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS data_enviament_convocatoria TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS data_validacio_convocatoria TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assistents_detall JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.punts_reunio
  ADD COLUMN IF NOT EXISTS afegit_en_reunio BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS vots_favor INT,
  ADD COLUMN IF NOT EXISTS vots_contra INT,
  ADD COLUMN IF NOT EXISTS abstencions INT;

-- Backfill versió 1 per a convocatòries existents ja enviades o en acta
UPDATE public.reunions
SET convocatoria_versio = 1
WHERE convocatoria_versio = 0
  AND estat IN ('Convocada', 'Convocatoria_Validada', 'Acta_Esborrany', 'Acta_Aprovada', 'Tancada');

CREATE INDEX IF NOT EXISTS idx_reunions_data_desc ON public.reunions(data DESC);
CREATE INDEX IF NOT EXISTS idx_temes_pendents_estat ON public.temes_pendents(estat);

-- Permetre als veïns adjuntar documents a propostes de temes (Tema_Pendent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'actuacions_documents'
      AND policyname = 'actuacions_documents_member_insert_topic'
  ) THEN
    CREATE POLICY actuacions_documents_member_insert_topic
      ON public.actuacions_documents
      FOR INSERT
      TO authenticated
      WITH CHECK (
        private.is_community_member()
        AND tipus_entitat = 'Tema_Pendent'
      );
  END IF;
END $$;
