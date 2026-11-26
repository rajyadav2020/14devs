const axios = require('axios');

const JUDGE0_URL = process.env.JUDGE0_URL || 'https://judge0-ce.p.rapidapi.com';
const JUDGE0_HOST = process.env.JUDGE0_HOST || 'judge0-ce.p.rapidapi.com';

// Judge0 status ids
const STATUS = {
    IN_QUEUE: 1,
    PROCESSING: 2,
    ACCEPTED: 3,
    WRONG_ANSWER: 4,
    TIME_LIMIT: 5,
    COMPILATION_ERROR: 6,
};

const getLanguageById = (lang = '') => {
    const language = {
        "c++": 54,
        "cpp": 54,
        "java": 62,
        "javascript": 63
    };

    return language[String(lang).toLowerCase()];
};

const headers = () => ({
    'x-rapidapi-key': process.env.JUDGE0_KEY,
    'x-rapidapi-host': JUDGE0_HOST,
    'Content-Type': 'application/json'
});

const encode = (value) =>
    value == null ? value : Buffer.from(String(value), 'utf8').toString('base64');

const decodeBase64 = (value) => {
    if (value == null) return null;
    return Buffer.from(value, 'base64').toString('utf8');
};

// Submit multiple test cases. Everything is sent base64-encoded so that
// non-ASCII code / input never breaks the request.
const submitBatch = async (submissions) => {
    try {
        const response = await axios.post(
            `${JUDGE0_URL}/submissions/batch`,
            {
                submissions: submissions.map((s) => ({
                    ...s,
                    source_code: encode(s.source_code),
                    stdin: encode(s.stdin),
                    expected_output: encode(s.expected_output),
                }))
            },
            { params: { base64_encoded: 'true' }, headers: headers() }
        );

        return response.data;
    } catch (error) {
        console.error("Judge0 Submit Error:", error.response?.data || error.message);
        throw error;
    }
};

const waiting = (timer) => new Promise(resolve => setTimeout(resolve, timer));

// Poll until every submission is finished, then return decoded results with a
// guaranteed numeric `status_id` (Judge0 returns `status: {id, description}`).
const submitToken = async (resultToken) => {
    const options = {
        method: 'GET',
        url: `${JUDGE0_URL}/submissions/batch`,
        params: {
            tokens: resultToken.join(","),
            base64_encoded: 'true',
            fields: '*'
        },
        headers: headers()
    };

    const maxAttempts = 30;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        let response;
        try {
            response = await axios.request(options);
        } catch (error) {
            console.error("Judge0 Fetch Error:", error.response?.data || error.message);
            throw error;
        }

        const submissions = response.data.submissions || [];
        const statusOf = (r) => r.status_id ?? r.status?.id ?? 0;

        if (submissions.length && submissions.every((r) => statusOf(r) > STATUS.PROCESSING)) {
            return submissions.map((s) => ({
                ...s,
                status_id: statusOf(s),
                source_code: decodeBase64(s.source_code),
                stdin: decodeBase64(s.stdin),
                expected_output: decodeBase64(s.expected_output),
                stdout: decodeBase64(s.stdout),
                stderr: decodeBase64(s.stderr),
                compile_output: decodeBase64(s.compile_output),
                message: decodeBase64(s.message)
            }));
        }

        await waiting(1000);
    }

    throw new Error("Judge0 execution timed out");
};

// Run code against a list of test cases and return Judge0 results.
const runAgainst = async (code, language, testCases) => {
    const languageId = getLanguageById(language);
    if (!languageId) throw new Error(`Unsupported language: ${language}`);

    const submitResult = await submitBatch(testCases.map((tc) => ({
        source_code: code,
        language_id: languageId,
        stdin: tc.input,
        expected_output: tc.output
    })));

    return submitToken(submitResult.map((v) => v.token));
};

// Best human-readable error for a failed Judge0 result.
const errorFor = (test) =>
    test.compile_output || test.stderr || test.message || test.status?.description || null;

module.exports = {
    STATUS,
    getLanguageById,
    submitBatch,
    submitToken,
    runAgainst,
    errorFor
};
