-- QA-906 (Lead 43's ruling on #5556): each fact a score grid reads has its kind of answer (a number, whole and in a
-- range; yes or no; or one of the grid's own list), so the Assess sheet asks in that form and the server refuses any
-- other answer before it is stored. Nullable: a grid imported before this reads back unchanged (its hash too).

-- AlterTable
ALTER TABLE "score_ruleset" ADD COLUMN "fact_types" JSONB;

-- The import's FactType (api/src/library-score-grids.ts) in the database: an object of 1 to 200 fact keys, each an
-- object with a known value_type and only the keys the import allows.
CREATE FUNCTION score_fact_types_ok(w jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE k text; v jsonb; t text; n int := 0;
BEGIN
  IF w IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(w) <> 'object' THEN RETURN false; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(w) LOOP
    n := n + 1;
    IF k !~ '^[a-z][a-z0-9_.]{0,119}$' OR jsonb_typeof(v) <> 'object' THEN RETURN false; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_object_keys(v) x WHERE x NOT IN ('value_type', 'whole', 'min', 'max', 'allowed_values', 'source_ref')) THEN RETURN false; END IF;
    t := v ->> 'value_type';
    IF t IS NULL OR t NOT IN ('number', 'yes_no', 'single_choice') THEN RETURN false; END IF;
    IF (t = 'single_choice') <> (v ? 'allowed_values') THEN RETURN false; END IF;
    IF t <> 'number' AND (v ? 'whole' OR v ? 'min' OR v ? 'max') THEN RETURN false; END IF;
    IF v ? 'whole' AND v -> 'whole' <> 'true'::jsonb THEN RETURN false; END IF;
    IF v ? 'min' AND jsonb_typeof(v -> 'min') <> 'number' THEN RETURN false; END IF;
    IF v ? 'max' AND jsonb_typeof(v -> 'max') <> 'number' THEN RETURN false; END IF;
    IF v ? 'min' AND v ? 'max' AND (v ->> 'min')::numeric > (v ->> 'max')::numeric THEN RETURN false; END IF;
    IF v ? 'allowed_values' AND (jsonb_typeof(v -> 'allowed_values') <> 'array' OR jsonb_array_length(v -> 'allowed_values') NOT BETWEEN 1 AND 50
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(v -> 'allowed_values') e WHERE jsonb_typeof(e) <> 'string' OR (e #>> '{}') !~ '^[a-z][a-z0-9_]{0,59}$')) THEN RETURN false; END IF;
  END LOOP;
  RETURN n BETWEEN 1 AND 200;
EXCEPTION WHEN others THEN RETURN false;
END $fn$;
ALTER TABLE "score_ruleset" ADD CONSTRAINT "score_ruleset_fact_types_ok" CHECK (score_fact_types_ok("fact_types"));
