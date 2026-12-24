-- Tambah kolom username dan display_username untuk plugin resmi Better Auth username
ALTER TABLE better_auth."user" ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE better_auth."user" ADD COLUMN IF NOT EXISTS display_username text;

-- Backfill username unik (huruf kecil, hanya [a-z0-9_.]) dari prefix email sebelum '@'
WITH normalized AS (
  SELECT
    id,
    created_at,
    NULLIF(
      regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9_.]', '_', 'g'),
      ''
    ) AS raw_uname
  FROM better_auth."user"
  WHERE username IS NULL OR btrim(username) = ''
),
padded AS (
  SELECT
    id,
    created_at,
    CASE
      WHEN raw_uname IS NULL THEN 'user_' || left(id, 6)
      WHEN length(raw_uname) < 3 THEN raw_uname || '_' || left(id, 3)
      ELSE left(raw_uname, 26)
    END AS base_uname
  FROM normalized
),
numbered AS (
  SELECT
    id,
    base_uname,
    row_number() OVER (PARTITION BY base_uname ORDER BY created_at, id) AS rn
  FROM padded
),
final_names AS (
  SELECT
    id,
    CASE
      WHEN rn = 1 THEN base_uname
      ELSE left(base_uname, 26) || '_' || rn::text
    END AS uname
  FROM numbered
)
UPDATE better_auth."user" u
SET
  username = f.uname,
  display_username = COALESCE(NULLIF(btrim(u.display_username), ''), f.uname)
FROM final_names f
WHERE u.id = f.id;

-- Pastikan unique constraint/index pada username
CREATE UNIQUE INDEX IF NOT EXISTS user_username_unique
  ON better_auth."user" (username)
  WHERE username IS NOT NULL;
