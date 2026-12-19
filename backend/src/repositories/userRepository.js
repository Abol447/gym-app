import { pool } from '../database/pool.js';

export async function findUserByMobile(mobile) {
  const [rows] = await pool.execute(
    `SELECT u.id, u.club_id AS clubId, u.name, u.mobile, u.password_hash AS passwordHash,
            u.status, r.id AS roleId, r.name AS roleName,
            COALESCE(u.coach_access_until > UTC_TIMESTAMP(), 0) AS coachAccessActive
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.mobile = ?
     LIMIT 1`,
    [mobile],
  );

  if (!rows[0]) return null;
  const user = rows[0];
  return {
    ...user,
    role: { id: user.roleId, name: user.roleName },
  };
}

