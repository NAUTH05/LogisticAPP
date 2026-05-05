-- =============================================
-- MIGRATION: Warehouse Inventory + Reservations
-- Run BEFORE deploying new backend
-- =============================================

CREATE TABLE IF NOT EXISTS warehouse_inventory (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  warehouse_id VARCHAR(36) NOT NULL,
  cargo_name VARCHAR(255) NOT NULL,
  company_name VARCHAR(255),
  quantity INT NOT NULL DEFAULT 0,
  unit VARCHAR(50) DEFAULT 'pallet',
  stored_date DATE,
  expected_out_date DATE,
  notes TEXT,
  source_order_id VARCHAR(36) DEFAULT NULL,
  enterprise_id VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS warehouse_reservations (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  warehouse_id VARCHAR(36) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  unit VARCHAR(50) DEFAULT 'pallet',
  entry_date DATE,
  notes TEXT,
  status ENUM('pending','confirmed','cancelled') DEFAULT 'pending',
  enterprise_id VARCHAR(36),
  created_by VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
