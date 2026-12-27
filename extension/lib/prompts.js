// Questions for Claude. Each one carries the statement, the code and the last local test run.
// `web`: for claude.ai, which cannot see or change local files, so no folder names are included and new tests come back ready to paste.
'use strict';
const KINDS = [
  { id: 'hint', icon: 'lightbulb', label: 'Hint only', detail: 'One small nudge, no solution', task: 'Give me ONE hint for the next step from where my code is now. Say it in plain words. Do not name the full algorithm, do not show code and do not give the solution. End with one question that makes me think. If I ask again, make the next hint a little stronger.' },
  { id: 'explain', icon: 'mortar-board', label: 'Explain', detail: 'The idea, step by step, on the first example', task: 'Explain the problem and the best approach. INTUITION Say how to recognise this pattern next time. Only then show the code, in my language. If I selected code, explain that part first.' },
  { id: 'bug', icon: 'bug', label: 'Find the bug', detail: 'Smallest failing input, the wrong line and why', task: 'Find what is wrong in my code. First say the mistake in plain words. Then give the smallest input that breaks it, trace it by hand, point to the exact line, and say why the fix works. Show only the minimal change, do not rewrite my solution, and do not edit the file unless I ask. If the code is correct, say so and mention any risk of exceeding the time limit.' },
  { id: 'complexity', icon: 'dashboard', label: 'Complexity', detail: 'Time and space, and whether it fits the limits', task: 'Work out the time and space complexity of my current code. Say in plain words what is repeated and how often, count it by hand on a small example, then say why the general formula follows. Check it against the constraints (about 10^8 simple operations per second). Say if a better bound exists and name it in one sentence, without giving the code.' },
  { id: 'edge', icon: 'beaker', label: 'Generate edge cases', detail: 'Tricky cases for tests.txt', task: 'Design 6 to 10 edge cases that are valid under the constraints: minimum and maximum sizes, duplicates, negatives, overflow, already sorted, all equal, and anything specific to this problem. Work out each expected answer from the statement, not from my code. Keep inputs short enough to type.' },
  { id: 'review', icon: 'verified', label: 'Interview review', detail: 'How an interviewer would judge this solution', task: 'Review my solution like a fair interviewer: correctness, clarity, naming, and what I should say out loud. Say each point in plain words, with a small example where it helps. Give the two improvements that matter most and one likely follow-up question.' },
  { id: 'ask', icon: 'comment-discussion', label: 'Ask my own question', detail: 'Type anything', task: '' }
];
const INTUITION = 'Be intuitive: give the idea in plain words first, then a small example by hand, then why it works.';
const FORMAT = 'one line for each input, exactly as in the examples, then a line "=> expected", with a "# why" comment line above each case';
/** Removes the user's folders from compiler messages, in any mix of slashes. */
function withoutFolders(text, folders) {
  for (const f of folders.filter(Boolean)) { const parts = f.split(/[\\/]+/).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (parts.length) text = text.replace(new RegExp('[\\\\/]*' + parts.join('[\\\\/]+') + '[\\\\/]*', 'gi'), ''); }
  return text;
}
function build(kind, d, web = false) {
  const k = KINDS.find((x) => x.id === kind);
  const fence = { Java: 'java', 'C++': 'cpp', Python: 'python' }[d.language];
  const parts = [
    k.task ? k.task.replace('INTUITION', INTUITION) : `${d.question}\n\n${INTUITION} Show code only if my question asks for it.`,
    `I work in ${d.language}.`,
    `## Problem: ${d.problem.id}. ${d.problem.title} (${d.problem.difficulty}; ${d.problem.tags.map((t) => t.name).join(', ')})\n${d.problem.url}\n\n${d.statement}`,
    `## My current code\nFile: ${web ? d.file.split(/[\\/]/).pop() : d.file}\n\`\`\`${fence}\n${d.code.trim()}\n\`\`\``
  ];
  if (d.selection) parts.push(`## The part I selected\n\`\`\`${fence}\n${d.selection}\n\`\`\``);
  if (d.results) parts.push(`## Last local test run\n\`\`\`text\n${(web ? withoutFolders(d.results, d.folders || []) : d.results).slice(0, 4000)}\n\`\`\``);
  if (kind === 'edge') parts.push(web ? `## How to answer\nGive all cases in one code block that I can paste at the end of my tests.txt. Format: ${FORMAT}. Leave an empty line between cases. Put nothing else in the block.` : `## Test file\nAppend the cases to ${d.testsFile} in its format: ${FORMAT}. Keep the existing cases.`);
  return parts.join('\n\n');
}
module.exports = { KINDS, build };
