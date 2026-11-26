const Problem = require("../models/problem");
const Submission = require("../models/submission");
const User = require("../models/user");
const { STATUS, runAgainst, errorFor } = require("../utils/problemUtility");

const normalizeLanguage = (language) => (language === 'cpp' ? 'c++' : language);

// Turn raw Judge0 results into a verdict.
// Judge0: 3 = Accepted, 4 = Wrong Answer, 5 = TLE, 6 = Compile error, 7+ = runtime errors.
const summarize = (testResult) => {
  let testCasesPassed = 0;
  let runtime = 0;
  let memory = 0;
  let status = 'accepted';
  let errorMessage = null;

  for (const test of testResult) {
    runtime += parseFloat(test.time) || 0;
    memory = Math.max(memory, test.memory || 0);

    if (test.status_id === STATUS.ACCEPTED) {
      testCasesPassed++;
      continue;
    }

    if (test.status_id === STATUS.WRONG_ANSWER) {
      if (status === 'accepted') status = 'wrong';
    } else {
      status = 'error';
    }
    if (!errorMessage) errorMessage = errorFor(test);
  }

  return {
    testCasesPassed,
    runtime: Number(runtime.toFixed(3)),
    memory,
    status,
    errorMessage,
  };
};

const submitCode = async (req, res) => {
  let submittedResult;
  try {
    const userId = req.result._id;
    const problemId = req.params.id;
    let { code, language } = req.body;

    if (!userId || !code || !problemId || !language)
      return res.status(400).send("Some field missing");

    language = normalizeLanguage(language);

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).send("Problem not found");

    submittedResult = await Submission.create({
      userId,
      problemId,
      code,
      language,
      status: 'pending',
      testCasesTotal: problem.hiddenTestCases.length
    });

    const testResult = await runAgainst(code, language, problem.hiddenTestCases);
    const verdict = summarize(testResult);

    Object.assign(submittedResult, verdict, { errorMessage: verdict.errorMessage || '' });
    await submittedResult.save();

    // Only an accepted submission counts as solved. $addToSet avoids duplicates.
    if (verdict.status === 'accepted') {
      await User.updateOne({ _id: userId }, { $addToSet: { problemSolved: problem._id } });
    }

    res.status(201).json({
      accepted: verdict.status === 'accepted',
      status: verdict.status,
      error: verdict.errorMessage,
      totalTestCases: submittedResult.testCasesTotal,
      passedTestCases: verdict.testCasesPassed,
      runtime: verdict.runtime,
      memory: verdict.memory
    });
  } catch (err) {
    if (submittedResult) {
      submittedResult.status = 'error';
      submittedResult.errorMessage = String(err.message || err);
      await submittedResult.save().catch(() => {});
    }
    res.status(500).send("Internal Server Error " + err);
  }
};

const runCode = async (req, res) => {
  try {
    const userId = req.result._id;
    const problemId = req.params.id;
    let { code, language } = req.body;

    if (!userId || !code || !problemId || !language)
      return res.status(400).send("Some field missing");

    language = normalizeLanguage(language);

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).send("Problem not found");

    const testResult = await runAgainst(code, language, problem.visibleTestCases);
    const verdict = summarize(testResult);

    res.status(201).json({
      success: verdict.status === 'accepted',
      status: verdict.status,
      error: verdict.errorMessage,
      testCases: testResult.map((t) => ({
        stdin: t.stdin,
        expected_output: t.expected_output,
        stdout: t.stdout,
        status_id: t.status_id,
        status: t.status?.description,
        time: t.time,
        memory: t.memory,
        error: t.status_id === STATUS.ACCEPTED ? null : errorFor(t),
      })),
      runtime: verdict.runtime,
      memory: verdict.memory
    });
  } catch (err) {
    res.status(500).send("Internal Server Error " + err);
  }
};

module.exports = { submitCode, runCode };
