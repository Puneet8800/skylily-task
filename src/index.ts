#!/usr/bin/env node
/**
 * skylily-task v1.0.0
 * Simple task runner - reads from sky.tasks.json
 */

import { existsSync, readFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { join } from 'path';

const c = { reset: '\x1b[0m', bright: '\x1b[1m', dim: '\x1b[2m', red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m', magenta: '\x1b[35m' };

interface Task { cmd: string; desc?: string; deps?: string[]; }
interface TaskFile { tasks: Record<string, Task | string>; }

function findTaskFile(dir: string): string | null {
  const files = ['sky.tasks.json', 'tasks.json', '.tasks.json'];
  for (const f of files) {
    const path = join(dir, f);
    if (existsSync(path)) return path;
  }
  return null;
}

function loadTasks(dir: string): TaskFile | null {
  const file = findTaskFile(dir);
  if (!file) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

function runTask(name: string, tasks: Record<string, Task | string>, ran: Set<string> = new Set()): boolean {
  if (ran.has(name)) return true;
  
  const task = tasks[name];
  if (!task) {
    console.log(`${c.red}Task not found: ${name}${c.reset}`);
    return false;
  }
  
  const cmd = typeof task === 'string' ? task : task.cmd;
  const deps = typeof task === 'object' ? task.deps || [] : [];
  
  // Run dependencies first
  for (const dep of deps) {
    if (!runTask(dep, tasks, ran)) return false;
  }
  
  console.log(`${c.cyan}▶${c.reset} ${name}: ${c.dim}${cmd}${c.reset}`);
  
  const result = spawnSync('sh', ['-c', cmd], { stdio: 'inherit' });
  ran.add(name);
  
  if (result.status !== 0) {
    console.log(`${c.red}✗ Failed${c.reset}\n`);
    return false;
  }
  
  console.log(`${c.green}✓${c.reset} Done\n`);
  return true;
}

function list(tasks: Record<string, Task | string>): void {
  console.log(`\n${c.bright}${c.magenta}📋 Tasks${c.reset}\n`);
  for (const [name, task] of Object.entries(tasks)) {
    const desc = typeof task === 'object' && task.desc ? ` - ${task.desc}` : '';
    const cmd = typeof task === 'string' ? task : task.cmd;
    console.log(`  ${c.cyan}${name.padEnd(15)}${c.reset}${c.dim}${desc || cmd.slice(0, 40)}${c.reset}`);
  }
  console.log('');
}

const args = process.argv.slice(2);
if (args.includes('--version') || args.includes('-V')) { console.log('sky-task v1.0.0'); process.exit(0); }
if (args.includes('--help') || args.includes('-h')) {
  console.log(`\n${c.magenta}📋 sky-task${c.reset}\n\nUsage:\n  sky-task              List tasks\n  sky-task <name>       Run task\n  sky-task init         Create sky.tasks.json\n\nTask file: sky.tasks.json\n`);
  process.exit(0);
}

const dir = process.cwd();
const taskFile = loadTasks(dir);

if (args[0] === 'init') {
  const example = { tasks: { build: 'npm run build', test: 'npm test', lint: { cmd: 'npm run lint', desc: 'Run linter' } } };
  require('fs').writeFileSync(join(dir, 'sky.tasks.json'), JSON.stringify(example, null, 2));
  console.log(`${c.green}✓${c.reset} Created sky.tasks.json`);
  process.exit(0);
}

if (!taskFile) {
  console.log(`${c.yellow}No task file found. Run: sky-task init${c.reset}`);
  process.exit(1);
}

if (args.length === 0) list(taskFile.tasks);
else {
  console.log(`\n${c.bright}${c.magenta}📋 sky-task${c.reset}\n`);
  const success = runTask(args[0], taskFile.tasks);
  process.exit(success ? 0 : 1);
}
