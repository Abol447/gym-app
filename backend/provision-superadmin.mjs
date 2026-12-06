import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from './src/database/pool.js';
import { initializeDatabase } from './src/database/initialize.js';

const [phone, name] = process.argv.slice(2);
if (!/^09\d{9}$/.test(phone || '') || !name?.trim()) {
  console.error('Usage: node provision-superadmin.mjs <mobile> <name>');
  process.exit(1);
}
let connection;
try {
  await initializeDatabase();
  connection = await pool.getConnection();
  await connection.beginTransaction();
  const [[role]] = await connection.execute("SELECT id FROM roles WHERE name='superadmin'");
  const [[existing]] = await connection.execute('SELECT id FROM users WHERE mobile=? FOR UPDATE', [phone]);
  let password;
  if (existing) {
    await connection.execute("UPDATE users SET role_id=?,name=?,status='active' WHERE id=?", [role.id, name.trim(), existing.id]);
  } else {
    const clubId = randomUUID();
    password = randomBytes(18).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    await connection.execute('INSERT INTO clubs(id,name) VALUES (?,?)', [clubId, 'مدیریت سامانه']);
    await connection.execute('INSERT INTO users(id,club_id,role_id,name,mobile,password_hash) VALUES (?,?,?,?,?,?)', [randomUUID(), clubId, role.id, name.trim(), phone, hash]);
  }
  await connection.commit();
  console.log(existing ? 'Superadmin enabled. Existing password preserved.' : 'Superadmin created. Initial password: ' + password);
} catch (error) {
  if (connection) await connection.rollback();
  console.error(error.message);
  process.exitCode = 1;
} finally {
  connection?.release();
  await pool.end();
}
