const { test } = require('node:test');
const assert = require('node:assert/strict');
const { smokeAndroid } = require('./smoke-android.cjs');
function fixture({ dead = false, splash = false } = {}) {
  const calls = [];
  return {
    calls,
    run: async (_command, args) => {
      calls.push(args);
      if (args.includes('install')) return 'Success';
      if (args.includes('pidof')) return dead ? '' : '1234';
      if (args.includes('cat')) return splash ? '<hierarchy/>' : '<node package="com.faaady.realestateapp.preview" text="Explore properties"/>';
      return '';
    },
    sleep: async () => {},
    attempts: 2,
  };
}
test('Android smoke refuses a release that dies before React starts', async () => {
  await assert.rejects(smokeAndroid('app.apk', {}, fixture({ dead: true })), /exited/);
});
test('Android smoke refuses a process stuck on splash instead of accepting install success', async () => {
  await assert.rejects(smokeAndroid('app.apk', {}, fixture({ splash: true })), /entry screen/);
});
test('Android smoke installs the actual APK and requires a rendered entry screen and surviving process', async () => {
  const runtime = fixture();
  await smokeAndroid('app.apk', {}, runtime);
  assert.ok(runtime.calls.some(args => args.includes('install') && args.includes('app.apk')));
  assert.ok(runtime.calls.filter(args => args.includes('pidof')).length >= 2);
  assert.ok(runtime.calls.every(args => args[0] === '-s' && args[1] === 'emulator-5554'));
});
test('Android smoke rejects an invalid application ID before running device commands', async () => {
  const runtime=fixture();
  await assert.rejects(smokeAndroid('app.apk',{ANDROID_PACKAGE:'invalid;package'},runtime),/application ID/);
  assert.equal(runtime.calls.length,0);
});
