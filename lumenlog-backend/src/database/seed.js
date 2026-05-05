// src/database/seed.js — Updated with ENTERPRISE_OWNER role
import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { v4 as uuidv4 } from 'uuid';
import pool from './db.js';

const q = (sql, params = []) => pool.execute(sql, params);

async function seed() {
  console.log('🚀 Seeding database...\n');

  // ─── Enterprises ──────────────────────────────────────────────
  const ent1Id = uuidv4(), ent2Id = uuidv4();
  await q('DELETE FROM orders'); await q('DELETE FROM vehicles');
  await q('DELETE FROM warehouses'); await q('DELETE FROM docks');
  await q('DELETE FROM users'); await q('DELETE FROM enterprises');

  await q(`INSERT INTO enterprises (id,name,description,address,phone,email) VALUES (?,?,?,?,?,?)`, [
    ent1Id, 'Vận tải Miền Nam Express',
    'Chuyên vận tải hàng hóa khu vực Đông Nam Bộ',
    'KCN Amata, Biên Hoà, Đồng Nai', '028 3740 1234', 'info@vantaimiennam.vn',
  ]);
  await q(`INSERT INTO enterprises (id,name,description,address,phone,email) VALUES (?,?,?,?,?,?)`, [
    ent2Id, 'SG Logistics Corp',
    'Logistics & kho vận toàn quốc',
    'Cảng Cát Lái, TP. Thủ Đức, TP.HCM', '028 3740 5678', 'info@logisticssg.vn',
  ]);
  console.log('✅ enterprises seeded');

  // ─── Users ────────────────────────────────────────────────────
  const users = [
    // ADMIN
    {
      id: uuidv4(), name: 'Nguyễn Đoàn Gia Thuận', email: 'admin@lumenlog.vn',
      pass: 'lumenlog.vn123', role: 'ADMIN', entId: null, entName: null, perms: []
    },
    // Enterprise 1: Owner + Staff
    {
      id: uuidv4(), name: 'Trần Văn Phong', email: 'manager1@lumenlog.vn',
      pass: 'Manager@123', role: 'USER', entId: ent1Id, entName: 'Vận tải Miền Nam Express',
      perms: ['ENTERPRISE_OWNER', 'CREATE_ORDER', 'MANAGE_VEHICLE', 'ASSIGN_DRIVER']
    },
    {
      id: uuidv4(), name: 'Nguyễn Thị Mai', email: 'manager2@lumenlog.vn',
      pass: 'Manager@123', role: 'USER', entId: ent1Id, entName: 'Vận tải Miền Nam Express',
      perms: ['ASSIGN_DRIVER', 'CREATE_ORDER']
    },
    {
      id: uuidv4(), name: 'Lê Văn Tài', email: 'driver1@lumenlog.vn',
      pass: 'Driver@123', role: 'USER', entId: ent1Id, entName: 'Vận tải Miền Nam Express',
      perms: ['DRIVER']
    },
    {
      id: uuidv4(), name: 'Phạm Quang Huy', email: 'driver2@lumenlog.vn',
      pass: 'Driver@123', role: 'USER', entId: ent1Id, entName: 'Vận tải Miền Nam Express',
      perms: ['DRIVER']
    },
    // Enterprise 2: Owner + Staff
    {
      id: uuidv4(), name: 'Võ Thị Bảo Châu', email: 'owner2@lumenlog.vn',
      pass: 'Owner@123', role: 'USER', entId: ent2Id, entName: 'SG Logistics Corp',
      perms: ['ENTERPRISE_OWNER', 'CREATE_ORDER', 'MANAGE_VEHICLE', 'ASSIGN_DRIVER']
    },
    {
      id: uuidv4(), name: 'Đặng Quốc Việt', email: 'coordinator@lumenlog.vn',
      pass: 'Coord@123', role: 'USER', entId: ent2Id, entName: 'SG Logistics Corp',
      perms: ['CREATE_ORDER', 'ASSIGN_DRIVER']
    },
    {
      id: uuidv4(), name: 'Hoàng Văn Minh', email: 'driver3@lumenlog.vn',
      pass: 'Driver@123', role: 'USER', entId: ent2Id, entName: 'SG Logistics Corp',
      perms: ['DRIVER']
    },
  ];

  for (const u of users) {
    const hash = await bcrypt.hash(u.pass, 12);
    await q(
      `INSERT INTO users (id,email,password_hash,display_name,global_role,enterprise_id,enterprise_name,enterprise_permissions) VALUES (?,?,?,?,?,?,?,?)`,
      [u.id, u.email, hash, u.name, u.role, u.entId, u.entName, JSON.stringify(u.perms)]
    );
    console.log(`  ✅ ${u.name} (${u.email})`);
  }
  console.log('✅ users seeded');

  // ─── Warehouses ───────────────────────────────────────────────
  const warehouses = [
    { id: uuidv4(), name: 'Kho Bình Chánh Express', type: 'tong_hop', typeLabel: 'Kho tổng hợp', district: 'Bình Chánh', province: 'TP. Hồ Chí Minh', fullAddress: 'Đường Tỉnh Lộ 10, Bình Chánh, TP. Hồ Chí Minh', lat: 10.7065, lng: 106.5841, total: 2200, used: 660, floors: 2, area: 5500, manager: 'Lý Thị Kim Ngân', hotline: '028 3740 1111', entId: ent1Id },
    { id: uuidv4(), name: 'Kho Cát Lái – Logistics Hub', type: 'ngoai_quan', typeLabel: 'Kho ngoại quan', district: 'TP. Thủ Đức', province: 'TP. Hồ Chí Minh', fullAddress: 'Cảng Cát Lái, Phường Cát Lái, TP. Thủ Đức, TP.HCM', lat: 10.7571, lng: 106.7812, total: 5000, used: 5000, floors: 4, area: 12000, manager: 'Đinh Thị Hoa', hotline: '028 3740 2222', entId: ent2Id },
    { id: uuidv4(), name: 'Kho Hàng Nguy Hiểm Biên Hoà 2', type: 'nguy_hiem', typeLabel: 'Kho hàng nguy hiểm', district: 'TP. Biên Hoà', province: 'Đồng Nai', fullAddress: 'KCN Biên Hoà 2, TP. Biên Hoà, Đồng Nai', lat: 10.9572, lng: 106.8428, total: 800, used: 480, floors: 1, area: 2000, manager: 'Vũ Thanh Sơn', hotline: '028 3740 3333', entId: ent1Id },
    { id: uuidv4(), name: 'Kho LogiTrack Biên Hoà 1', type: 'tong_hop', typeLabel: 'Kho tổng hợp', district: 'TP. Biên Hoà', province: 'Đồng Nai', fullAddress: 'KCN Amata, TP. Biên Hoà, Đồng Nai', lat: 10.9420, lng: 106.8100, total: 5000, used: 5000, floors: 2, area: 5000, manager: 'Nguyễn Văn Hùng', hotline: '028 3740 4444', entId: ent1Id },
    { id: uuidv4(), name: 'Kho Lạnh Bình Dương – SG Cold', type: 'lanh', typeLabel: 'Kho lạnh', district: 'TP. Thủ Dầu Một', province: 'Bình Dương', fullAddress: 'Đường ĐT741, TP. Thủ Dầu Một, Bình Dương', lat: 10.9804, lng: 106.6519, total: 1000, used: 400, floors: 2, area: 3800, manager: 'Ngô Minh Tuấn', hotline: '028 3740 5555', entId: ent2Id },
    { id: uuidv4(), name: 'Kho Lạnh Nhơn Trạch', type: 'lanh', typeLabel: 'Kho lạnh', district: 'Nhơn Trạch', province: 'Đồng Nai', fullAddress: 'KCN Nhơn Trạch II, Nhơn Trạch, Đồng Nai', lat: 10.7820, lng: 106.8920, total: 1200, used: 1050, floors: 1, area: 3000, manager: 'Trần Thị Lan', hotline: '028 3740 6666', entId: ent1Id },
    { id: uuidv4(), name: 'Kho Ngoại Quan Hiệp Phước', type: 'ngoai_quan', typeLabel: 'Kho ngoại quan', district: 'Nhà Bè', province: 'TP. Hồ Chí Minh', fullAddress: 'Cảng Hiệp Phước, Nhà Bè, TP.HCM', lat: 10.6600, lng: 106.7350, total: 3500, used: 2800, floors: 3, area: 8800, manager: 'Đặng Quốc Việt', hotline: '028 3740 7777', entId: ent2Id },
    { id: uuidv4(), name: 'Kho Ngoại Quan Trảng Bom', type: 'ngoai_quan', typeLabel: 'Kho ngoại quan', district: 'Trảng Bom', province: 'Đồng Nai', fullAddress: 'KCN Bàu Xéo, Trảng Bom, Đồng Nai', lat: 10.9643, lng: 107.0178, total: 2000, used: 1740, floors: 2, area: 4500, manager: 'Phạm Quốc Bảo', hotline: '028 3740 8888', entId: ent1Id },
    { id: uuidv4(), name: 'Kho Tổng Hợp Long Thành', type: 'tong_hop', typeLabel: 'Kho tổng hợp', district: 'Long Thành', province: 'Đồng Nai', fullAddress: 'KCN Long Thành, Long Thành, Đồng Nai', lat: 10.7910, lng: 106.9590, total: 3000, used: 1200, floors: 2, area: 7500, manager: 'Lê Văn Minh', hotline: '028 3740 9999', entId: ent2Id },
    { id: uuidv4(), name: 'Kho Tổng Hợp TP. Thủ Đức', type: 'tong_hop', typeLabel: 'Kho tổng hợp', district: 'TP. Thủ Đức', province: 'TP. Hồ Chí Minh', fullAddress: 'KCN Long Bình, TP. Thủ Đức, TP.HCM', lat: 10.8520, lng: 106.8000, total: 2500, used: 2050, floors: 3, area: 6200, manager: 'Hoàng Văn Tú', hotline: '028 3741 0000', entId: ent2Id },
  ];

  for (const w of warehouses) {
    await q(`INSERT INTO warehouses (id,name,type,type_label,district,province,full_address,lat,lng,capacity_unit,total_capacity,used_capacity,floors,area,manager,hotline,enterprise_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [w.id, w.name, w.type, w.typeLabel, w.district, w.province, w.fullAddress, w.lat, w.lng, 'pallet', w.total, w.used, w.floors, w.area, w.manager, w.hotline, w.entId]);
  }
  console.log(`✅ warehouses seeded (${warehouses.length})`);

  // ─── Docks ────────────────────────────────────────────────────
  const docks = [
    { id: uuidv4(), name: 'Cảng Cát Lái', type: 'seaport', typeLabel: 'Cảng biển', address: 'Phường Cát Lái, TP. Thủ Đức, TP.HCM', lat: 10.7545, lng: 106.7905, desc: 'Cảng container lớn nhất TP.HCM' },
    { id: uuidv4(), name: 'Cảng Hiệp Phước', type: 'seaport', typeLabel: 'Cảng biển', address: 'Nhà Bè, TP.HCM', lat: 10.6450, lng: 106.7200, desc: 'Cảng tổng hợp khu vực Nhà Bè' },
    { id: uuidv4(), name: 'ICD Trường Thọ', type: 'inland', typeLabel: 'ICD (Cảng cạn)', address: 'TP. Thủ Đức, TP.HCM', lat: 10.8270, lng: 106.7360, desc: 'Cảng cạn nội địa trung chuyển container' },
    { id: uuidv4(), name: 'Sân bay Tân Sơn Nhất', type: 'airport', typeLabel: 'Sân bay', address: 'Tân Bình, TP.HCM', lat: 10.8187, lng: 106.6587, desc: 'Cảng hàng không quốc tế' },
  ];
  for (const d of docks) {
    await q(`INSERT INTO docks (id,name,type,type_label,address,lat,lng,description) VALUES (?,?,?,?,?,?,?,?)`,
      [d.id, d.name, d.type, d.typeLabel, d.address, d.lat, d.lng, d.desc]);
  }
  console.log('✅ docks seeded');

  // ─── Vehicles ─────────────────────────────────────────────────
  const vehicles = [
    { id: uuidv4(), plate: '51C-123.45', type: 'xe_tai_trung', label: 'Xe tải trung (2-5 tấn)', cap: 3.5, vol: 18, entId: ent1Id },
    { id: uuidv4(), plate: '60C-456.78', type: 'xe_tai_lon', label: 'Xe tải lớn (5-10 tấn)', cap: 8, vol: 32, entId: ent1Id },
    { id: uuidv4(), plate: '51D-789.01', type: 'xe_container', label: 'Xe container (>10 tấn)', cap: 20, vol: 65, entId: ent2Id },
    { id: uuidv4(), plate: '60B-234.56', type: 'xe_dong_lanh', label: 'Xe đông lạnh', cap: 5, vol: 20, entId: ent1Id },
    { id: uuidv4(), plate: '51G-999.11', type: 'xe_tai_nhe', label: 'Xe tải nhẹ (<2 tấn)', cap: 1.5, vol: 8, entId: ent2Id },
  ];
  for (const v of vehicles) {
    await q(`INSERT INTO vehicles (id,plate_number,type,type_label,capacity,max_volume,enterprise_id,routes) VALUES (?,?,?,?,?,?,?,?)`,
      [v.id, v.plate, v.type, v.label, v.cap, v.vol, v.entId, '[]']);
  }
  console.log('✅ vehicles seeded');

  console.log('\n🎉 Seed hoàn tất!\n');
  console.log('Tài khoản:');
  console.log('  👑 admin@lumenlog.vn / lumenlog.vn123  (ADMIN)');
  console.log('  🏢 manager1@lumenlog.vn / Manager@123  (ENTERPRISE_OWNER - Ent 1)');
  console.log('  🏢 owner2@lumenlog.vn / Owner@123      (ENTERPRISE_OWNER - Ent 2)');
  console.log('  📋 manager2@lumenlog.vn / Manager@123  (ASSIGN_DRIVER+CREATE_ORDER)');
  console.log('  🚛 driver1@lumenlog.vn / Driver@123    (DRIVER)');
  console.log('  🚛 driver2@lumenlog.vn / Driver@123    (DRIVER)');
  console.log('  🚛 driver3@lumenlog.vn / Driver@123    (DRIVER - Ent 2)');

  process.exit(0);
}

seed().catch(err => { console.error('Seed error:', err); process.exit(1); });
