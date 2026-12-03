import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'cmd.exe' : 'npm';

function launch(name, args) {
  const fullArgs = isWin ? ['/c', 'npm', ...args] : args;
  const child = spawn(npmCmd, fullArgs, {
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
}

const server = launch('server', ['run', 'dev:server']);
const client = launch('client', ['run', 'dev:client']);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
