const { Homework, User } = require("../models");
const { Op } = require("sequelize");

async function createHomework(req, res) {
  try {
    const { title, description, dueDate, branch, semester, subject, attachmentUrl } = req.body;

    if (!title || !description || !dueDate || !branch || !semester || !subject) {
      return res.status(400).json({ error: "All required fields (title, description, dueDate, branch, semester, subject) must be provided." });
    }

    const homework = await Homework.create({
      title,
      description,
      dueDate: new Date(dueDate),
      branch,
      semester: parseInt(semester),
      subject,
      attachmentUrl,
      postedByUserId: req.user.sub,
    });

    return res.status(201).json({
      message: "Homework assigned successfully.",
      homework,
    });
  } catch (err) {
    console.error("Error creating homework:", err);
    return res.status(500).json({ error: "Internal server error while assigning homework." });
  }
}

async function getHomework(req, res) {
  try {
    // If student, filter by their branch and semester
    if (req.user.role === "student") {
      const { Student } = require("../models");
      const student = await Student.findOne({ where: { userId: req.user.sub } });
      if (!student) return res.status(404).json({ error: "Student profile not found." });

      const homeworks = await Homework.findAll({
        where: {
          branch: student.branch,
          semester: student.currentSemester,
        },
        include: [{
          model: User,
          as: "postedBy",
          attributes: ["fullName", "role"],
        }],
        order: [["dueDate", "ASC"]],
      });
      return res.status(200).json({ homeworks });
    }

    // For Admin/Faculty, return all
    const homeworks = await Homework.findAll({
      include: [{
        model: User,
        as: "postedBy",
        attributes: ["fullName", "role"],
      }],
      order: [["dueDate", "ASC"]],
    });
    return res.status(200).json({ homeworks });
  } catch (err) {
    console.error("Error fetching homework:", err);
    return res.status(500).json({ error: "Internal server error while fetching homework." });
  }
}

async function deleteHomework(req, res) {
  try {
    const { id } = req.params;
    const homework = await Homework.findByPk(id);

    if (!homework) {
      return res.status(404).json({ error: "Homework not found." });
    }

    if (req.user.role !== "admin" && homework.postedByUserId !== req.user.sub) {
      return res.status(403).json({ error: "You do not have permission to delete this assignment." });
    }

    await homework.destroy();
    return res.status(200).json({ message: "Homework deleted successfully." });
  } catch (err) {
    console.error("Error deleting homework:", err);
    return res.status(500).json({ error: "Internal server error while deleting homework." });
  }
}

module.exports = {
  createHomework,
  getHomework,
  deleteHomework,
};
