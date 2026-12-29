const db = require("./src/config/db");
const sequelize = db.sequelize || db.default || db;

(async () => {
  await sequelize.authenticate();

  const [rows] = await sequelize.query(
    `SELECT id, login_id, email, role, status, is_archived, failed_attempts, locked_until, force_password_reset, substr(password_hash, 1, 10) AS hash_prefix
     FROM User WHERE login_id = ?`,
    { replacements: ["STU26-1634ME-001"] }
  );
  console.log("User row:", rows);

  let bcrypt;
  try {
    bcrypt = require("bcryptjs");
  } catch {
    console.error("bcryptjs not found in backend/node_modules");
    await sequelize.close();
    return;
  }

  const newHash = bcrypt.hashSync("Asm@1234", 10);
  await sequelize.query(
    `UPDATE User
     SET password_hash = ?, status = 'active', is_archived = 0, failed_attempts = 0, locked_until = NULL
     WHERE login_id = ?`,
    { replacements: [newHash, "STU26-1634ME-001"] }
  );

  console.log("Updated password_hash with bcryptjs for STU26-1634ME-001");
  await sequelize.close();
})();
