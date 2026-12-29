/**
 * Idempotent index creator matched to actual SQLite/Sequelize table & column names.
 * Only skips tables not synced yet; warns on real column/SQL mismatches.
 */
async function ensurePerformanceIndexes(sequelize) {
  const indexes = [
    ["idx_session_user_active", "Session", "user_id, is_active"],
    ["idx_session_refresh_hash", "Session", "refresh_token_hash"],
    ["idx_session_prev_hash", "Session", "previous_refresh_token_hash"],
    ["idx_session_expires", "Session", "expires_at"],
    ["idx_announcement_role_created", "Announcement", "targetRole, created_at"],
    ["idx_announcement_branch_sem", "Announcement", "target_branch, target_semester"],
    ["idx_announcement_created", "Announcement", "created_at"],
    ["idx_user_role_status", "User", "role, status"],
    ["idx_student_user_id", "Student", "user_id"],
    ["idx_student_parent_id", "Student", "parentId"],
    ["idx_student_branch_sem", "Student", "branch, current_semester"],
    ["idx_parent_user_id", "Parent", "user_id"],
    ["idx_notification_recip_read_created", "Notification", "recipient_user_id, is_read, created_at"],
    ["idx_attendance_student_date", "AttendanceRecord", "student_id, date"],
    ["idx_fee_student_status", "FeeRecord", "student_id, status"],
    ["idx_leave_user_status", "LeaveApplication", "user_id, status"],
    ["idx_direct_messages_thread_created", "direct_messages", "thread_id, created_at"],
    ["idx_homework_branch_sem", "Homework", "branch, semester"],
    ["idx_homeworks_branch_sem", "homeworks", "branch, semester"],
    ["idx_push_sub_user", "PushSubscription", "user_id"],
    ["idx_complaints_status_created", "complaints", "status, created_at"],
    ["idx_complaints_created", "complaints", "created_at"],
    ["idx_approval_requests_status_created", "approval_requests", "status, created_at"],
    ["idx_approval_requests_created", "approval_requests", "created_at"],
    ["idx_library_books_branch_sem", "library_books", "branch, semester"],
    ["idx_library_issues_status_due", "library_issues", "status, due_date"],
    ["idx_library_issues_borrower_status", "library_issues", "borrower_user_id, status"],
  ];

  let ok = 0;
  let skipped = 0;
  for (const [name, table, cols] of indexes) {
    try {
      await sequelize.query(`CREATE INDEX IF NOT EXISTS "${name}" ON "${table}" (${cols});`);
      ok++;
    } catch (err) {
      const msg = String((err && err.message) || err);
      if (/no such table|does not exist/i.test(msg)) {
        skipped++;
      } else {
        console.warn(`Index skipped (${name} on ${table}): ${msg}`);
        skipped++;
      }
    }
  }
  console.log(`Performance indexes verified (${ok} active, ${skipped} skipped).`);
}

module.exports = { ensurePerformanceIndexes };
