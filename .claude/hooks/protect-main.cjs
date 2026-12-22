/*
 * Claude Code PreToolUse hook: stops Claude from committing or pushing to main,
 * and from skipping the Git hooks in .githooks/. Exit code 2 blocks the command
 * and shows the message to Claude. Other repositories are left alone.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PROTECTED = 'main';
const PREFIXES = new Set(['sudo', 'env', 'command', 'exec', 'time', 'if', 'then', 'else', 'do', 'while', 'until', '!', '{']);
const GIT_VALUE_OPTIONS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
const PUSH_VALUE_OPTIONS = new Set(['-o', '--push-option', '--receive-pack', '--exec', '--repo']);

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/* Split a shell command line into simple commands, each a list of words. */
function parse(input) {
  // Heredoc bodies are text (such as commit messages), not commands
  const text = input
    .replace(/<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?[ \t]*\2(?=\s|\)|$)/g, '$3\n')
    .replace(/\\\n/g, ' ');
  const commands = [[]];
  let word = null;
  let quote = '';
  const endWord = () => {
    if (word !== null) commands[commands.length - 1].push(word);
    word = null;
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = '';
      else if (char === '\\' && quote === '"') {
        i += 1;
        word += text[i] || '';
      } else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word = word || '';
    } else if (char === '\\') {
      i += 1;
      word = (word || '') + (text[i] || '');
    } else if (char === '#' && word === null) {
      while (i + 1 < text.length && text[i + 1] !== '\n') i += 1;
    } else if (/[;&|()\n`]/.test(char)) {
      endWord();
      commands.push([]);
    } else if (/\s/.test(char)) endWord();
    else word = (word || '') + char;
  }
  endWord();
  return commands;
}

/* True for --no-verify, -n, and -n inside a group such as -anm. */
function commitSkipsHooks(args) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--') return false;
    if (/^--no-veri/.test(arg)) return true;
    if (arg === '--message' || arg === '--file') i += 1;
    const group = /^-([a-zA-Z]+)/.exec(arg);
    if (group) {
      const valueAt = group[1].search(/[mFCctSu]/);
      const flags = valueAt < 0 ? group[1] : group[1].slice(0, valueAt);
      if (flags.includes('n')) return true;
      // The value of -m, -F, -C, -c and -t can be the next word
      if (valueAt === group[1].length - 1 && /[mFCct]/.test(group[1][valueAt])) i += 1;
    }
  }
  return false;
}

/* A dry run (--dry-run, or -n for push) sends nothing, so it is always allowed. */
function isDryRun(args) {
  return args.some((arg) => arg === '--dry-run' || /^-[a-zA-Z]*n/.test(arg))
    && !args.includes('--no-dry-run');
}

function pushTargetsMain(args, branch) {
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    if (['--all', '--branches', '--mirror'].includes(args[i])) return true;
    if (PUSH_VALUE_OPTIONS.has(args[i])) i += 1;
    else if (!args[i].startsWith('-') && !/^\d*[<>]/.test(args[i])) positional.push(args[i]);
  }
  const refs = positional.slice(1);
  if (!refs.length) return branch === PROTECTED;
  return refs.some((ref) => {
    const target = ref.replace(/^\+/, '').split(':').pop().replace(/^refs\/heads\//, '');
    return target === PROTECTED || (['HEAD', '@'].includes(target) && branch === PROTECTED);
  });
}

/* Follow a branch change made earlier in the same command line. */
function switchedBranch(subcommand, args) {
  if (args.includes('--')) return null;
  const create = args.findIndex((arg) => /^(-[cCbB]|--create|--force-create|--orphan)$/.test(arg));
  if (create >= 0) return args[create + 1] || null;
  const names = args.filter((arg) => !arg.startsWith('-'));
  return subcommand === 'switch' || names.length === 1 ? names[0] || null : null;
}

function findProblem(commandLine, startDir, projectDir) {
  const repoOf = (dir) => git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  const projectRepo = repoOf(projectDir);
  const switched = new Map();
  const resolveDir = (from, to) => {
    const dir = path.resolve(from, to.replace(/^~(?=\/|$)/, os.homedir()));
    // Not resolvable here (a shell variable, for example): assume this project
    return fs.existsSync(dir) ? dir : projectDir;
  };
  let cwd = startDir;

  // eslint-disable-next-line no-restricted-syntax
  for (const words of parse(commandLine)) {
    while (words.length && (PREFIXES.has(words[0]) || /^\w+=/.test(words[0]))) words.shift();
    if (words[0] === 'cd' && words[1]) cwd = resolveDir(cwd, words[1]);

    if (words[0] && path.basename(words[0]) === 'git') {
      let dir = cwd;
      let hooksOverridden = false;
      let i = 1;
      while (i < words.length && words[i].startsWith('-')) {
        const value = words[i + 1] || '';
        if (words[i] === '-C') dir = resolveDir(dir, value);
        if (words[i] === '-c' && /^core\.hookspath/i.test(value)) hooksOverridden = true;
        i += GIT_VALUE_OPTIONS.has(words[i]) ? 2 : 1;
      }
      const subcommand = words[i];
      const args = words.slice(i + 1);
      const guarded = ['commit', 'push', 'switch', 'checkout'].includes(subcommand)
        && repoOf(dir) === projectRepo;

      if (guarded) {
        const top = git(dir, 'rev-parse', '--show-toplevel');
        const branch = switched.get(top) || git(dir, 'symbolic-ref', '--quiet', '--short', 'HEAD');
        if (subcommand === 'switch' || subcommand === 'checkout') {
          const next = switchedBranch(subcommand, args);
          if (next) switched.set(top, next);
        } else if (subcommand === 'commit' || !isDryRun(args)) {
          const skips = subcommand === 'commit'
            ? commitSkipsHooks(args)
            : args.some((arg) => /^--no-veri/.test(arg));
          if (skips || hooksOverridden) {
            return 'Skipping the Git hooks is not allowed in this repository. Run the command without --no-verify or a core.hooksPath override.';
          }
          if (subcommand === 'commit' && branch === PROTECTED) {
            return 'Direct commits to main are blocked. Create a branch first: git switch -c <name>';
          }
          if (subcommand === 'push' && pushTargetsMain(args, branch)) {
            return 'Direct pushes to main are blocked. Push a branch and open a pull request.';
          }
        }
      }
    }
  }
  return null;
}

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const commandLine = (input.tool_input && input.tool_input.command) || '';
if (/\bgit\b/.test(commandLine)) {
  const cwd = input.cwd || process.cwd();
  const problem = findProblem(commandLine, cwd, process.env.CLAUDE_PROJECT_DIR || cwd);
  if (problem) {
    process.stderr.write(`${problem}\n`);
    process.exitCode = 2;
  }
}
