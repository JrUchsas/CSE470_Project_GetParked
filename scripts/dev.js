const { spawn } = require('child_process');
const path = require('path');

const services = [
  { name: 'backend', cwd: path.resolve(__dirname, '..', 'backend') },
  { name: 'frontend', cwd: path.resolve(__dirname, '..', 'frontend') },
];

const children = [];
let shuttingDown = false;

const stopAll = (exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }

  process.exit(exitCode);
};

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

for (const service of services) {
  const child = spawn('npm start', {
    cwd: service.cwd,
    stdio: 'inherit',
    shell: true,
  });

  children.push(child);

  child.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      console.error(`[${service.name}] exited with code ${code}`);
      stopAll(code);
    }
  });
}
