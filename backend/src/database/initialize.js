import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { pool } from './pool.js';
import { migrateToCoachAccounts } from './coachMigration.js';

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS clubs (
    id CHAR(36) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    address TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS roles (
    id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) PRIMARY KEY,
    club_id CHAR(36) NOT NULL,
    role_id SMALLINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    mobile VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500) NULL,
    status ENUM('active', 'inactive', 'blocked') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_club FOREIGN KEY (club_id) REFERENCES clubs(id),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_club_id (club_id),
    INDEX idx_users_role_id (role_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    user_id CHAR(36) PRIMARY KEY,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS programs (
    id CHAR(36) PRIMARY KEY, coach_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, valid_until DATE NULL,
    started_at TIMESTAMP NULL,
    status ENUM('active','completed','cancelled','pending') NOT NULL DEFAULT 'active',
    CONSTRAINT fk_programs_coach FOREIGN KEY (coach_id) REFERENCES users(id),
    CONSTRAINT fk_programs_student FOREIGN KEY (student_id) REFERENCES users(id),
    INDEX idx_programs_coach (coach_id), INDEX idx_programs_student (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS workout_sessions (
    id CHAR(36) PRIMARY KEY, program_id CHAR(36) NOT NULL,
    finished_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    duration_seconds INT UNSIGNED NOT NULL, recorded_sets JSON NOT NULL,
    CONSTRAINT fk_workout_sessions_program FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE,
    INDEX idx_workout_sessions_history (program_id, finished_at, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS body_measurements (
    id CHAR(36) PRIMARY KEY, student_id CHAR(36) NOT NULL, weight DECIMAL(6,2) NULL,
    body_fat_percent DECIMAL(5,2) NULL, chest_size DECIMAL(6,2) NULL, waist_size DECIMAL(6,2) NULL,
    measured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_measurements_student FOREIGN KEY (student_id) REFERENCES users(id),
    INDEX idx_measurements_student (student_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS program_extension_requests (
    program_id CHAR(36) PRIMARY KEY,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP NULL,
    days INT UNSIGNED NULL,
    FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS coach_students (
    coach_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (coach_id, student_id),
    FOREIGN KEY (coach_id) REFERENCES users(id),
    FOREIGN KEY (student_id) REFERENCES users(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS measurement_requests (
    coach_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL,
    status ENUM('pending','completed') NOT NULL DEFAULT 'pending',
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TIMESTAMP NULL,
    PRIMARY KEY (coach_id, student_id),
    FOREIGN KEY (coach_id) REFERENCES users(id), FOREIGN KEY (student_id) REFERENCES users(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS program_details (
    program_id CHAR(36) PRIMARY KEY, title VARCHAR(150) NOT NULL, notes TEXT NULL,
    week_count SMALLINT UNSIGNED NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS program_exercises (
    id CHAR(36) PRIMARY KEY, program_id CHAR(36) NOT NULL,
    position INT UNSIGNED NOT NULL, session_name VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL, sets INT UNSIGNED NOT NULL,
    repetitions VARCHAR(100) NOT NULL, rest_seconds INT UNSIGNED NOT NULL,
    video_url VARCHAR(2000) NULL,
    workout_days JSON NULL,
    workout_weeks JSON NULL,
    FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE,
    UNIQUE KEY program_position (program_id, position)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS program_measurements (
    program_id CHAR(36) PRIMARY KEY,
    measurement_id CHAR(36) NOT NULL UNIQUE,
    student_name VARCHAR(150) NOT NULL,
    student_mobile VARCHAR(20) NOT NULL,
    FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE,
    FOREIGN KEY (measurement_id) REFERENCES body_measurements(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS exercise_library (
    id CHAR(36) PRIMARY KEY,
    coach_id CHAR(36) NOT NULL,
    club_id CHAR(36) NOT NULL,
    name VARCHAR(150) NOT NULL,
    name_key VARCHAR(150) NOT NULL,
    video_url VARCHAR(2000) NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (coach_id) REFERENCES users(id),
    FOREIGN KEY (club_id) REFERENCES clubs(id),
    UNIQUE KEY coach_exercise_name (coach_id,name_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

export async function initializeDatabase() {
  for (const statement of schemaStatements) await pool.query(statement);
  const [previousRoleColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'previous_management_role'");
  if (!previousRoleColumns.length) {
    try { await pool.query('ALTER TABLE users ADD COLUMN previous_management_role VARCHAR(32) NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS coach_feedback (
    id CHAR(36) PRIMARY KEY,
    coach_id CHAR(36) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX coach_feedback_created (created_at,id),
    FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [coachAccessColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'coach_access_until'");
  if (!coachAccessColumns.length) {
    try { await pool.query('ALTER TABLE users ADD COLUMN coach_access_until DATETIME NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  await pool.query(`UPDATE users u JOIN roles r ON r.id=u.role_id
    SET u.coach_access_until=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY)
    WHERE r.name='coach' AND u.coach_access_until IS NULL`);
  const [muscleColumns] = await pool.query("SHOW COLUMNS FROM exercise_library LIKE 'target_muscles'");
  if (!muscleColumns.length) {
    try { await pool.query('ALTER TABLE exercise_library ADD COLUMN target_muscles JSON NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS exercise_requests (
    id CHAR(36) PRIMARY KEY,
    coach_id CHAR(36) NOT NULL,
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [sourceColumns] = await pool.query("SHOW COLUMNS FROM body_measurements LIKE 'source'");
  if (!sourceColumns.length) {
    try { await pool.query("ALTER TABLE body_measurements ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT 'legacy'"); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS supplement_plans (
    coach_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL, items JSON NOT NULL,
    PRIMARY KEY (coach_id, student_id),
    FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [supplementTitle] = await pool.query("SHOW COLUMNS FROM supplement_plans LIKE 'title'");
  if (!supplementTitle.length) {
    try { await pool.query("ALTER TABLE supplement_plans ADD COLUMN title VARCHAR(150) NOT NULL DEFAULT 'برنامه مکمل'"); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  const [supplementValidity] = await pool.query("SHOW COLUMNS FROM supplement_plans LIKE 'valid_until'");
  if (!supplementValidity.length) {
    try { await pool.query('ALTER TABLE supplement_plans ADD COLUMN valid_until DATE NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS nutrition_plans (
    coach_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL, meals JSON NOT NULL,
    valid_until DATE NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (coach_id, student_id),
    FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [nutritionValidity] = await pool.query("SHOW COLUMNS FROM nutrition_plans LIKE 'valid_until'");
  const [nutritionTitle] = await pool.query("SHOW COLUMNS FROM nutrition_plans LIKE 'title'");
  if (!nutritionTitle.length) {
    try { await pool.query('ALTER TABLE nutrition_plans ADD COLUMN title VARCHAR(150) NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  const [nutritionCreatedAt] = await pool.query("SHOW COLUMNS FROM nutrition_plans LIKE 'created_at'");
  if (!nutritionCreatedAt.length) {
    try { await pool.query('ALTER TABLE nutrition_plans ADD COLUMN created_at TIMESTAMP NULL DEFAULT NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  if (!nutritionValidity.length) {
    try { await pool.query('ALTER TABLE nutrition_plans ADD COLUMN valid_until DATE NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  for (const table of ['program_exercises', 'exercise_library']) {
    const [columns] = await pool.query("SHOW COLUMNS FROM ?? LIKE 'notes'", [table]);
    if (columns.length) {
      try { await pool.query('ALTER TABLE ?? DROP COLUMN notes', [table]); }
      catch (error) { if (error.code !== 'ER_CANT_DROP_FIELD_OR_KEY') throw error; }
    }
  }
  const [supersetColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'superset'");
  const [setTypeColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'set_type'");
  if (!setTypeColumns.length) {
    try { await pool.query('ALTER TABLE program_exercises ADD COLUMN set_type VARCHAR(10) NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  const [setLoadColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'set_load'");
  const [setDescriptionColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'set_description'");
  if (!setDescriptionColumns.length) {
    try { await pool.query('ALTER TABLE program_exercises ADD COLUMN set_description TEXT NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  if (!setLoadColumns.length) {
    try { await pool.query('ALTER TABLE program_exercises ADD COLUMN set_load VARCHAR(80) NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  if (!supersetColumns.length) {
    try { await pool.query('ALTER TABLE program_exercises ADD COLUMN superset SMALLINT UNSIGNED NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  const [startColumns] = await pool.query("SHOW COLUMNS FROM programs LIKE 'started_at'");
  const [[programStatusColumn]] = await pool.query("SHOW COLUMNS FROM programs LIKE 'status'");
  if (!programStatusColumn.Type.includes("'pending'")) {
    await pool.query("ALTER TABLE programs MODIFY status ENUM('active','completed','cancelled','pending') NOT NULL DEFAULT 'active'");
  }
  if (!startColumns.length) {
    try { await pool.query('ALTER TABLE programs ADD COLUMN started_at TIMESTAMP NULL'); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }

  const [measurementColumns] = await pool.execute(
    "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='body_measurements'",
  );
  const existingColumns = new Set(measurementColumns.map(column => column.name));
  for (const column of ['height', 'arm_size', 'hip_size', 'thigh_size', 'calf_size']) {
    if (!existingColumns.has(column)) {
      try {
        await pool.query('ALTER TABLE body_measurements ADD COLUMN ?? DECIMAL(6,2) NULL', [column]);
      } catch (error) {
        if (error.code !== 'ER_DUP_FIELDNAME') throw error;
      }
    }
  }
  const [dayColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'workout_days'");
  if (!dayColumns.length) {
    try {
      await pool.query('ALTER TABLE program_exercises ADD COLUMN workout_days JSON NULL');
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }
  }
  const [weekColumns] = await pool.query("SHOW COLUMNS FROM program_exercises LIKE 'workout_weeks'");
  if (!weekColumns.length) {
    try {
      await pool.query('ALTER TABLE program_exercises ADD COLUMN workout_weeks JSON NULL');
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }
  }
  const [weekCountColumns] = await pool.query("SHOW COLUMNS FROM program_details LIKE 'week_count'");
  if (!weekCountColumns.length) {
    try {
      await pool.query('ALTER TABLE program_details ADD COLUMN week_count SMALLINT UNSIGNED NULL');
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }
  }
  const [revisionColumns] = await pool.query("SHOW COLUMNS FROM program_details LIKE 'revision'");
  if (!revisionColumns.length) {
    try {
      await pool.query('ALTER TABLE program_details ADD COLUMN revision INT UNSIGNED NOT NULL DEFAULT 1');
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }
  }

  await pool.execute('INSERT IGNORE INTO roles (id, name) VALUES (?, ?)', [1, 'admin']);
  await pool.execute('INSERT IGNORE INTO roles (id, name) VALUES (?, ?)', [2, 'coach']);
  await pool.execute('INSERT IGNORE INTO roles (id, name) VALUES (?, ?)', [3, 'student']);
  await pool.execute("INSERT IGNORE INTO roles (name) VALUES ('superadmin')");
  await migrateToCoachAccounts(pool);

  const [existingUsers] = await pool.execute('SELECT id FROM users WHERE mobile = ? LIMIT 1', [config.demoPhone]);
  if (existingUsers.length) return;

  const clubId = randomUUID();
  await pool.execute('INSERT INTO clubs (id, name, address) VALUES (?, ?, ?)', [
    clubId,
    'حساب مربی نمونه',
    'تهران',
  ]);
  const passwordHash = await bcrypt.hash(config.demoPassword, 12);
  await pool.execute(
    `INSERT INTO users (id, club_id, role_id, name, mobile, password_hash, status, coach_access_until)
     VALUES (?, ?, ?, ?, ?, ?, 'active', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))`,
    [randomUUID(), clubId, 2, 'مربی نمونه', config.demoPhone, passwordHash],
  );
}
