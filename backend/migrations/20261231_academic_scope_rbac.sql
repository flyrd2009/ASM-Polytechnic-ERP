CREATE TABLE IF NOT EXISTS academic_scope_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  academic_session VARCHAR(20) NOT NULL,
  scope_type VARCHAR(30) NOT NULL,
  branch_code VARCHAR(32),
  year_num INTEGER,
  semester_num INTEGER,
  subject_id INTEGER,
  can_manage_mapping INTEGER NOT NULL DEFAULT 0,
  can_edit_students INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scope_user_session
  ON academic_scope_assignments(user_id, academic_session, is_active);

CREATE TABLE IF NOT EXISTS student_semester_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  academic_session VARCHAR(20) NOT NULL,
  semester_num INTEGER NOT NULL,
  branch_code VARCHAR(32) NOT NULL,
  outcome_status VARCHAR(24) NOT NULL,
  attendance_pct REAL,
  remarks TEXT,
  promoted_by INTEGER REFERENCES users(id),
  promoted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id, academic_session, semester_num)
);

CREATE TABLE IF NOT EXISTS academic_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  action VARCHAR(64) NOT NULL,
  academic_session VARCHAR(20) NOT NULL,
  target_branch_code VARCHAR(32),
  target_year INTEGER,
  payload_json TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
