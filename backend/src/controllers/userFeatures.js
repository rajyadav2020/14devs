const mongoose = require('mongoose');
const Problem = require('../models/problem');
const Submission = require('../models/submission');
const User = require('../models/user');

const isId = (id) => mongoose.Types.ObjectId.isValid(id);

const safeTimezone = (tz) => {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
};

// ---------- Saved problems (bookmarks) ----------

const getBookmarks = async (req, res) => {
  try {
    res.status(200).send((req.result.bookmarks || []).map(String));
  } catch (err) {
    res.status(500).send("Couldn't load saved problems");
  }
};

const toggleBookmark = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).send("Invalid problem id");

    const exists = await Problem.exists({ _id: id });
    if (!exists) return res.status(404).send("Problem not found");

    const saved = (req.result.bookmarks || []).some((b) => b.equals(id));
    const update = saved ? { $pull: { bookmarks: id } } : { $addToSet: { bookmarks: id } };
    const user = await User.findByIdAndUpdate(req.result._id, update, { new: true });

    res.status(200).json({ bookmarked: !saved, bookmarks: user.bookmarks.map(String) });
  } catch (err) {
    res.status(500).send("Couldn't update saved problems");
  }
};

// ---------- Profile & activity ----------

const getProfile = async (req, res) => {
  try {
    const userId = req.result._id;
    const timezone = safeTimezone(String(req.query.tz || 'UTC'));
    const since = new Date();
    since.setDate(since.getDate() - 371); // ~53 weeks for the heatmap

    const [user, totalsAgg, languages, activity, recent, problemCounts] = await Promise.all([
      User.findById(userId).populate({ path: 'problemSolved', select: 'difficulty' }),
      Submission.aggregate([
        { $match: { userId } },
        { $group: { _id: null, total: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0] } } } },
      ]),
      Submission.aggregate([
        { $match: { userId } },
        { $group: { _id: '$language', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Submission.aggregate([
        { $match: { userId, createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone } },
            count: { $sum: 1 },
            accepted: { $sum: { $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Submission.find({ userId })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('problemId status language createdAt runtime')
        .populate({ path: 'problemId', select: 'title difficulty' }),
      Problem.aggregate([{ $group: { _id: '$difficulty', count: { $sum: 1 } } }]),
    ]);

    const solved = { easy: 0, medium: 0, hard: 0 };
    for (const p of (user?.problemSolved || []).filter(Boolean)) {
      if (solved[p.difficulty] !== undefined) solved[p.difficulty]++;
    }
    const totalProblems = { easy: 0, medium: 0, hard: 0 };
    for (const p of problemCounts) totalProblems[p._id] = p.count;

    const totals = totalsAgg[0] || { total: 0, accepted: 0 };

    res.status(200).json({
      user: {
        firstName: user.firstName,
        lastName: user.lastName,
        emailId: user.emailId,
        role: user.role,
        memberSince: user.createdAt,
      },
      timezone,
      submissions: {
        total: totals.total,
        accepted: totals.accepted,
        acceptanceRate: totals.total ? Math.round((totals.accepted / totals.total) * 100) : 0,
      },
      solved: { ...solved, total: solved.easy + solved.medium + solved.hard },
      totalProblems,
      languages: languages.map((l) => ({ language: l._id, count: l.count })),
      activity: activity.map((a) => ({ date: a._id, count: a.count, accepted: a.accepted })),
      recent: recent
        .filter((r) => r.problemId) // skip deleted problems
        .map((r) => ({
          _id: r._id,
          problem: { _id: r.problemId._id, title: r.problemId.title, difficulty: r.problemId.difficulty },
          status: r.status,
          language: r.language,
          createdAt: r.createdAt,
        })),
    });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).send("Couldn't load your profile");
  }
};

module.exports = { getBookmarks, toggleBookmark, getProfile };
