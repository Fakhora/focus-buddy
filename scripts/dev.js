// Runs the Vite dev server and the real backend together.
import { spawn } from 'node:child_process';

const children = [];

function start(command, args) {
  // process.execPath is an absolute path, so no shell is needed on Windows.
  const child = spawn(command, args, { stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => {
    if (code && code !== 0) {
      for (const other of children) other.kill();
      process.exit(code);
    }
  });
}

start(process.execPath, ['--env-file-if-exists=.env.local', 'server/index.js']);
start(process.execPath, ['node_modules/vite/bin/vite.js']);

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => children.forEach((c) => c.kill()));
