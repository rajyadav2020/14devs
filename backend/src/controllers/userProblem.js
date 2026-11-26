const { STATUS, runAgainst, errorFor } = require("../utils/problemUtility");
const Problem = require("../models/problem");
const User = require("../models/user");
const Submission = require("../models/submission");
const SolutionVideo = require("../models/solutionVideo");
const mongoose = require('mongoose');

const isId = (id) => mongoose.Types.ObjectId.isValid(id);

// Every reference solution must pass every visible AND hidden test case,
// otherwise the problem would be unsolvable. Returns an error string or null.
const validateReferenceSolutions = async ({ referenceSolution, visibleTestCases = [], hiddenTestCases = [] }) => {
  if (!Array.isArray(referenceSolution) || referenceSolution.length === 0)
    return "At least one reference solution is required";

  const allCases = [...visibleTestCases, ...hiddenTestCases];
  if (allCases.length === 0) return "At least one test case is required";

  for (const { language, completeCode } of referenceSolution) {
    const results = await runAgainst(completeCode, language, allCases);
    const failedIndex = results.findIndex((t) => t.status_id !== STATUS.ACCEPTED);
    if (failedIndex !== -1) {
      const failed = results[failedIndex];
      const detail = errorFor(failed) || `expected "${failed.expected_output}", got "${failed.stdout}"`;
      return `${language} reference solution failed test case ${failedIndex + 1}: ${detail}`;
    }
  }
  return null;
};

const createProblem = async (req, res) => {
  try {
    const problemError = await validateReferenceSolutions(req.body);
    if (problemError) return res.status(400).send(problemError);

    await Problem.create({
      ...req.body,
      problemCreator: req.result._id
    });

    res.status(201).send("Problem Saved Successfully");
  } catch (err) {
    res.status(400).send("Error: " + (err.message || err));
  }
};

const updateProblem = async (req, res) => {
  const { id } = req.params;

  try {
    if (!id || !isId(id)) return res.status(400).send("Missing or invalid ID");

    const DsaProblem = await Problem.findById(id);
    if (!DsaProblem) return res.status(404).send("ID is not present in server");

    const problemError = await validateReferenceSolutions(req.body);
    if (problemError) return res.status(400).send(problemError);

    // Never let the client reassign the creator
    const { problemCreator, _id, ...update } = req.body;
    const newProblem = await Problem.findByIdAndUpdate(id, update, { runValidators: true, new: true });

    res.status(200).send(newProblem);
  } catch (err) {
    res.status(500).send("Error: " + (err.message || err));
  }
};

const deleteProblem = async (req, res) => {
  const { id } = req.params;
  try {
    if (!id || !isId(id)) return res.status(400).send("ID is Missing");

    const deletedProblem = await Problem.findByIdAndDelete(id);
    if (!deletedProblem) return res.status(404).send("Problem is Missing");

    // Clean up everything that referenced the problem
    await Promise.all([
      Submission.deleteMany({ problemId: id }),
      User.updateMany({}, { $pull: { problemSolved: deletedProblem._id, bookmarks: deletedProblem._id } }),
      SolutionVideo.deleteMany({ problemId: id }),
    ]);

    res.status(200).send("Successfully Deleted");
  } catch (err) {
    res.status(500).send("Error: " + (err.message || err));
  }
};

const getProblemById = async (req, res) => {
  const { id } = req.params;
  try {
    if (!id || !isId(id)) return res.status(400).send("ID is Missing");

    const getProblem = await Problem.findById(id)
      .select('_id title description difficulty tags visibleTestCases startCode referenceSolution');

    if (!getProblem) return res.status(404).send("Problem is Missing");

    const video = await SolutionVideo.findOne({ problemId: id });

    if (video) {
      return res.status(200).send({
        ...getProblem.toObject(),
        secureUrl: video.secureUrl,
        thumbnailUrl: video.thumbnailUrl,
        duration: video.duration,
      });
    }

    res.status(200).send(getProblem);
  } catch (err) {
    res.status(500).send("Error: " + (err.message || err));
  }
};

// Admin only: full problem including hidden test cases (used by the edit form)
const getFullProblem = async (req, res) => {
  const { id } = req.params;
  try {
    if (!id || !isId(id)) return res.status(400).send("ID is Missing");
    const problem = await Problem.findById(id);
    if (!problem) return res.status(404).send("Problem is Missing");
    res.status(200).send(problem);
  } catch (err) {
    res.status(500).send("Error: " + (err.message || err));
  }
};

const getAllProblem = async (req, res) => {
  try {
    const problems = await Problem.find({}).select('_id title difficulty tags').lean();

    const videoIds = await SolutionVideo.distinct('problemId');
    const withVideo = new Set(videoIds.map(String));

    // An empty list is a valid answer, not an error
    res.status(200).send(problems.map((p) => ({ ...p, hasVideo: withVideo.has(String(p._id)) })));
  } catch (err) {
    res.status(500).send("Error: " + (err.message || err));
  }
};

const solvedAllProblembyUser = async (req, res) => {
  try {
    const user = await User.findById(req.result._id).populate({
      path: "problemSolved",
      select: "_id title difficulty tags"
    });

    // populate yields null for problems that were deleted
    res.status(200).send((user?.problemSolved || []).filter(Boolean));
  } catch (err) {
    res.status(500).send("Server Error");
  }
};

const submittedProblem = async (req, res) => {
  try {
    const userId = req.result._id;
    const problemId = req.params.pid;
    if (!isId(problemId)) return res.status(400).send("Invalid problem id");

    const ans = await Submission.find({ userId, problemId }).sort({ createdAt: -1 });
    return res.status(200).send(ans);
  } catch (err) {
    return res.status(500).send("Internal Server Error");
  }
};

module.exports = { createProblem, updateProblem, deleteProblem, getProblemById, getFullProblem, getAllProblem, solvedAllProblembyUser, submittedProblem };
