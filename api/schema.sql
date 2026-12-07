-- Jaldhara Borewells & Pump CRM — MySQL / MariaDB schema
-- Import this once in phpMyAdmin (or let api/install.php do it).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','staff') NOT NULL DEFAULT 'staff',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_tokens (
  token CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  k VARCHAR(64) PRIMARY KEY,
  v MEDIUMTEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  father_name VARCHAR(150) NULL,
  mobile VARCHAR(20) NULL,
  alt_mobile VARCHAR(20) NULL,
  type VARCHAR(40) NOT NULL DEFAULT 'Farmer',
  caste VARCHAR(60) NULL,
  village VARCHAR(100) NULL,
  block VARCHAR(100) NULL,
  district VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  address VARCHAR(255) NULL,
  land VARCHAR(60) NULL,
  gstin VARCHAR(20) NULL,
  birthday DATE NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (name), INDEX (mobile), INDEX (village)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS borewells (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  drilled_on DATE NULL,
  depth_ft INT NULL,
  size VARCHAR(20) NULL,
  casing_ft INT NULL,
  casing_type VARCHAR(40) NULL,
  water_flow VARCHAR(60) NULL,
  static_level_ft INT NULL,
  pump_hp VARCHAR(20) NULL,
  pump_details VARCHAR(150) NULL,
  cable_m INT NULL,
  pump_installed_on DATE NULL,
  service_due DATE NULL,
  lat DECIMAL(10,6) NULL,
  lng DECIMAL(10,6) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (customer_id),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  mobile VARCHAR(20) NULL,
  gstin VARCHAR(20) NULL,
  address VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  unit VARCHAR(20) NOT NULL DEFAULT 'pc',
  hsn VARCHAR(20) NULL,
  gst_rate DECIMAL(5,2) NOT NULL DEFAULT 18,
  is_service TINYINT(1) NOT NULL DEFAULT 0,
  stock DECIMAL(12,2) NOT NULL DEFAULT 0,
  min_stock DECIMAL(12,2) NOT NULL DEFAULT 0,
  buy_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  sell_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS offers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  valid_till DATE NULL,
  channel VARCHAR(30) NOT NULL DEFAULT 'WhatsApp',
  group_key VARCHAR(40) NULL,
  filters TEXT NULL,
  recipients INT NOT NULL DEFAULT 0,
  scheduled_at DATETIME NULL,
  sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS offer_recipients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  offer_id INT NOT NULL,
  customer_id INT NOT NULL,
  status ENUM('pending','sent','delivered','replied','enquiry') NOT NULL DEFAULT 'pending',
  sent_at DATETIME NULL,
  UNIQUE KEY (offer_id, customer_id),
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sales (
  id INT AUTO_INCREMENT PRIMARY KEY,
  doc_type ENUM('invoice','estimate') NOT NULL DEFAULT 'invoice',
  bill_no VARCHAR(30) NULL,
  job_no VARCHAR(30) NULL,
  bill_type ENUM('GST','NONGST') NOT NULL DEFAULT 'GST',
  status ENUM('draft','final','cancelled') NOT NULL DEFAULT 'final',
  customer_id INT NOT NULL,
  borewell_id INT NULL,
  offer_id INT NULL,
  sale_date DATE NOT NULL,
  work VARCHAR(255) NULL,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  gst_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  round_off DECIMAL(8,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  paid DECIMAL(12,2) NOT NULL DEFAULT 0,
  due_date DATE NULL,
  promise_date DATE NULL,
  notes TEXT NULL,
  pay_token CHAR(16) NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (customer_id), INDEX (sale_date), INDEX (bill_no), UNIQUE KEY (pay_token),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (borewell_id) REFERENCES borewells(id) ON DELETE SET NULL,
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sale_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sale_id INT NOT NULL,
  item_id INT NULL,
  description VARCHAR(255) NOT NULL,
  hsn VARCHAR(20) NULL,
  qty DECIMAL(12,2) NOT NULL DEFAULT 1,
  unit VARCHAR(20) NULL,
  rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  gst_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  supplier_id INT NOT NULL,
  supplier_bill_no VARCHAR(50) NULL,
  bill_type ENUM('GST','NONGST') NOT NULL DEFAULT 'GST',
  purchase_date DATE NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  gst_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  round_off DECIMAL(8,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  paid DECIMAL(12,2) NOT NULL DEFAULT 0,
  credit_days INT NOT NULL DEFAULT 0,
  due_date DATE NULL,
  photo VARCHAR(255) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (purchase_date),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT NOT NULL,
  item_id INT NULL,
  description VARCHAR(255) NOT NULL,
  qty DECIMAL(12,2) NOT NULL DEFAULT 1,
  unit VARCHAR(20) NULL,
  rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  gst_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  party ENUM('customer','supplier') NOT NULL,
  sale_id INT NULL,
  purchase_id INT NULL,
  pay_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'Cash',
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (pay_date),
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS certificates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cert_no VARCHAR(30) NOT NULL,
  customer_id INT NOT NULL,
  borewell_id INT NULL,
  sale_id INT NULL,
  cert_date DATE NOT NULL,
  status ENUM('pending','done') NOT NULL DEFAULT 'done',
  c_name VARCHAR(150) NULL,
  c_father VARCHAR(150) NULL,
  c_caste VARCHAR(60) NULL,
  c_mobile VARCHAR(20) NULL,
  c_village VARCHAR(100) NULL,
  c_block VARCHAR(100) NULL,
  c_district VARCHAR(100) NULL,
  c_state VARCHAR(100) NULL,
  permit_no VARCHAR(50) NULL,
  khasra_no VARCHAR(50) NULL,
  total_depth INT NULL,
  casing VARCHAR(60) NULL,
  rig_hours VARCHAR(20) NULL,
  dev_hours VARCHAR(20) NULL,
  static_level VARCHAR(30) NULL,
  water_flow VARCHAR(60) NULL,
  water_quality VARCHAR(80) NULL,
  machine_capacity VARCHAR(30) NULL,
  borewell_size VARCHAR(20) NULL,
  submersible_setup VARCHAR(20) NULL,
  pump_details VARCHAR(150) NULL,
  dealer_name VARCHAR(150) NULL,
  operator_name VARCHAR(150) NULL,
  lat DECIMAL(10,6) NULL,
  lng DECIMAL(10,6) NULL,
  strata MEDIUMTEXT NULL,
  remarks TEXT NULL,
  drilling_video VARCHAR(255) NULL,
  pump_video VARCHAR(255) NULL,
  verify_token CHAR(16) NOT NULL,
  sent_via VARCHAR(30) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY (cert_no), UNIQUE KEY (verify_token), INDEX (customer_id),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (borewell_id) REFERENCES borewells(id) ON DELETE SET NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reminders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  party ENUM('customer','supplier','owner') NOT NULL DEFAULT 'customer',
  sale_id INT NULL,
  customer_id INT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'WhatsApp',
  rule_key VARCHAR(30) NULL,
  message TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'sent',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (sale_id), INDEX (sent_at),
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS uploads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  token CHAR(24) NOT NULL UNIQUE,
  original_name VARCHAR(255) NULL,
  path VARCHAR(255) NULL,
  size BIGINT NOT NULL DEFAULT 0,
  mime VARCHAR(100) NULL,
  complete TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
