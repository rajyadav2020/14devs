const express = require('express');

const problemRouter = express.Router();
const adminMiddleware = require("../middleware/adminMiddleware");
const userMiddleware = require("../middleware/userMiddleware");
const {
  createProblem, updateProblem, deleteProblem, getProblemById, getFullProblem,
  getAllProblem, solvedAllProblembyUser, submittedProblem
} = require("../controllers/userProblem");
const { getBookmarks, toggleBookmark } = require("../controllers/userFeatures");

// Admin
problemRouter.post("/create", adminMiddleware, createProblem);
problemRouter.put("/update/:id", adminMiddleware, updateProblem);
problemRouter.delete("/delete/:id", adminMiddleware, deleteProblem);
problemRouter.get("/admin/:id", adminMiddleware, getFullProblem);

// User
problemRouter.get("/problemById/:id", userMiddleware, getProblemById);
problemRouter.get("/getAllProblem", userMiddleware, getAllProblem);
problemRouter.get("/problemSolvedByUser", userMiddleware, solvedAllProblembyUser);
problemRouter.get("/submittedProblem/:pid", userMiddleware, submittedProblem);

// Saved problems
problemRouter.get("/bookmarks", userMiddleware, getBookmarks);
problemRouter.post("/bookmark/:id", userMiddleware, toggleBookmark);

module.exports = problemRouter;
