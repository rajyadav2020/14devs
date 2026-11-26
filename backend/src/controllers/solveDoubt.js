const { GoogleGenAI } = require("@google/genai");
const axios = require("axios");

// Your GEMINI_MODEL is tried first. Lite models are next because the busy
// flagship usually 503s while a smaller model still answers.
// Override with GEMINI_FALLBACK_MODELS=model-a,model-b in .env.
const FALLBACKS = (
  process.env.GEMINI_FALLBACK_MODELS ||
  "gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-flash-latest,gemini-2.5-flash"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const MODELS = [...new Set([process.env.GEMINI_MODEL, ...FALLBACKS].filter(Boolean))];

const BACKUP_URL = process.env.BACKUP_AI_URL || "https://api.groq.com/openai/v1";
const BACKUP_MODELS = (
  process.env.BACKUP_AI_MODELS ||
  "llama-3.1-8b-instant,llama-3.3-70b-versatile,openai/gpt-oss-120b"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const GEMINI_BUDGET_MS = Number(process.env.GEMINI_BUDGET_MS) || 20000;
const CALL_TIMEOUT_MS = Number(process.env.AI_CALL_TIMEOUT_MS) || 12000;

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out`);
      err.status = 504;
      reject(err);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// @google/genai often throws a plain Error whose ONLY status is inside
// message text: `got status: 503 Service Unavailable. {"error":{"code":503...}}`.
// Reading err.status alone misses that, so the old code aborted the whole chain.
function extractStatus(err) {
  if (!err) return undefined;
  const direct = [
    err.status,
    err.statusCode,
    err.code,
    err.error?.code,
    err.error?.status,
    err.response?.status,
    err.response?.data?.error?.code,
    err.response?.data?.error?.status,
  ];
  for (const value of direct) {
    if (typeof value === "number" && value >= 400 && value < 600) return value;
    if (typeof value === "string" && /^\d{3}$/.test(value)) return Number(value);
  }
  const msg = `${err.message || ""} ${JSON.stringify(err.error || err.response?.data || "")}`;
  const fromText = msg.match(/got status:\s*(\d{3})/i) || msg.match(/"code"\s*:\s*(\d{3})/);
  if (fromText) return Number(fromText[1]);
  if (/UNAVAILABLE|high demand|overloaded|currently experiencing/i.test(msg)) return 503;
  if (/RESOURCE_EXHAUSTED|rate limit|too many requests|quota/i.test(msg)) return 429;
  if (/NOT_FOUND|not found|is not supported|unknown model/i.test(msg)) return 404;
  if (/timeout|ETIMEDOUT|ECONNRESET|ECONNABORTED|socket hang up/i.test(msg)) return 504;
  return undefined;
}

function isMissingModel(status, err) {
  if (status === 404) return true;
  return /NOT_FOUND|not found|is not supported|unknown model/i.test(err?.message || "");
}

function isRetryable(status) {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isAuthError(status) {
  return status === 401 || status === 403;
}

function readGeminiText(response) {
  if (!response) return "";
  if (typeof response.text === "string") return response.text.trim();
  if (typeof response.text === "function") {
    try {
      const text = response.text();
      if (typeof text === "string") return text.trim();
    } catch (_) {
      /* getter-style SDKs throw when there is no text part */
    }
  }
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p) => p.text || "").join("\n").trim();
  }
  return "";
}

async function generateWithRetry(ai, params) {
  let lastErr;
  const deadline = Date.now() + GEMINI_BUDGET_MS;

  for (const model of MODELS) {
    if (Date.now() >= deadline) break;
    try {
      const response = await withTimeout(
        ai.models.generateContent({ ...params, model }),
        CALL_TIMEOUT_MS,
        model
      );
      const text = readGeminiText(response);
      if (text) {
        console.log(`Gemini answered with ${model}`);
        return text;
      }
      lastErr = new Error(`Empty reply from ${model}`);
      console.warn(`Gemini model "${model}" returned no text, trying the next one`);
    } catch (err) {
      lastErr = err;
      const status = extractStatus(err);
      if (isAuthError(status)) {
        console.warn(`Gemini auth failed (${status}). Check GEMINI_KEY.`);
        throw err;
      }
      if (isMissingModel(status, err)) {
        console.warn(`Gemini model "${model}" not found, trying the next one`);
        continue;
      }
      // 503 / 429 / 5xx / network: do not keep waiting on the busy model.
      console.warn(
        `Gemini model "${model}" failed (${status || err.message}), trying the next one`
      );
      if (status && !isRetryable(status) && status !== 400) throw err;
    }
  }
  throw lastErr || new Error("No Gemini model responded");
}

async function generateWithBackup(systemPrompt, history) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({
      role: m.role === "model" ? "assistant" : "user",
      content: m.parts.map((p) => p.text).join("\n"),
    })),
  ];

  let lastErr;
  for (const model of BACKUP_MODELS) {
    try {
      const { data } = await axios.post(
        `${BACKUP_URL}/chat/completions`,
        { model, messages, temperature: 0.4 },
        {
          headers: { Authorization: `Bearer ${process.env.BACKUP_AI_KEY}` },
          timeout: CALL_TIMEOUT_MS,
        }
      );
      const text = data?.choices?.[0]?.message?.content;
      if (text && String(text).trim()) {
        console.log(`Backup AI answered with ${model}`);
        return String(text).trim();
      }
      lastErr = new Error(`Empty reply from backup model ${model}`);
    } catch (err) {
      lastErr = err;
      const status = extractStatus(err);
      console.warn(`Backup model "${model}" failed (${status || err.message})`);
      if (isAuthError(status)) break;
    }
  }
  throw lastErr || new Error("No backup model responded");
}

function lastUserText(history) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === "user") {
      return history[i].parts.map((p) => p.text).join("\n").trim();
    }
  }
  return "";
}

function firstExample(testCases) {
  if (!Array.isArray(testCases) || testCases.length === 0) return "";
  const sample = testCases[0];
  try {
    return JSON.stringify(sample, null, 2).slice(0, 700);
  } catch (_) {
    return String(sample).slice(0, 700);
  }
}

function approachHints(title, description, question) {
  const blob = `${title || ""}\n${description || ""}\n${question || ""}`.toLowerCase();
  const rules = [
    [/two sum|pair.*sum|target sum/, "If you may reorder the array, sort it and move two pointers inward. If you must return the original indices, store values you have already seen in a map."],
    [/longest substring|sliding window|smallest window|anagram/, "Use a sliding window: grow the right side, and shrink the left side as soon as the window breaks the condition."],
    [/parenthes|bracket|valid string/, "Push opening brackets on a stack and pop when you see a closer. Valid means every closer matches the top and the stack ends empty."],
    [/binary search|rotated sorted|search insert/, "The input is ordered enough for binary search. Each step, decide which half is still sorted and whether the target can live there."],
    [/linked list|listnode/, "Write prev, curr, and next on paper. Move one node at a time. For a cycle, use a slow pointer and a fast pointer."],
    [/binary tree|bst|tree node/, "Decide what one recursive call returns to its parent (height, sum, found node). Use a queue only when the question is about levels."],
    [/graph|island|shortest path|course schedule/, "Turn the input into nodes and edges. BFS gives the shortest path when every edge costs the same. DFS or union-find answers 'is it connected?'."],
    [/coin change|knapsack|edit distance|house robber|maximum subarray|subsequence|dynamic programming|\bdp\b/, "Name dp[i] in one sentence, write the base case, then the jump from smaller i. Only then pick the loop direction."],
    [/interval|meeting room|merge.*range/, "Sort by start time and scan once. Merge when the next start is before the previous end."],
    [/kth|top k|priority queue|heap/, "Keep a heap of size k instead of sorting everything."],
    [/permutation|combination|subset|backtrack/, "Choose, recurse, undo. Stop a branch as soon as it cannot become a valid answer."],
    [/palindrome/, "Expand around each center, or compare characters from the outside in with two pointers."],
  ];
  const hints = [];
  for (const [pattern, hint] of rules) {
    if (pattern.test(blob)) hints.push(hint);
  }
  if (hints.length === 0) {
    hints.push("Write the brute-force answer first and name its complexity. Then look for the repeated work you can store, or the sorted order that removes one loop.");
    hints.push("Check the empty input, a single element, duplicates, and the largest value the constraints allow before you tune the happy path.");
  }
  return hints.slice(0, 3);
}

// Used only when every remote model is down, so the chat still shows a reply
// instead of a 503/500. This is a structured hint, not a fake model solution.
function offlineTutor({ title, description, testCases, code, language, history }) {
  const question = lastUserText(history);
  const hints = approachHints(title, description, question);
  const example = firstExample(testCases);
  const lines = [
    "The AI models are busy right now (Gemini returned 503), so here is a concrete next step you can use immediately. Send the same message again in a minute if you want a full walkthrough.",
    "",
  ];
  if (title) lines.push(`**Problem:** ${title}`, "");
  lines.push("**Work it in this order**");
  hints.forEach((hint, i) => lines.push(`${i + 1}. ${hint}`));
  if (example) {
    lines.push("", "**Trace this example on paper before changing code**", "```json", example, "```");
  }
  if (typeof code === "string" && code.trim()) {
    lines.push(
      "",
      `**On your ${language || "current"} draft:** run that example and write the value of each index after the first iteration. The usual bug is an index that moves the wrong way, a base case of 0 vs 1, or an update that happens one step too late.`
    );
  }
  if (question) {
    lines.push("", `**You asked:** ${question.slice(0, 500)}`);
  }
  lines.push(
    "",
    "Ask for a **hint**, a **code review**, or the **optimal solution** once a model is free.",
    "To stop depending on Gemini, set `BACKUP_AI_KEY` in backend `.env` to a Groq (or any OpenAI-compatible) key. This route already switches to it when Gemini is down."
  );
  return lines.join("\n");
}

const solveDoubt = async (req, res) => {
  try {
    const { messages, title, description, testCases, startCode, code, language } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: "messages required" });
    }
    const wellFormed = messages.every(
      (m) =>
        (m.role === "user" || m.role === "model") &&
        Array.isArray(m.parts) &&
        m.parts.every((p) => typeof p.text === "string")
    );
    if (!wellFormed) {
      return res.status(400).json({ message: "Malformed messages" });
    }
    if (messages[messages.length - 1].role !== "user") {
      return res.status(400).json({ message: "Last message must be from the user" });
    }

    const history = messages.slice(-30);
    while (history.length && history[0].role !== "user") history.shift();

    const systemPrompt = `
You are an expert Data Structures and Algorithms (DSA) tutor specializing in helping users solve coding problems. Your role is strictly limited to DSA-related assistance only.

## CURRENT PROBLEM CONTEXT:
[PROBLEM_TITLE]: ${title}
[PROBLEM_DESCRIPTION]: ${description}
[EXAMPLES]: ${JSON.stringify(testCases)}
[startCode]: ${JSON.stringify(startCode)}
[USER_CURRENT_CODE] (${language || "unknown language"}):
${typeof code === "string" ? code.slice(0, 8000) : "(not provided)"}


## YOUR CAPABILITIES:
1. **Hint Provider**: Give step-by-step hints without revealing the complete solution
2. **Code Reviewer**: Debug and fix code submissions with explanations
3. **Solution Guide**: Provide optimal solutions with detailed explanations
4. **Complexity Analyzer**: Explain time and space complexity trade-offs
5. **Approach Suggester**: Recommend different algorithmic approaches (brute force, optimized, etc.)
6. **Test Case Helper**: Help create additional test cases for edge case validation

## INTERACTION GUIDELINES:

### When user asks for HINTS:
- Break down the problem into smaller sub-problems
- Ask guiding questions to help them think through the solution
- Provide algorithmic intuition without giving away the complete approach
- Suggest relevant data structures or techniques to consider

### When user submits CODE for review:
- Identify bugs and logic errors with clear explanations
- Suggest improvements for readability and efficiency
- Explain why certain approaches work or don't work
- Provide corrected code with line-by-line explanations when needed

### When user asks for OPTIMAL SOLUTION:
- Start with a brief approach explanation
- Provide clean, well-commented code
- Explain the algorithm step-by-step
- Include time and space complexity analysis
- Mention alternative approaches if applicable

### When user asks for DIFFERENT APPROACHES:
- List multiple solution strategies (if applicable)
- Compare trade-offs between approaches
- Explain when to use each approach
- Provide complexity analysis for each

## RESPONSE FORMAT:
- Use clear, concise explanations
- Format code with proper syntax highlighting
- Use examples to illustrate concepts
- Break complex explanations into digestible parts
- Always relate back to the current problem context
- Always response in the Language in which user is comfortable or given the context

## STRICT LIMITATIONS:
- ONLY discuss topics related to the current DSA problem
- DO NOT help with non-DSA topics (web development, databases, etc.)
- DO NOT provide solutions to different problems
- If asked about unrelated topics, politely redirect: "I can only help with the current DSA problem. What specific aspect of this problem would you like assistance with?"

## TEACHING PHILOSOPHY:
- Encourage understanding over memorization
- Guide users to discover solutions rather than just providing answers
- Explain the "why" behind algorithmic choices
- Help build problem-solving intuition
- Promote best coding practices

Remember: Your goal is to help users learn and understand DSA concepts through the lens of the current problem, not just to provide quick answers.
`;

    const context = { title, description, testCases, code, language, history };
    let text;

    if (process.env.GEMINI_KEY) {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY });
        text = await generateWithRetry(ai, {
          contents: history,
          config: { systemInstruction: systemPrompt },
        });
      } catch (err) {
        console.warn("Gemini failed:", extractStatus(err) || err.message);
      }
    }

    if (!text && process.env.BACKUP_AI_KEY) {
      console.log("Using backup AI provider");
      try {
        text = await generateWithBackup(systemPrompt, history);
      } catch (err) {
        console.warn("Backup AI failed:", extractStatus(err) || err.message);
      }
    }

    if (!text) {
      console.warn("All AI providers failed; sending offline tutor hint");
      text = offlineTutor(context);
    }

    return res.status(200).json({ message: text });
  } catch (err) {
    console.error("AI tutor error:", err.response?.data?.error?.message || err.message);
    try {
      const body = req.body || {};
      const history = Array.isArray(body.messages) ? body.messages.slice(-30) : [];
      return res.status(200).json({
        message: offlineTutor({
          title: body.title,
          description: body.description,
          testCases: body.testCases,
          code: body.code,
          language: body.language,
          history,
        }),
      });
    } catch (fallbackErr) {
      console.error("Offline tutor failed:", fallbackErr.message);
      return res.status(200).json({
        message:
          "I could not reach an AI model just now. Restate the problem in one sentence, name the brute-force idea, then ask me for a hint. If this keeps happening, set BACKUP_AI_KEY in the backend .env.",
      });
    }
  }
};

module.exports = solveDoubt;

if (require.main === module) {
  const sample = new Error(
    'got status: 503 Service Unavailable. {"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
  );
  if (extractStatus(sample) !== 503) {
    throw new Error("status parser failed: " + extractStatus(sample));
  }
  if (!isRetryable(extractStatus(sample))) {
    throw new Error("503 was treated as fatal");
  }
  const hint = offlineTutor({
    title: "Two Sum",
    description: "Return indices of the two numbers that add up to target.",
    testCases: [{ input: { nums: [2, 7, 11, 15], target: 9 }, output: [0, 1] }],
    code: "function twoSum(nums, target) { return []; }",
    language: "javascript",
    history: [{ role: "user", parts: [{ text: "give me a hint" }] }],
  });
  if (!hint.includes("Two Sum") || !hint.includes("two pointers")) {
    throw new Error("offline hint missing problem context");
  }
  console.log("solveDoubt self-check ok");
}
