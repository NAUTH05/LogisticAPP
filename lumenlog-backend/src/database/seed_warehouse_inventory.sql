-- =============================================
-- SEED: Warehouse Inventory from used_capacity
-- Tự động tạo hàng hóa lưu kho dựa trên used_capacity hiện tại
-- Chạy SAU migration_warehouse_inventory.sql
-- =============================================

-- Xóa inventory cũ (nếu chạy lại)
DELETE FROM warehouse_inventory;

-- Tạo procedure tạm để seed inventory cho mỗi kho
DROP PROCEDURE IF EXISTS seed_warehouse_inventory;

DELIMITER //
CREATE PROCEDURE seed_warehouse_inventory()
BEGIN
  DECLARE done INT DEFAULT FALSE;
  DECLARE wh_id VARCHAR(36);
  DECLARE wh_name VARCHAR(255);
  DECLARE wh_used INT;
  DECLARE wh_unit VARCHAR(50);
  DECLARE wh_ent_id VARCHAR(36);
  DECLARE wh_type VARCHAR(50);
  DECLARE remaining INT;
  DECLARE lot_qty INT;

  DECLARE cur CURSOR FOR
    SELECT id, name, used_capacity, capacity_unit, enterprise_id, type FROM warehouses WHERE used_capacity > 0;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO wh_id, wh_name, wh_used, wh_unit, wh_ent_id, wh_type;
    IF done THEN LEAVE read_loop; END IF;

    SET remaining = wh_used;

    -- Lô 1: Linh kiện điện tử (30-40% capacity)
    IF remaining > 0 THEN
      SET lot_qty = GREATEST(FLOOR(remaining * 0.35), 1);
      INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit, stored_date, expected_out_date, enterprise_id)
      VALUES (UUID(), wh_id, 'Linh kiện điện tử', 'Phú Thịnh Electronics', lot_qty, wh_unit, DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), wh_ent_id);
      SET remaining = remaining - lot_qty;
    END IF;

    -- Lô 2: Nguyên liệu nhựa (25-30%)
    IF remaining > 0 THEN
      SET lot_qty = GREATEST(FLOOR(remaining * 0.40), 1);
      IF wh_type = 'lanh' THEN
        INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit, stored_date, expected_out_date, enterprise_id)
        VALUES (UUID(), wh_id, 'Thực phẩm đông lạnh', 'VN Frozen Foods', lot_qty, wh_unit, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), wh_ent_id);
      ELSE
        INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit, stored_date, expected_out_date, enterprise_id)
        VALUES (UUID(), wh_id, 'Nguyên liệu nhựa', 'Nhựa Đại Hà', lot_qty, wh_unit, DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), wh_ent_id);
      END IF;
      SET remaining = remaining - lot_qty;
    END IF;

    -- Lô 3: Hàng may mặc / Thiết bị (phần còn lại chia 2)
    IF remaining > 0 THEN
      SET lot_qty = GREATEST(FLOOR(remaining * 0.55), 1);
      INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit, stored_date, expected_out_date, enterprise_id)
      VALUES (UUID(), wh_id, 'Hàng may mặc xuất khẩu', 'Fashion VN Corp', lot_qty, wh_unit, DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 45 DAY), wh_ent_id);
      SET remaining = remaining - lot_qty;
    END IF;

    -- Lô 4: Phần còn lại
    IF remaining > 0 THEN
      INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit, stored_date, expected_out_date, enterprise_id)
      VALUES (UUID(), wh_id, 'Thiết bị gia dụng', 'HomeApply Corp', remaining, wh_unit, DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 60 DAY), wh_ent_id);
    END IF;

  END LOOP;
  CLOSE cur;
END //
DELIMITER ;

-- Chạy procedure
CALL seed_warehouse_inventory();

-- Xóa procedure tạm
DROP PROCEDURE IF EXISTS seed_warehouse_inventory;

-- Kiểm tra kết quả
SELECT w.name AS warehouse_name, w.used_capacity, w.capacity_unit,
  COUNT(i.id) AS num_lots,
  SUM(i.quantity) AS total_inventory_qty
FROM warehouses w
LEFT JOIN warehouse_inventory i ON w.id = i.warehouse_id
GROUP BY w.id
ORDER BY w.name;
