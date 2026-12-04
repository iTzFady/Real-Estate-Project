const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execute = promisify(execFile);
const packageName = 'com.faaady.realestateapp.preview';
async function smokeAndroid(apk, env = process.env, overrides = {}) {
  const runtime = {
    run: async (command, args) => {
      try {
        return (await execute(command, args, { timeout: 30000 })).stdout;
      } catch (error) {
        if (args.includes('pidof') && error.code === 1) return '';
        throw new Error(`Android smoke command failed: ${args.slice(2, 5).join(' ')}`);
      }
    },
    sleep: require('node:timers/promises').setTimeout,
    attempts: 30,
    ...overrides,
  };
  const adb = args => runtime.run(env.ADB_PATH || 'adb', ['-s', env.ANDROID_SERIAL || 'emulator-5554', ...args]);
  const expected = env.EXPO_PUBLIC_DEMO_MODE === 'true' ? 'Search catalog' : 'Explore properties';
  const install = await adb(['install', '-r', apk]);
  if (!install.includes('Success')) throw new Error('Release APK installation did not succeed');
  await adb(['shell', 'am', 'force-stop', packageName]);
  await adb(['shell', 'am', 'start', '-W', '-n', `${packageName}/.MainActivity`]);
  await runtime.sleep(2000);
  const pid = (await adb(['shell', 'pidof', packageName])).trim();
  if (!pid) throw new Error('Release APK exited during Android startup');
  for (let attempt = 0; attempt < runtime.attempts; attempt++) {
    if ((await adb(['shell', 'pidof', packageName])).trim() !== pid)
      throw new Error('Release APK exited or restarted during Android startup');
    await adb(['shell', 'uiautomator', 'dump', '/sdcard/real-estate-smoke.xml']);
    const xml = await adb(['shell', 'cat', '/sdcard/real-estate-smoke.xml']);
    if (xml.includes(`package="${packageName}"`) && xml.includes(expected)) {
      await runtime.sleep(3000);
      if ((await adb(['shell', 'pidof', packageName])).trim() !== pid)
        throw new Error('Release APK exited after rendering its entry screen');
      return;
    }
    await runtime.sleep(1000);
  }
  throw new Error('Release APK never rendered its expected entry screen');
}
if (require.main === module) {
  if (!process.argv[2]) {
    console.error('Provide the release APK path');
    process.exitCode = 1;
  } else smokeAndroid(process.argv[2]).then(() => console.log('Android release cold-start smoke passed')).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { smokeAndroid };
