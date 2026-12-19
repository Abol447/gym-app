import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../database/pool.js';
import { programStatusExpression } from '../programStatus.js';

export async function listCoaches({
  clubId,
  search = '',
  status = '',
  page = 1,
  limit = 10,
}) {
  const conditions = ['u.club_id = ?', "r.name = 'coach'"];
  const params = [clubId];

  if (search) {
    conditions.push('(u.name LIKE ? OR u.mobile LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (status) {
    conditions.push('u.status = ?');
    params.push(status);
  }

  const where = conditions.join(' AND ');
  const [[countRow]] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE ${where}`,
    params,
  );

  const offset = (page - 1) * limit;
  const [coaches] = await pool.execute(
    `SELECT
       u.id,
       u.name,
       u.mobile,
       u.avatar_url AS avatarUrl,
       u.status,
       u.created_at AS createdAt,
       (SELECT COUNT(*) FROM coach_students cs WHERE cs.coach_id=u.id) AS studentCount,
       COUNT(DISTINCT CASE WHEN (${programStatusExpression()}) = 'active' THEN p.id END) AS activeProgramCount,
       COUNT(DISTINCT p.id) AS programCount
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN programs p ON p.coach_id = u.id
     WHERE ${where}
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    coaches,
    pagination: {
      page,
      limit,
      total: countRow.total,
      pages: Math.ceil(countRow.total / limit),
    },
  };
}

export async function getCoachStats(clubId) {
  const [[coachStats]] = await pool.execute(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(u.status = 'active'), 0) AS active,
       COALESCE(SUM(u.status = 'inactive'), 0) AS inactive,
       COALESCE(SUM(
         MONTH(u.created_at) = MONTH(CURRENT_DATE())
         AND YEAR(u.created_at) = YEAR(CURRENT_DATE())
       ), 0) AS newThisMonth
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.club_id = ? AND r.name = 'coach'`,
    [clubId],
  );

  const [[programStats]] = await pool.execute(
    `SELECT COUNT(*) AS activePrograms
     FROM programs p
     INNER JOIN users coach ON coach.id = p.coach_id
     WHERE coach.club_id = ? AND (${programStatusExpression()}) = 'active'`,
    [clubId],
  );

  return { ...coachStats, activePrograms: programStats.activePrograms };
}

export async function createCoach({ clubId, name, mobile, password }) {
  const [[role]] = await pool.execute(
    "SELECT id FROM roles WHERE name = 'coach' LIMIT 1",
  );

  if (!role) {
    const error = new Error('Coach role is not initialized.');
    error.code = 'ROLE_NOT_FOUND';
    throw error;
  }

  const id = randomUUID();
  const passwordHash = await bcrypt.hash(password, 12);

  await pool.execute(
    `INSERT INTO users
       (id, club_id, role_id, name, mobile, password_hash, status, coach_access_until)
     VALUES (?, ?, ?, ?, ?, ?, 'active', UTC_TIMESTAMP())`,
    [id, clubId, role.id, name, mobile, passwordHash],
  );

  return {
    id,
    clubId,
    name,
    mobile,
    status: 'active',
    studentCount: 0,
    activeProgramCount: 0,
  };
}

export async function updateCoachStatus({ id, clubId, status }) {
  const [result] = await pool.execute(
    `UPDATE users u
     INNER JOIN roles r ON r.id = u.role_id
     SET u.status = ?
     WHERE u.id = ? AND u.club_id = ? AND r.name = 'coach'`,
    [status, id, clubId],
  );

  return result.affectedRows > 0;
}
