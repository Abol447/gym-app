import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../database/pool.js';
import { measurementColumns } from '../measurements.js';

export async function listMembers({ clubId, search = '', status = '', page = 1, limit = 10 }) {
  const conditions = ['u.club_id = ?', "r.name = 'student'"];
  const params = [clubId];
  if (search) { conditions.push('(u.name LIKE ? OR u.mobile LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (status) { conditions.push('u.status = ?'); params.push(status); }
  const where = conditions.join(' AND ');
  const [[countRow]] = await pool.execute(`SELECT COUNT(*) AS total FROM users u INNER JOIN roles r ON r.id=u.role_id WHERE ${where}`, params);
  const offset = (page - 1) * limit;
  const [members] = await pool.execute(
    `SELECT u.id,u.name,u.mobile,u.avatar_url AS avatarUrl,u.status,u.created_at AS createdAt,
      b.weight AS weight,b.body_fat_percent AS bodyFatPercent,b.measured_at AS measuredAt,
      (SELECT COUNT(*) FROM programs p WHERE p.student_id=u.id) AS programCount
     FROM users u INNER JOIN roles r ON r.id=u.role_id
     LEFT JOIN body_measurements b ON b.id=(
       SELECT latest.id FROM body_measurements latest WHERE latest.student_id=u.id
       ORDER BY latest.measured_at DESC, latest.id DESC LIMIT 1
     )
     WHERE ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset],
  );
  return { members, pagination: { page, limit, total: countRow.total, pages: Math.ceil(countRow.total / limit) } };
}

export async function getMember({ id, clubId }) {
  const [[member]] = await pool.execute(
    `SELECT u.id,u.name,u.mobile,u.status FROM users u JOIN roles r ON r.id=u.role_id
     WHERE u.id=? AND u.club_id=? AND r.name='student'`, [id, clubId],
  );
  if (!member) return null;
  const [[measurements]] = await pool.execute(
    `SELECT ${Object.entries(measurementColumns).map(([field, column]) => column + ' AS ' + field).join(', ')},
      measured_at AS measuredAt FROM body_measurements WHERE student_id=?
      ORDER BY measured_at DESC, id DESC LIMIT 1`, [id],
  );
  return { ...member, measurements: measurements || null };
}

export async function updateMember({ id, clubId, name, mobile, status }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[member]] = await connection.execute(
      `SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.id=? AND u.club_id=? AND r.name='student' FOR UPDATE`, [id, clubId],
    );
    if (!member) { await connection.rollback(); return false; }
    await connection.execute('UPDATE users SET name=?,mobile=?,status=? WHERE id=?', [name, mobile, status, id]);
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}

export async function getMemberStats(clubId) {
  const [rows] = await pool.execute(`SELECT COUNT(*) AS total,SUM(u.status='active') AS active,SUM(u.status='inactive') AS inactive,SUM(MONTH(u.created_at)=MONTH(CURRENT_DATE()) AND YEAR(u.created_at)=YEAR(CURRENT_DATE())) AS newThisMonth FROM users u INNER JOIN roles r ON r.id=u.role_id WHERE u.club_id=? AND r.name='student'`, [clubId]);
  return rows[0];
}

export async function createMember({ clubId, name, mobile, password }) {
  const [[role]] = await pool.execute("SELECT id FROM roles WHERE name='student' LIMIT 1");
  const id = randomUUID();
  const passwordHash = await bcrypt.hash(password, 12);
  await pool.execute(`INSERT INTO users (id,club_id,role_id,name,mobile,password_hash,status) VALUES (?,?,?,?,?,?,'active')`, [id, clubId, role.id, name, mobile, passwordHash]);
  return { id, clubId, name, mobile, status: 'active' };
}

export async function updateMemberStatus({ id, clubId, status }) {
  const [result] = await pool.execute(`UPDATE users u INNER JOIN roles r ON r.id=u.role_id SET u.status=? WHERE u.id=? AND u.club_id=? AND r.name='student'`, [status, id, clubId]);
  return result.affectedRows > 0;
}
