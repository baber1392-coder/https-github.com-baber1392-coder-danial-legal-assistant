-- Add separate raw/normalized OCR outputs and quality metadata.
ALTER TABLE public.case_documents
  ADD COLUMN IF NOT EXISTS raw_extracted_text text,
  ADD COLUMN IF NOT EXISTS normalized_extracted_text text,
  ADD COLUMN IF NOT EXISTS ocr_confidence numeric(5,2),
  ADD COLUMN IF NOT EXISTS extraction_engine text;

COMMENT ON COLUMN public.case_documents.raw_extracted_text IS 'Verbatim OCR/parser output before Persian normalization.';
COMMENT ON COLUMN public.case_documents.normalized_extracted_text IS 'Normalized OCR/parser text; extracted_text remains the compatibility field.';
COMMENT ON COLUMN public.case_documents.ocr_confidence IS 'Optional OCR confidence score on the engine-specific scale.';
COMMENT ON COLUMN public.case_documents.extraction_engine IS 'Parser/OCR engine identifier and version.';
