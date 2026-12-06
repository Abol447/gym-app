export async function migrateToCoachAccounts(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS app_migrations (
    name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[coachRole]] = await connection.execute("SELECT id FROM roles WHERE name='coach' FOR UPDATE");
    const [[applied]] = await connection.execute("SELECT name FROM app_migrations WHERE name='coach_accounts_v1'");
    if (!applied) {
      await connection.execute(`INSERT IGNORE INTO coach_students(coach_id,student_id)
        SELECT owner.id,student.id FROM users owner JOIN roles owner_role ON owner_role.id=owner.role_id
        JOIN users student ON student.club_id=owner.club_id JOIN roles student_role ON student_role.id=student.role_id
        WHERE owner_role.name='admin' AND student_role.name='student'`);
      await connection.execute(`UPDATE users u JOIN roles r ON r.id=u.role_id SET u.role_id=? WHERE r.name='admin'`, [coachRole.id]);
      await connection.execute("INSERT INTO app_migrations(name) VALUES ('coach_accounts_v1')");
    }
    await connection.commit();
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}
