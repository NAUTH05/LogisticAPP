-- Migration v3: Add owner to enterprises
-- Chạy trên VPS:
-- mysql -u nauthlogistic -p'123123aA@' logisticlumenlog < src/database/migrate_v3.sql

ALTER TABLE enterprises
  ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) AFTER email,
  ADD COLUMN IF NOT EXISTS owner_name VARCHAR(255) AFTER owner_id;

-- Cập nhật enterprises sau khi chạy seed mới (seed.js đã set owner)
-- Hoặc cập nhật thủ công:
-- UPDATE enterprises SET owner_id = (SELECT id FROM users WHERE email = 'manager1@lumenlog.vn')
--   WHERE name = 'Vận tải Miền Nam Express';
-- UPDATE enterprises SET owner_id = (SELECT id FROM users WHERE email = 'owner2@lumenlog.vn')
--   WHERE name = 'SG Logistics Corp';
