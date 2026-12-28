// npm scripts run on Windows, macOS and Linux without requiring a shell alias.
const { spawnSync } = require('node:child_process');
const candidates =
  process.platform === 'win32' ? [['python'], ['py', '-3'], ['python3']] : [['python3'], ['python']];
for (const [bin, ...opts] of candidates) {
  const probe = spawnSync(bin, [...opts, '-c', 'import sys; sys.exit(sys.version_info < (3,10))'], {
    stdio: 'ignore',
  });
  if (probe.status !== 0) continue;
  const result = spawnSync(bin, [...opts, ...process.argv.slice(2)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
console.error('Install Python 3.10+ and put python, python3 or the Windows py launcher on PATH.');
process.exit(1);
