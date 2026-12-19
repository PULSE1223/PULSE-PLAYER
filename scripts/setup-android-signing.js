// One-time setup. Requires GitHub CLI, a JDK and an interactive terminal.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const repo = 'djs122/PULSE-PLAYER';
const names = [
  'PULSE_ANDROID_KEYSTORE_BASE64', 'PULSE_ANDROID_STORE_PASSWORD',
  'PULSE_ANDROID_KEY_ALIAS', 'PULSE_ANDROID_KEY_PASSWORD'
];
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.error || result.status !== 0) throw new Error(`Command failed: ${command} ${args[0]}. Check installation and authentication.`);
  return result.stdout;
}
function password(prompt) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw new Error('Run this command in an interactive terminal.');
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    function finish() {
      process.stdin.removeListener('data', onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
    }
    function onData(chunk) {
      for (const ch of chunk.toString()) {
        if (ch === '\u0003') { finish(); reject(new Error('Cancelled')); return; }
        if (ch === '\r' || ch === '\n') { finish(); resolve(value); return; }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    }
    process.stdin.on('data', onData);
  });
}
async function main() {
  run('gh', ['auth', 'status']);
  const existing = JSON.parse(run('gh', ['secret', 'list', '--repo', repo, '--json', 'name']));
  if (existing.some(s => names.includes(s.name))) {
    throw new Error('Android signing secrets already exist. Preserve the original key and review existing secrets before changing them.');
  }
  const keytool = process.env.JAVA_HOME
    ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool')
    : 'keytool';
  run(keytool, ['-help']);
  const dir = path.join(os.homedir(), '.pulse-player-signing');
  const key = path.join(dir, 'pulse-release.p12');
  const exists = fs.existsSync(key);
  const pass = await password('Keystore password (input hidden): ');
  if (pass.length < 12) throw new Error('Use a password of at least 12 characters.');
  if (!exists && pass !== await password('Confirm keystore password: ')) throw new Error('Passwords do not match.');
  fs.mkdirSync(dir, {recursive:true, mode:0o700});
  const env = {...process.env, PULSE_SETUP_PASSWORD:pass};
  if (!exists) {
    run(keytool, ['-genkeypair','-alias','pulse-player','-keyalg','RSA','-keysize','3072',
      '-validity','10000','-storetype','PKCS12','-keystore',key,'-dname','CN=Pulse Player',
      '-storepass:env','PULSE_SETUP_PASSWORD','-keypass:env','PULSE_SETUP_PASSWORD'], {env});
  }
  run(keytool, ['-list','-alias','pulse-player','-keystore',key,'-storepass:env','PULSE_SETUP_PASSWORD'], {env});
  const values = [fs.readFileSync(key).toString('base64'), pass, 'pulse-player', pass];
  for (let i=0; i<names.length; i++) {
    run('gh', ['secret','set',names[i],'--repo',repo], {input:values[i]});
  }
  console.log('Android signing secrets configured. Back up the keystore and password securely.');
  console.log('Keystore:', key);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
