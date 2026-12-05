# ฐานข้อมูลระบบสกิล · ห้วงประภาคารมืด

12 ตารางตามที่กำหนด ออกแบบเป็น PostgreSQL (ใช้กับ Render Postgres ได้) พร้อมข้อมูลตั้งต้นที่สร้างจากค่าสกิลจริงในเกม (4 อาชีพ · 27 สกิล · 270 แถวค่าระดับ)

## ไฟล์
| ไฟล์ | หน้าที่ |
|---|---|
| `schema.postgres.sql` | สร้างตารางทั้งหมด (PostgreSQL 13+) |
| `seed.sql` | ข้อมูลตั้งต้นสกิล (รันได้ทั้ง PostgreSQL และ SQLite) |
| `schema.sqlite.sql` | สคีมาเดียวกันแปลงเป็น SQLite ไว้ทดสอบในเครื่อง |
| `dark_lighthouse_skills.sqlite` | ฐานข้อมูลสำเร็จรูป (สคีมา + ข้อมูลตั้งต้น) เปิดดูด้วย DB Browser ได้ |
| `build_seed.py` / `test_db.py` | สคริปต์สร้างข้อมูลตั้งต้นจาก `data.js` / ชุดทดสอบ |

## ติดตั้งบน PostgreSQL
```bash
psql "$DATABASE_URL" -f schema.postgres.sql -f seed.sql
```

## ความสัมพันธ์
```
classes ─┬─< skill_trees ─< skills ─┬─< skill_prerequisites (skill → required_skill)
         │ (parent_class_id)         ├─< skill_effects
         │                           ├─< skill_upgrade_levels   (PK: skill_id + level)
         │                           ├─< skill_modifiers
         │                           └─< character_skills ──(character_key)
skill_balance_versions ──< skills / skill_upgrade_levels / skill_reset_logs
character_skill_points (บัญชีแยกประเภท) · skill_loadouts · skill_reset_logs  ──(character_key)
```

## หน้าที่ของแต่ละตาราง
| ตาราง | หน้าที่ | จุดสำคัญ |
|---|---|---|
| `classes` | ข้อมูลอาชีพ | `parent_class_id` = อาชีพต้นทาง (จอมเวท/เรนเจอร์/อัศวิน มาจากนักผจญภัย), `unlock_level` |
| `skill_trees` | สายสกิล | ตอนนี้ 1 สาย/อาชีพ เพิ่มสายใหม่ได้โดยไม่ต้องแก้โค้ด |
| `skills` | สกิลทั้งหมด | ประเภท 8 แบบ, ธาตุ 10 แบบ, `max_level`, สกิลสุ่มเก็บด้วย `is_random` + `owner_character_key` |
| `skill_prerequisites` | สกิลที่ต้องมีก่อน | ระบุระดับขั้นต่ำได้, ห้ามอ้างตัวเอง (กันวงจรอ้อมที่ฝั่งแอป) |
| `skill_effects` | ผลของสกิล | ดาเมจ / ฮีล % HP / บัฟค่าสถานะ / พุ่ง, ค่าเริ่ม + ค่าที่เพิ่มต่อระดับ |
| `skill_upgrade_levels` | ค่าแต่ละระดับ | MP, คูลดาวน์, เวลาร่าย, ตัวคูณดาเมจ, ค่าบัฟ, แต้มที่ใช้, เลเวลตัวละครขั้นต่ำ |
| `skill_modifiers` | ความสามารถเสริม | ชะลอ ทะลุ ตีหลายครั้ง จำนวนกระสุน ฯลฯ ปลดตามระดับสกิลได้ (`unlock_skill_level`) |
| `character_skills` | สกิลที่ตัวละครเรียน | ระดับ + ช่องฮอตบาร์ (0–5), ห้ามซ้ำสกิลและช่อง |
| `character_skill_points` | ประวัติคะแนนสกิล | บัญชีแยกประเภท + / − พร้อม `balance_after` ห้ามติดลบ ยอดรวมดูที่ `v_character_skill_points` |
| `skill_loadouts` | ชุดสกิลที่บันทึก | 5 ชุด/ตัวละคร ใช้งานอยู่ได้ชุดเดียว |
| `skill_reset_logs` | ประวัติ Reset | เก็บสกิลก่อนรีเซ็ต, ค่าใช้จ่าย, แต้มที่คืน, เวอร์ชันสมดุลตอนนั้น |
| `skill_balance_versions` | เวอร์ชันสมดุล | เปิดใช้ได้ทีละเวอร์ชัน, เก็บ change_log และ snapshot ไว้ย้อนกลับ |

## ข้อสมมติที่ผมตั้งไว้ (แก้ได้)
- ตัวละครอ้างด้วย `character_key` (ชื่อตัวละคร) ตามระบบบัญชีของเกม เพราะไม่มีตาราง `characters` ในชุดที่ให้มา ถ้าจะมีตารางนั้นภายหลัง เปลี่ยนเป็น `character_id` + FK ได้
- ค่าตั้งต้นตรงกับเกมตอนนี้: ตัวคูณดาเมจ = `m + ml × (ระดับ − 1)`, ระดับสูงสุด 10, ใช้ 1 แต้มต่อระดับ, ยังไม่มีเงื่อนไขสกิลก่อนหน้า (ตาราง `skill_prerequisites` ว่างอยู่)
- ระดับสกิลต้องไม่เกิน `max_level` ตรวจที่ฝั่งแอป (ถ้าต้องการให้ฐานข้อมูลบังคับเอง เพิ่มทริกเกอร์ได้)

## ตัวอย่างคำสั่ง
```sql
-- สกิลทั้งหมดของอาชีพจอมเวท
SELECT code, name_th, skill_type, element, required_char_level FROM v_skill_catalog WHERE class_code = 'mage' ORDER BY required_char_level;
-- ตัวคูณดาเมจ "ลูกไฟ" ทุกระดับ
SELECT level, power_multiplier FROM skill_upgrade_levels l JOIN skills s ON s.id = l.skill_id WHERE s.code = 'm1' ORDER BY level;
-- แต้มสกิลคงเหลือของตัวละคร
SELECT points FROM v_character_skill_points WHERE character_key = 'ชื่อตัวละคร';
```
