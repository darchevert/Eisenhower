const {
  withAppBuildGradle,
  withAndroidManifest,
  withInfoPlist,
  withDangerousMod,
} = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

// Adaptateur AppLovin pour la mediation AdMob.
// 13.1.0.0 depend de play-services-ads 23.6.0, la version embarquee par
// react-native-google-mobile-ads 14.x. A relever en meme temps que cette lib.
const APPLOVIN_ADAPTER_VERSION = "13.1.0.0";
const POD_MARKER = "# applovin-mediation";

function addAndroidDependency(contents) {
  if (contents.includes("com.google.ads.mediation:applovin")) return contents;
  return contents.replace(
    /dependencies\s*\{/,
    `dependencies {\n    implementation "com.google.ads.mediation:applovin:${APPLOVIN_ADAPTER_VERSION}"`
  );
}

module.exports = function withAppLovin(config, { sdkKey } = {}) {
  // Sans cle SDK, le plugin ne fait rien : le build reste identique a avant.
  if (!sdkKey) {
    console.warn("[withAppLovin] APPLOVIN_SDK_KEY absente, adaptateur AppLovin ignore.");
    return config;
  }

  // Android : dependance + cle SDK dans le manifest
  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = addAndroidDependency(mod.modResults.contents);
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application[0];
    if (!app["meta-data"]) app["meta-data"] = [];
    const exists = app["meta-data"].some((m) => m.$["android:name"] === "applovin.sdk.key");
    if (!exists) {
      app["meta-data"].push({
        $: { "android:name": "applovin.sdk.key", "android:value": sdkKey },
      });
    }
    return mod;
  });

  // iOS : cle SDK dans Info.plist
  config = withInfoPlist(config, (mod) => {
    mod.modResults.AppLovinSdkKey = sdkKey;
    return mod;
  });

  // iOS : pod de l'adaptateur (CocoaPods choisit la version compatible
  // avec le SDK Google Mobile Ads impose par react-native-google-mobile-ads)
  config = withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, "Podfile");
      let contents = fs.readFileSync(podfile, "utf8");
      if (contents.includes(POD_MARKER)) return cfg;
      const re = /(use_expo_modules!\s*\n)/;
      if (!re.test(contents)) {
        throw new Error("[withAppLovin] 'use_expo_modules!' introuvable dans le Podfile");
      }
      contents = contents.replace(
        re,
        `$1  ${POD_MARKER}\n  pod 'GoogleMobileAdsMediationAppLovin'\n`
      );
      fs.writeFileSync(podfile, contents);
      return cfg;
    },
  ]);

  return config;
};
