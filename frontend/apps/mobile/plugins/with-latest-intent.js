const { CodeGenerator, withMainActivity } = require("expo/config-plugins");

// After Android reclaims the app it recreates MainActivity with the intent that first opened it.
// Remove once expo/expo#53277 and react/react-native#59053 are in the SDK we use.
const FORGET_OLD_NOTIFICATION = `    if (savedInstanceState != null) intent?.removeExtra("google.message_id")`;

const KEEP_LATEST_INTENT = `  override fun onNewIntent(intent: android.content.Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }`;

module.exports = (config) =>
  withMainActivity(config, (mod) => {
    const insert = (tag, newSrc, anchor, offset) => {
      mod.modResults.contents = CodeGenerator.mergeContents({
        src: mod.modResults.contents,
        tag,
        newSrc,
        anchor,
        offset,
        comment: "//",
      }).contents;
    };

    insert("forget-old-notification", FORGET_OLD_NOTIFICATION, /super\.onCreate\(/, 0);
    insert("keep-latest-intent", KEEP_LATEST_INTENT, /^class MainActivity\b.*\{$/, 1);
    return mod;
  });
