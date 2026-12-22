-- Disposable-only probe. This file is applied after the HTTP tests, then
-- pg-delta must discover the trigger on managed storage.objects and its public function.
CREATE OR REPLACE FUNCTION public.manhwa_shelf_schema_capture_probe()
RETURNS trigger
LANGUAGE plpgsql
AS $probe$
BEGIN
  RETURN NEW;
END;
$probe$;

CREATE TRIGGER manhwa_shelf_schema_capture_probe
AFTER UPDATE ON storage.objects
FOR EACH ROW
EXECUTE FUNCTION public.manhwa_shelf_schema_capture_probe();
