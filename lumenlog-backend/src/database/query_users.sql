-- =============================================
-- QUERY: Danh sách tất cả Users trong hệ thống
-- Chạy lệnh sau trên server:
-- mysql -u nauthlogistic -p'123123aA@' logisticlumenlog -e "SOURCE /path/to/query_users.sql" > users_list.txt
-- HOẶC:
-- mysql -u nauthlogistic -p'123123aA@' logisticlumenlog < query_users.sql > users_list.txt
-- =============================================

SELECT
  u.id AS 'ID',
  u.display_name AS 'Tên hiển thị',
  u.email AS 'Email',
  u.phone AS 'SĐT',
  u.global_role AS 'Role',
  COALESCE(e.name, '— Không thuộc DN —') AS 'Doanh nghiệp',
  u.enterprise_permissions AS 'Quyền DN',
  IF(u.is_active, 'Active', 'Inactive') AS 'Trạng thái',
  u.created_at AS 'Ngày tạo'
FROM users u
LEFT JOIN enterprises e ON u.enterprise_id = e.id
ORDER BY u.global_role DESC, e.name, u.display_name;
