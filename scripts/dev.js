const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const services = [
  { name: 'backend', cwd: path.join(root, 'backend'), args: ['run', 'start:dev'], port: '4000', color: '\x1b[36m' },
  { name: 'website', cwd: path.join(root, 'website'), args: ['run', 'dev'], port: '3000', color: '\x1b[35m' },
];
const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

function prefixStream(stream, label, color, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      target.write(`${color}[${label}]${reset} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer) target.write(`${color}[${label}]${reset} ${buffer}\n`);
  });
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
  }
  setTimeout(() => process.exit(code), 300);
}

for (const svc of services) {
  const child = spawn('npm', svc.args, {
    cwd: svc.cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: svc.port },
  });
  children.push(child);
  prefixStream(child.stdout, svc.name, svc.color, process.stdout);
  prefixStream(child.stderr, svc.name, svc.color, process.stderr);
  child.on('exit', (code) => {
    if (!shuttingDown) {
      process.stderr.write(`${svc.color}[${svc.name}]${reset} exited with code ${code}\n`);
      shutdown(code ?? 1);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('Starting PrepArena backend (http://localhost:4000/api/v1) and website (http://localhost:3000)...');
console.log('Press Ctrl+C to stop both.\n');
