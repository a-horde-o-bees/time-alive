// Time Alive is a static app; Cloudflare serves the files in public/ directly
// and free of charge. This script only runs for requests that don't match a
// file, which is how /.well-known/assetlinks.json is answered: that file ties
// the Google Play app to this site so Chrome can show it without a URL bar.
// Same approach as mind-meld's Worker.

const listVar = value => (value || '').split(/[,\s]+/).map(v => v.trim()).filter(Boolean);

function assetLinks(env) {
  const fingerprints = listVar(env.ANDROID_FINGERPRINTS).map(f => f.toUpperCase());
  if (!env.ANDROID_PACKAGE || fingerprints.length === 0) {
    return Response.json({ error: 'no android app configured' }, { status: 404 });
  }
  return Response.json([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: env.ANDROID_PACKAGE,
      sha256_cert_fingerprints: fingerprints,
    },
  }]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/assetlinks.json') return assetLinks(env);
    return env.ASSETS.fetch(request);
  },
};
