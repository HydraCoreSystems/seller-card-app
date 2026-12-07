// app.json holds the app, Skrybix. This file only adds the Google sign in URL scheme.
//
// The Google iOS client lives in src/core/googleClients.json, made for the app's bundle ID.
// EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID overrides it. The client switches the Drive backup on, and its
// reversed form is registered as a URL scheme so Google can send the seller back to the app.
const clients = require('./src/core/googleClients.json');
const SUFFIX = '.apps.googleusercontent.com';

module.exports = ({ config }) => {
  const id = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || clients.ios.production;
  if (!id || !id.endsWith(SUFFIX)) return config;
  const scheme = `com.googleusercontent.apps.${id.slice(0, -SUFFIX.length)}`;
  const info = config.ios?.infoPlist ?? {};
  return {
    ...config,
    ios: { ...config.ios, infoPlist: { ...info, CFBundleURLTypes: [...(info.CFBundleURLTypes ?? []), { CFBundleURLSchemes: [scheme] }] } },
  };
};
