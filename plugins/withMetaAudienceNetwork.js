const { withAppBuildGradle, withAndroidManifest } = require("expo/config-plugins");

const META_ADAPTER_VERSION = "6.18.0.0";

function addMetaDependency(contents) {
  if (contents.includes("com.google.ads.mediation:facebook")) return contents;
  return contents.replace(
    /dependencies\s*\{/,
    `dependencies {\n    implementation "com.google.ads.mediation:facebook:${META_ADAPTER_VERSION}"`
  );
}

module.exports = function withMetaAudienceNetwork(config, { appId, clientToken } = {}) {
  // Sans identifiants Meta, le plugin ne fait rien : le build reste identique.
  if (!appId || !clientToken) {
    console.warn("[withMetaAudienceNetwork] META_APP_ID / META_CLIENT_TOKEN absents, adaptateur Meta ignore.");
    return config;
  }

  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = addMetaDependency(mod.modResults.contents);
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application[0];
    if (!app["meta-data"]) app["meta-data"] = [];

    const has = (name) => app["meta-data"].some((m) => m.$["android:name"] === name);

    if (!has("com.facebook.sdk.ApplicationId")) {
      app["meta-data"].push({
        $: { "android:name": "com.facebook.sdk.ApplicationId", "android:value": appId },
      });
    }
    if (!has("com.facebook.sdk.ClientToken")) {
      app["meta-data"].push({
        $: { "android:name": "com.facebook.sdk.ClientToken", "android:value": clientToken },
      });
    }
    return mod;
  });

  return config;
};
