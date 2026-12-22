-- Disposable local Supabase Storage integration fixture.
-- Applied only to the local stack created by this workflow; never to a hosted project.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE TABLE private.cover_migration_reservations (
  owner_id uuid NOT NULL,
  cover_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,cover_key)
);
ALTER TABLE private.cover_migration_reservations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON private.cover_migration_reservations TO authenticated;
GRANT SELECT ON private.cover_migration_reservations TO service_role;

CREATE TABLE private.cover_state_pointers (
  owner_id uuid NOT NULL,
  cover_key text NOT NULL,
  revision text NOT NULL,
  PRIMARY KEY(owner_id,cover_key)
);
ALTER TABLE private.cover_state_pointers ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON private.cover_state_pointers TO authenticated, service_role;
GRANT INSERT ON private.cover_state_pointers TO service_role;
CREATE POLICY cover_state_pointers_select_own
ON private.cover_state_pointers
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- Local mirror of the legacy library document table used by older clients.
CREATE TABLE public.shelf_docs (
  user_id uuid NOT NULL,
  path text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,path)
);
ALTER TABLE public.shelf_docs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shelf_docs TO authenticated;
GRANT SELECT ON public.shelf_docs TO service_role;
CREATE POLICY local_test_shelf_docs_own
ON public.shelf_docs
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE TABLE public.shelf_docs (
  user_id uuid NOT NULL,
  path text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,path)
);
ALTER TABLE public.shelf_docs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shelf_docs TO authenticated;
CREATE POLICY local_test_shelf_docs_owner_all
ON public.shelf_docs
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY cover_migration_reservations_select_own
ON private.cover_migration_reservations
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

CREATE POLICY cover_migration_reservations_insert_own
ON private.cover_migration_reservations
FOR INSERT TO authenticated
WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.reserve_cover_migration(p_cover_key text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL OR p_cover_key IS NULL OR p_cover_key = '' THEN
    RAISE EXCEPTION 'authenticated owner and cover key are required';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner::text || ':' || p_cover_key, 0)
  );

  IF EXISTS (
    SELECT 1 FROM private.cover_migration_reservations
    WHERE owner_id = v_owner AND cover_key = p_cover_key
  ) OR EXISTS (
    SELECT 1 FROM private.cover_state_pointers
    WHERE owner_id = v_owner AND cover_key = p_cover_key
  ) THEN
    RETURN false;
  END IF;

  INSERT INTO private.cover_migration_reservations(owner_id,cover_key)
  VALUES(v_owner,p_cover_key);
  RETURN true;
END;
$$;
GRANT EXECUTE ON FUNCTION public.reserve_cover_migration(text) TO authenticated;

-- Test-only service-role publication RPC: pointer insertion and reservation
-- release occur in one transaction while holding the same per-cover lock.
CREATE OR REPLACE FUNCTION public.publish_cover_pointer(p_owner uuid, p_cover_key text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $publish$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner::text || ':' || p_cover_key, 0)
  );
  IF NOT EXISTS (
    SELECT 1 FROM private.cover_migration_reservations
    WHERE owner_id=p_owner AND cover_key=p_cover_key
  ) THEN
    RAISE EXCEPTION 'cover migration reservation is required';
  END IF;
  INSERT INTO private.cover_state_pointers(owner_id,cover_key,revision)
  VALUES(p_owner,p_cover_key,pg_catalog.gen_random_uuid()::text);
  DELETE FROM private.cover_migration_reservations
  WHERE owner_id=p_owner AND cover_key=p_cover_key;
  RETURN true;
END;
$publish$;
GRANT EXECUTE ON FUNCTION public.publish_cover_pointer(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_legacy_cover_storage_write()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  old_owner uuid;
  old_key text;
  new_owner uuid;
  new_key text;
  old_lock bigint;
  new_lock bigint;
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.bucket_id = 'covers' THEN
    old_owner := pg_catalog.split_part(OLD.name,'/',1)::uuid;
    old_key := pg_catalog.split_part(OLD.name,'/',2);
    IF old_key = '' OR pg_catalog.split_part(OLD.name,'/',3) <> '' THEN
      RAISE EXCEPTION 'unexpected legacy cover object path';
    END IF;
    old_lock := pg_catalog.hashtextextended(old_owner::text || ':' || old_key,0);
  END IF;

  IF TG_OP IN ('INSERT','UPDATE') AND NEW.bucket_id = 'covers' THEN
    new_owner := pg_catalog.split_part(NEW.name,'/',1)::uuid;
    new_key := pg_catalog.split_part(NEW.name,'/',2);
    IF new_key = '' OR pg_catalog.split_part(NEW.name,'/',3) <> '' THEN
      RAISE EXCEPTION 'unexpected legacy cover object path';
    END IF;
    new_lock := pg_catalog.hashtextextended(new_owner::text || ':' || new_key,0);
  END IF;

  -- Lock both identities in deterministic order for rename/move operations.
  IF old_lock IS NOT NULL AND new_lock IS NOT NULL AND old_lock <> new_lock THEN
    IF old_lock < new_lock THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
    ELSE
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
    END IF;
  ELSIF old_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
  ELSIF new_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
  END IF;

  -- Separate statements after the locks are required for VOLATILE functions:
  -- each query obtains a fresh READ COMMITTED snapshot after any lock wait.
  IF old_owner IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=old_owner AND cover_key=old_key
    ) OR EXISTS (
      SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=old_owner AND cover_key=old_key
    )
  ) THEN
    RAISE EXCEPTION 'legacy cover path is reserved or versioned';
  END IF;

  IF new_owner IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=new_owner AND cover_key=new_key
    ) OR EXISTS (
      SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=new_owner AND cover_key=new_key
    )
  ) THEN
    RAISE EXCEPTION 'legacy cover path is reserved or versioned';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
GRANT EXECUTE ON FUNCTION public.guard_legacy_cover_storage_write() TO service_role;

CREATE OR REPLACE FUNCTION public.guard_legacy_cover_shelf_doc_write()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $
DECLARE
  old_owner uuid;
  old_key text;
  new_owner uuid;
  new_key text;
  old_lock bigint;
  new_lock bigint;
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.path LIKE 'cover/%' THEN
    old_owner := OLD.user_id;
    old_key := pg_catalog.split_part(OLD.path,'/',2);
    IF old_key = '' OR pg_catalog.split_part(OLD.path,'/',3) <> '' THEN
      RAISE EXCEPTION 'unexpected legacy shelf_docs cover path';
    END IF;
    old_lock := pg_catalog.hashtextextended(old_owner::text || ':' || old_key,0);
  END IF;

  IF TG_OP IN ('INSERT','UPDATE') AND NEW.path LIKE 'cover/%' THEN
    new_owner := NEW.user_id;
    new_key := pg_catalog.split_part(NEW.path,'/',2);
    IF new_key = '' OR pg_catalog.split_part(NEW.path,'/',3) <> '' THEN
      RAISE EXCEPTION 'unexpected legacy shelf_docs cover path';
    END IF;
    new_lock := pg_catalog.hashtextextended(new_owner::text || ':' || new_key,0);
  END IF;

  IF old_lock IS NOT NULL AND new_lock IS NOT NULL AND old_lock <> new_lock THEN
    IF old_lock < new_lock THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
    ELSE
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
    END IF;
  ELSIF old_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
  ELSIF new_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
  END IF;

  IF old_owner IS NOT NULL AND (
    EXISTS (SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=old_owner AND cover_key=old_key)
    OR EXISTS (SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=old_owner AND cover_key=old_key)
  ) THEN
    RAISE EXCEPTION 'legacy cover path is reserved or versioned';
  END IF;

  IF new_owner IS NOT NULL AND (
    EXISTS (SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=new_owner AND cover_key=new_key)
    OR EXISTS (SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=new_owner AND cover_key=new_key)
  ) THEN
    RAISE EXCEPTION 'legacy cover path is reserved or versioned';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$;
GRANT EXECUTE ON FUNCTION public.guard_legacy_cover_shelf_doc_write() TO authenticated;

CREATE TRIGGER manhwa_shelf_docs_cover_reservation_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.shelf_docs
FOR EACH ROW
EXECUTE FUNCTION public.guard_legacy_cover_shelf_doc_write();

CREATE OR REPLACE FUNCTION public.guard_legacy_cover_shelf_doc_write()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $
DECLARE
  old_owner uuid;
  old_key text;
  new_owner uuid;
  new_key text;
  old_lock bigint;
  new_lock bigint;
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.path LIKE 'cover/%' THEN
    old_owner := OLD.user_id;
    old_key := pg_catalog.substr(OLD.path,7);
    IF old_key = '' OR pg_catalog.strpos(old_key,'/') > 0 THEN
      RAISE EXCEPTION 'unexpected legacy shelf_docs cover path';
    END IF;
    old_lock := pg_catalog.hashtextextended(old_owner::text || ':' || old_key,0);
  END IF;

  IF TG_OP IN ('INSERT','UPDATE') AND NEW.path LIKE 'cover/%' THEN
    new_owner := NEW.user_id;
    new_key := pg_catalog.substr(NEW.path,7);
    IF new_key = '' OR pg_catalog.strpos(new_key,'/') > 0 THEN
      RAISE EXCEPTION 'unexpected legacy shelf_docs cover path';
    END IF;
    new_lock := pg_catalog.hashtextextended(new_owner::text || ':' || new_key,0);
  END IF;

  IF old_lock IS NOT NULL AND new_lock IS NOT NULL AND old_lock <> new_lock THEN
    IF old_lock < new_lock THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
    ELSE
      PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
      PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
    END IF;
  ELSIF old_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(old_lock);
  ELSIF new_lock IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(new_lock);
  END IF;

  IF old_owner IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=old_owner AND cover_key=old_key
    ) OR EXISTS (
      SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=old_owner AND cover_key=old_key
    )
  ) THEN
    RAISE EXCEPTION 'legacy shelf_docs cover path is reserved or versioned';
  END IF;

  IF new_owner IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM private.cover_migration_reservations
      WHERE owner_id=new_owner AND cover_key=new_key
    ) OR EXISTS (
      SELECT 1 FROM private.cover_state_pointers
      WHERE owner_id=new_owner AND cover_key=new_key
    )
  ) THEN
    RAISE EXCEPTION 'legacy shelf_docs cover path is reserved or versioned';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$;
GRANT EXECUTE ON FUNCTION public.guard_legacy_cover_shelf_doc_write() TO authenticated, service_role;

DROP TRIGGER IF EXISTS manhwa_shelf_legacy_cover_doc_guard ON public.shelf_docs;
CREATE CONSTRAINT TRIGGER manhwa_shelf_legacy_cover_doc_guard
AFTER INSERT OR UPDATE OR DELETE ON public.shelf_docs
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.guard_legacy_cover_shelf_doc_write();

-- Storage's canUpload() permission probes execute INSERT/UPSERT inside a
-- transaction that is deliberately rolled back. A BEFORE trigger would reject
-- the probe itself and would also prevent TUS session termination. Deferring
-- the guard until commit lets rolled-back probes pass, while a real metadata
-- write still acquires the shared advisory lock and is rejected at commit.
DROP TRIGGER IF EXISTS manhwa_shelf_cover_reservation_guard ON storage.objects;
CREATE CONSTRAINT TRIGGER manhwa_shelf_cover_reservation_guard
AFTER INSERT OR UPDATE OR DELETE ON storage.objects
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.guard_legacy_cover_storage_write();

CREATE POLICY local_test_own_covers_read
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'covers'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE POLICY local_test_own_covers_add
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'covers'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE POLICY local_test_own_covers_change
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'covers'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
)
WITH CHECK (
  bucket_id = 'covers'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE POLICY local_test_own_covers_remove
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'covers'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);
