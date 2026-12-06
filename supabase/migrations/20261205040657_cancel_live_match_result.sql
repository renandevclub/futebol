-- Add the cancelled state while preserving any existing status type/check.
DO $$
DECLARE
  v_status_attnum SMALLINT;
  v_status_type_oid OID;
  v_status_type_kind "char";
  v_type_schema TEXT;
  v_type_name TEXT;
  v_status_check RECORD;
BEGIN
  SELECT a.attnum, a.atttypid, t.typtype, n.nspname, t.typname
    INTO v_status_attnum, v_status_type_oid, v_status_type_kind, v_type_schema, v_type_name
  FROM pg_attribute AS a
  JOIN pg_type AS t ON t.oid = a.atttypid
  JOIN pg_namespace AS n ON n.oid = t.typnamespace
  WHERE a.attrelid = 'public.match_games'::regclass
    AND a.attname = 'status'
    AND NOT a.attisdropped;

  IF v_status_type_oid IS NULL THEN
    RAISE EXCEPTION 'public.match_games.status was not found';
  END IF;

  IF v_status_type_kind = 'e' THEN
    EXECUTE format(
      'ALTER TYPE %I.%I ADD VALUE IF NOT EXISTS %L',
      v_type_schema,
      v_type_name,
      'cancelled'
    );
  END IF;

  -- If status is guarded by a single-column CHECK, extend that same rule.
  FOR v_status_check IN
    SELECT conname, pg_get_expr(conbin, conrelid) AS expression
    FROM pg_constraint
    WHERE conrelid = 'public.match_games'::regclass
      AND contype = 'c'
      AND array_length(conkey, 1) = 1
      AND conkey[1] = v_status_attnum
  LOOP
    EXECUTE format(
      'ALTER TABLE public.match_games DROP CONSTRAINT %I',
      v_status_check.conname
    );
    EXECUTE format(
      'ALTER TABLE public.match_games ADD CONSTRAINT %I CHECK ((%s) OR status::text = %L)',
      v_status_check.conname,
      v_status_check.expression,
      'cancelled'
    );
  END LOOP;
END;
$$;

-- A cancelled confrontation must never carry a result into standings.
ALTER TABLE public.match_games
  DROP CONSTRAINT IF EXISTS match_games_cancelled_result_guard;

ALTER TABLE public.match_games
  ADD CONSTRAINT match_games_cancelled_result_guard
  CHECK (
    status::text <> 'cancelled'
    OR (
      winner_team IS NULL
      AND is_draw IS NOT TRUE
      AND timer_is_running IS NOT TRUE
      AND timer_started_at IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.enforce_match_game_cancellation_state()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status::text = 'cancelled' AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Cancelled match games cannot be changed';
  END IF;

  IF NEW.status::text = 'cancelled' THEN
    IF OLD.status::text = 'finished' THEN
      RAISE EXCEPTION 'Finished match games cannot be cancelled';
    END IF;

    NEW.winner_team := NULL;
    NEW.is_draw := FALSE;
    NEW.timer_is_running := FALSE;
    NEW.timer_started_at := NULL;
    NEW.ended_at := COALESCE(NEW.ended_at, now());
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_match_game_cancellation_state() FROM PUBLIC;

DROP TRIGGER IF EXISTS enforce_match_game_cancellation_state ON public.match_games;
CREATE TRIGGER enforce_match_game_cancellation_state
  BEFORE UPDATE ON public.match_games
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_match_game_cancellation_state();
