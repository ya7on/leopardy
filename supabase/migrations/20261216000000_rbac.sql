CREATE EXTENSION IF NOT EXISTS pg_jsonschema WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TYPE private.app_role AS ENUM ('player');
CREATE TYPE private.app_permission AS ENUM ('game.play');

CREATE TABLE private.user_roles (
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role private.app_role NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE private.role_permissions (
  role private.app_role NOT NULL,
  permission private.app_permission NOT NULL,
  PRIMARY KEY (role, permission)
);

ALTER TABLE private.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.role_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.user_roles, private.role_permissions FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.sanitize_user_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  metadata_schema CONSTANT JSONB := '{
    "type": "object",
    "properties": {
      "username": {
        "type": "string",
        "minLength": 1,
        "maxLength": 24,
        "pattern": "^[\\p{L}\\p{Nd}_-]+(?: [\\p{L}\\p{Nd}_-]+)*$",
        "not": {"pattern": "[\\p{Default_Ignorable_Code_Point}\\p{Extended_Pictographic}]"}
      }
    },
    "required": ["username"],
    "additionalProperties": false
  }';
BEGIN
  SELECT COALESCE(jsonb_object_agg(key, NEW.raw_user_meta_data -> key), '{}'::JSONB)
  INTO NEW.raw_user_meta_data
  FROM jsonb_object_keys(metadata_schema -> 'properties') AS allowed(key)
  WHERE NEW.raw_user_meta_data ? key;

  IF NOT extensions.jsonb_matches_schema(metadata_schema::JSON, NEW.raw_user_meta_data) THEN
    RAISE EXCEPTION 'Invalid user metadata' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sanitize_user_metadata() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sanitize_user_metadata
BEFORE INSERT OR UPDATE OF raw_user_meta_data ON auth.users
FOR EACH ROW WHEN (NEW.deleted_at IS NULL)
EXECUTE FUNCTION private.sanitize_user_metadata();
