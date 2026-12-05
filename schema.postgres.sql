-- =====================================================================
--  ห้วงประภาคารมืด · ฐานข้อมูลระบบสกิล (PostgreSQL 13+)
--  12 ตารางหลัก: classes · skill_trees · skills · skill_prerequisites · skill_effects
--  skill_upgrade_levels · skill_modifiers · character_skills · character_skill_points
--  skill_loadouts · skill_reset_logs · skill_balance_versions
--  หมายเหตุ: ตัวละครในเกมระบุด้วยชื่อ (character_key) ตามระบบบัญชีเดิม ไม่มีตาราง characters ในชุดนี้
-- =====================================================================
BEGIN;

-- ---------- 12) เวอร์ชันสมดุลสกิล (สร้างก่อนเพราะตารางอื่นอ้างถึง) ----------
CREATE TABLE skill_balance_versions (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version      TEXT        NOT NULL UNIQUE,                 -- เช่น 1.0.0
  title        TEXT        NOT NULL,
  notes        TEXT,
  change_log   JSONB       NOT NULL DEFAULT '[]',           -- รายการแก้ไขตัวเลข [{skill, field, from, to}]
  snapshot     JSONB,                                       -- สำเนาค่าสกิลทั้งหมด ณ ตอนปล่อย (ย้อนกลับได้)
  is_active    BOOLEAN     NOT NULL DEFAULT FALSE,
  released_at  TIMESTAMPTZ,
  created_by   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_balance_one_active ON skill_balance_versions (is_active) WHERE is_active;  -- เปิดใช้ได้ทีละเวอร์ชัน

-- ---------- 1) อาชีพ ----------
CREATE TABLE classes (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code            TEXT    NOT NULL UNIQUE,                   -- novice / mage / ranger / knight
  name_th         TEXT    NOT NULL,
  color           TEXT,
  main_stat       TEXT    NOT NULL CHECK (main_stat IN ('str','dex','agi','int','vit')),
  base_weapon     TEXT,                                      -- staff / bow / sword / NULL
  parent_class_id BIGINT  REFERENCES classes(id) ON DELETE SET NULL,  -- อาชีพต้นทางที่เปลี่ยนมา
  unlock_level    INT     NOT NULL DEFAULT 1 CHECK (unlock_level >= 1),
  sort_order      INT     NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- ---------- 2) สายสกิล ----------
CREATE TABLE skill_trees (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id    BIGINT  NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  code        TEXT    NOT NULL,
  name_th     TEXT    NOT NULL,
  description TEXT,
  sort_order  INT     NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (class_id, code)
);

-- ---------- 3) สกิลทั้งหมด ----------
CREATE TABLE skills (
  id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tree_id              BIGINT  NOT NULL REFERENCES skill_trees(id) ON DELETE CASCADE,
  code                 TEXT    NOT NULL UNIQUE,              -- รหัสในเกม เช่น m1, k3 (สกิลสุ่ม: r_xxxx)
  name_th              TEXT    NOT NULL,
  description          TEXT,
  skill_type           TEXT    NOT NULL CHECK (skill_type IN ('melee','proj','multi','aoe','nova','buff','heal','dash')),
  element              TEXT    NOT NULL CHECK (element IN ('phys','fire','cold','bolt','arcane','holy','shadow','poison','wind','blood')),
  required_char_level  INT     NOT NULL DEFAULT 1 CHECK (required_char_level >= 1),
  max_level            INT     NOT NULL DEFAULT 10 CHECK (max_level BETWEEN 1 AND 50),
  mp_cost              NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (mp_cost >= 0),      -- ค่าเริ่มต้น (ระดับ 1)
  cooldown_s           NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cooldown_s >= 0),
  cast_time_s          NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (cast_time_s >= 0),  -- เวลาร่ายก่อนลด DEX
  radius_px            INT,                                  -- รัศมี (aoe / nova)
  tier                 INT     NOT NULL DEFAULT 1,           -- แถวในแผนผังสายสกิล
  sort_order           INT     NOT NULL DEFAULT 0,
  is_random            BOOLEAN NOT NULL DEFAULT FALSE,       -- สกิลสุ่มที่เกมสร้างให้ตัวละคร
  owner_character_key  TEXT,                                 -- เจ้าของสกิลสุ่ม (NULL = สกิลของระบบ)
  balance_version_id   BIGINT  REFERENCES skill_balance_versions(id) ON DELETE SET NULL,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (is_random OR owner_character_key IS NULL)
);
CREATE INDEX ix_skills_tree ON skills (tree_id, tier, sort_order);
CREATE INDEX ix_skills_owner ON skills (owner_character_key) WHERE owner_character_key IS NOT NULL;

-- ---------- 4) เงื่อนไขสกิลก่อนหน้า ----------
CREATE TABLE skill_prerequisites (
  skill_id           BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  required_skill_id  BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  required_level     INT    NOT NULL DEFAULT 1 CHECK (required_level >= 1),
  PRIMARY KEY (skill_id, required_skill_id),
  CHECK (skill_id <> required_skill_id)                      -- ห้ามอ้างตัวเอง (วงจรอ้อมให้ตรวจที่แอป)
);
CREATE INDEX ix_prereq_required ON skill_prerequisites (required_skill_id);

-- ---------- 5) ผลของสกิล ----------
CREATE TABLE skill_effects (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  skill_id         BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  effect_order     INT    NOT NULL DEFAULT 1,
  effect_type      TEXT   NOT NULL CHECK (effect_type IN ('damage','heal_percent_max_hp','buff_stat','debuff_slow','dot','dash_move')),
  target           TEXT   NOT NULL DEFAULT 'enemy' CHECK (target IN ('self','enemy','area','ally')),
  stat_key         TEXT,                                     -- สำหรับ buff_stat: def, atkP, speed, crit ...
  element          TEXT,
  base_value       NUMERIC(10,3) NOT NULL DEFAULT 0,         -- ค่าที่ระดับ 1 (ตัวคูณดาเมจ / % HP / ค่าบัฟ)
  value_per_level  NUMERIC(10,3) NOT NULL DEFAULT 0,         -- เพิ่มต่อระดับ
  duration_s       NUMERIC(8,2),
  hits             INT    NOT NULL DEFAULT 1 CHECK (hits >= 1),
  params           JSONB  NOT NULL DEFAULT '{}',
  UNIQUE (skill_id, effect_order)
);

-- ---------- 6) ค่าสกิลแต่ละระดับ ----------
CREATE TABLE skill_upgrade_levels (
  skill_id             BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level                INT    NOT NULL CHECK (level >= 1),
  point_cost           INT    NOT NULL DEFAULT 1 CHECK (point_cost >= 0),
  required_char_level  INT    NOT NULL DEFAULT 1 CHECK (required_char_level >= 1),
  mp_cost              NUMERIC(8,2) NOT NULL DEFAULT 0,
  cooldown_s           NUMERIC(8,2) NOT NULL DEFAULT 0,
  cast_time_s          NUMERIC(6,2) NOT NULL DEFAULT 0,
  power_multiplier     NUMERIC(10,3),                        -- ตัวคูณดาเมจต่อโดน (สกิลโจมตี)
  heal_percent         NUMERIC(8,4),                         -- สัดส่วน HP สูงสุดที่ฟื้น (สกิลฮีล)
  duration_s           NUMERIC(8,2),                         -- สกิลบัฟ
  buff_values          JSONB  NOT NULL DEFAULT '{}',         -- {"def":40} ค่าบัฟรวมที่ระดับนี้
  extra                JSONB  NOT NULL DEFAULT '{}',
  balance_version_id   BIGINT REFERENCES skill_balance_versions(id) ON DELETE SET NULL,
  PRIMARY KEY (skill_id, level)
);

-- ---------- 7) ความสามารถเสริม ----------
CREATE TABLE skill_modifiers (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  skill_id            BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  code                TEXT   NOT NULL,                       -- slow / pierce / multi_hit / projectile_count / dot
  name_th             TEXT   NOT NULL,
  modifier_type       TEXT   NOT NULL CHECK (modifier_type IN ('slow','pierce','multi_hit','projectile_count','dot','radius','cooldown_reduction','mp_reduction')),
  value               NUMERIC(10,3) NOT NULL DEFAULT 0,
  unlock_skill_level  INT    NOT NULL DEFAULT 1 CHECK (unlock_skill_level >= 1),   -- ปลดเมื่อสกิลถึงระดับนี้
  point_cost          INT    NOT NULL DEFAULT 0 CHECK (point_cost >= 0),
  params              JSONB  NOT NULL DEFAULT '{}',
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (skill_id, code)
);

-- ---------- 8) สกิลที่ตัวละครเรียนแล้ว ----------
CREATE TABLE character_skills (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_key     TEXT   NOT NULL,
  skill_id          BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level             INT    NOT NULL DEFAULT 1 CHECK (level >= 1),     -- ไม่เกิน skills.max_level (ตรวจที่แอป/ทริกเกอร์)
  hotbar_slot       INT    CHECK (hotbar_slot BETWEEN 0 AND 5),
  learned_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_upgraded_at  TIMESTAMPTZ,
  UNIQUE (character_key, skill_id)
);
CREATE UNIQUE INDEX uq_char_hotbar_slot ON character_skills (character_key, hotbar_slot) WHERE hotbar_slot IS NOT NULL;
CREATE INDEX ix_char_skills_char ON character_skills (character_key);

-- ---------- 9) ประวัติคะแนนสกิล (บัญชีแยกประเภท: + ได้รับ / - ใช้) ----------
CREATE TABLE character_skill_points (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_key  TEXT   NOT NULL,
  delta          INT    NOT NULL CHECK (delta <> 0),
  reason         TEXT   NOT NULL CHECK (reason IN ('level_up','quest_reward','learn_skill','upgrade_skill','reset_refund','admin_adjust')),
  skill_id       BIGINT REFERENCES skills(id) ON DELETE SET NULL,
  balance_after  INT    NOT NULL CHECK (balance_after >= 0),
  source_ref     TEXT,                                       -- เช่น รหัสเควส / เลเวลที่ได้
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_skill_points_char ON character_skill_points (character_key, id DESC);

-- ---------- 10) ชุดสกิลที่บันทึกไว้ ----------
CREATE TABLE skill_loadouts (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_key  TEXT   NOT NULL,
  slot_no        INT    NOT NULL CHECK (slot_no BETWEEN 1 AND 5),
  name           TEXT   NOT NULL,
  hotbar         JSONB  NOT NULL DEFAULT '[null,null,null,null,null,null]',   -- รหัสสกิลต่อช่อง 1–6
  is_active      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (character_key, slot_no)
);
CREATE UNIQUE INDEX uq_loadout_one_active ON skill_loadouts (character_key) WHERE is_active;

-- ---------- 11) ประวัติ Reset ----------
CREATE TABLE skill_reset_logs (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_key       TEXT   NOT NULL,
  reset_type          TEXT   NOT NULL CHECK (reset_type IN ('full','single_skill','class_change','free_gm')),
  cost_shards         INT    NOT NULL DEFAULT 0 CHECK (cost_shards >= 0),
  cost_gold           BIGINT NOT NULL DEFAULT 0 CHECK (cost_gold >= 0),
  points_refunded     INT    NOT NULL DEFAULT 0 CHECK (points_refunded >= 0),
  skills_before       JSONB  NOT NULL DEFAULT '{}',          -- {"m1":3,"m2":1}
  balance_version_id  BIGINT REFERENCES skill_balance_versions(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_reset_logs_char ON skill_reset_logs (character_key, id DESC);

-- ---------- มุมมองช่วยใช้งาน ----------
CREATE VIEW v_character_skill_points AS
  SELECT character_key, SUM(delta) AS points FROM character_skill_points GROUP BY character_key;

CREATE VIEW v_skill_catalog AS
  SELECT s.id, s.code, s.name_th, c.code AS class_code, c.name_th AS class_name, t.name_th AS tree_name,
         s.skill_type, s.element, s.required_char_level, s.max_level, s.mp_cost, s.cooldown_s, s.cast_time_s
  FROM skills s JOIN skill_trees t ON t.id = s.tree_id JOIN classes c ON c.id = t.class_id
  WHERE s.is_active AND NOT s.is_random;

COMMIT;
