// Prompts sent to the Claude Code panel. Each one carries the statement, the code and the last local test run.
'use strict';
const KINDS = [
  { id: 'hint', icon: 'lightbulb', label: 'Hint only', detail: 'One small nudge, no solution', task: 'Give me ONE hint for the next step from where my code is now. Do not name the full algorithm, do not show code and do not give the solution. End with one question that makes me think. If I ask again, make the next hint a little stronger.' },
  { id: 'explain', icon: 'mortar-board', label: 'Explain', detail: 'The idea, step by step, on the first example', task: 'Explain the problem and the best approach. Start with how to recognise the pattern, then walk through the first example by hand, then say why it is correct. Use my language for any code. If I selected code, explain that part first.' },
  { id: 'bug', icon: 'bug', label: 'Find the bug', detail: 'Smallest failing input, the wrong line and why', task: 'Find what is wrong in my code. Give the smallest input that breaks it, trace the values that matter, point to the exact line, and explain the mistake. Show only the minimal change, do not rewrite my solution, and do not edit the file unless I ask. If the code is correct, say so and mention any risk of exceeding the time limit.' },
  { id: 'complexity', icon: 'dashboard', label: 'Complexity', detail: 'Time and space, and whether it fits the limits', task: 'Work out the time and space complexity of my current code, line by line where it matters. Check it against the constraints (about 10^8 simple operations per second). Say if a better bound exists and name it in one sentence, without giving the code.' },
  { id: 'edge', icon: 'beaker', label: 'Generate edge cases', detail: 'Adds tricky cases to tests.txt', task: 'Design 6 to 10 edge cases that are valid under the constraints: minimum and maximum sizes, duplicates, negatives, overflow, already sorted, all equal, and anything specific to this problem. Work out each expected answer from the statement, not from my code. Then append them to the test file named below in its format: the input lines exactly as in the examples, then a line "=> expected", with a "# why" comment line above each case. Keep the existing cases. Keep inputs short enough to type.' },
  { id: 'review', icon: 'verified', label: 'Interview review', detail: 'How an interviewer would judge this solution', task: 'Review my solution like a fair interviewer: correctness, clarity, naming, and what I should say out loud. Give the two improvements that matter most and one likely follow-up question.' },
  { id: 'ask', icon: 'comment-discussion', label: 'Ask my own question', detail: 'Type anything', task: '' }
];
function build(kind, d) {
  const k = KINDS.find((x) => x.id === kind);
  const fence = { Java: 'java', 'C++': 'cpp', Python: 'python' }[d.language];
  const parts = [
    k.task || d.question,
    `Level: I have solved about 250 LeetCode problems, mostly medium. I work in ${d.language} here.`,
    `## Problem: ${d.problem.id}. ${d.problem.title} (${d.problem.difficulty}; ${d.problem.tags.map((t) => t.name).join(', ')})\n${d.problem.url}\n\n${d.statement}`,
    `## My current code\nFile: ${d.file}\n\`\`\`${fence}\n${d.code.trim()}\n\`\`\``
  ];
  if (d.selection) parts.push(`## The part I selected\n\`\`\`${fence}\n${d.selection}\n\`\`\``);
  if (d.results) parts.push(`## Last local test run\n\`\`\`text\n${d.results.slice(0, 4000)}\n\`\`\``);
  if (kind === 'edge') parts.push(`## Test file\n${d.testsFile}`);
  return parts.join('\n\n');
}
module.exports = { KINDS, build };
