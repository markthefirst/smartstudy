// D:\smartstudy\smartstudy\babel.config.js - The ONLY configuration that successfully bundles

module.exports = function(api) {
  api.cache(true);
  return {
    presets: [
      'babel-preset-expo',
    ],
    // The 'plugins' array is REMOVED to prevent the ".plugins is not a valid" error
  };
};