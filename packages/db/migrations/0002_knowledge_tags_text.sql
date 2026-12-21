-- array_to_string() is only STABLE in PostgreSQL, which generated columns reject.
-- This IMMUTABLE wrapper lets knowledge_articles.search_vector be a stored generated column.
CREATE OR REPLACE FUNCTION knowledge_tags_text(tags text[]) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT array_to_string(tags, ' ') $$;
