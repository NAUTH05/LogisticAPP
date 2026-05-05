-- LumenLog Database Schema
-- MariaDB / MySQL compatible
-- Charset: utf8mb4

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- =============================================
-- ENTERPRISES
-- =============================================
CREATE TABLE IF NOT EXISTS enterprises (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  address VARCHAR(500),
  phone VARCHAR(50),
  email VARCHAR(255),
  member_count INT DEFAULT 0,
  warehouse_count INT DEFAULT 0,
  vehicle_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- USERS
-- =============================================
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  global_role ENUM('ADMIN','USER') DEFAULT 'USER',
  enterprise_id VARCHAR(36),
  enterprise_name VARCHAR(255),
  enterprise_permissions JSON DEFAULT ('[]'),
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- WAREHOUSES
-- =============================================
CREATE TABLE IF NOT EXISTS warehouses (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50),
  type_label VARCHAR(100),
  address VARCHAR(500),
  district VARCHAR(255),
  province VARCHAR(255),
  full_address VARCHAR(500),
  lat DECIMAL(10,7),
  lng DECIMAL(10,7),
  capacity_unit VARCHAR(50) DEFAULT 'pallet',
  total_capacity INT DEFAULT 0,
  used_capacity INT DEFAULT 0,
  floors INT DEFAULT 1,
  area DECIMAL(10,2),
  manager VARCHAR(255),
  hotline VARCHAR(50),
  enterprise_id VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- DOCKS
-- =============================================
CREATE TABLE IF NOT EXISTS docks (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50),
  type_label VARCHAR(100),
  address VARCHAR(500),
  lat DECIMAL(10,7),
  lng DECIMAL(10,7),
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- VEHICLES
-- =============================================
CREATE TABLE IF NOT EXISTS vehicles (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  plate_number VARCHAR(50) UNIQUE NOT NULL,
  type VARCHAR(50),
  type_label VARCHAR(100),
  vehicle_class VARCHAR(50) DEFAULT 'truck_medium',
  body_type VARCHAR(50) DEFAULT NULL COMMENT 'enclosed|canvas|open|null',
  is_reefer TINYINT(1) DEFAULT 0 COMMENT 'Có khả năng đông lạnh (đầu kéo/xe)',
  capacity DECIMAL(8,2),
  max_volume DECIMAL(8,2),
  manufacture_year SMALLINT DEFAULT NULL,
  fuel_consumption DECIMAL(5,2) DEFAULT NULL COMMENT 'Lít/100km',
  operating_cost DECIMAL(10,2) DEFAULT NULL COMMENT 'VNĐ/km',
  enterprise_id VARCHAR(36),
  status ENUM('available','busy','maintenance') DEFAULT 'available',
  routes JSON DEFAULT ('[]'),
  current_lat DECIMAL(10,7),
  current_lng DECIMAL(10,7),
  driver_id VARCHAR(36),
  driver_name VARCHAR(255),
  shared TINYINT(1) DEFAULT 0,
  allowed_enterprises JSON DEFAULT ('[]'),
  share_mode VARCHAR(30) DEFAULT 'vehicle_only' COMMENT 'vehicle_only | vehicle_with_driver',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- ORDERS
-- =============================================
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  code VARCHAR(50) UNIQUE NOT NULL,
  status ENUM('pending','accepted','in_transit','delivered','cancelled') DEFAULT 'pending',
  from_warehouse_id VARCHAR(36),
  from_warehouse_name VARCHAR(255),
  to_warehouse_id VARCHAR(36),
  to_warehouse_name VARCHAR(255),
  cargo_name VARCHAR(255),
  cargo_weight DECIMAL(10,2),
  cargo_volume DECIMAL(10,2),
  cargo_unit VARCHAR(50),
  cargo_notes TEXT,
  enterprise_id VARCHAR(36),
  vehicle_id VARCHAR(36),
  vehicle_plate VARCHAR(50),
  driver_id VARCHAR(36),
  driver_name VARCHAR(255),
  requested_date DATE,
  timeline JSON DEFAULT ('[]'),
  parent_order_id VARCHAR(36) DEFAULT NULL,
  order_type VARCHAR(20) DEFAULT 'normal',
  transport_batch_id VARCHAR(36) DEFAULT NULL,
  created_by VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- NOTIFICATIONS
-- =============================================
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36),
  type VARCHAR(50),
  title VARCHAR(255),
  message TEXT,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- WAREHOUSE INVENTORY (hàng hóa đang lưu kho)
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
  source_order_id VARCHAR(36) DEFAULT NULL COMMENT 'Auto-created from order delivery',
  enterprise_id VARCHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
  FOREIGN KEY (enterprise_id) REFERENCES enterprises(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- WAREHOUSE RESERVATIONS (đặt chỗ lưu kho)
-- =============================================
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

SET FOREIGN_KEY_CHECKS = 1;
