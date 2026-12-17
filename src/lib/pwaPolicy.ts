/** App-shell caching is forbidden in previews and embedded pages. */
export function isOfflineRegistrationAllowed(production: boolean, hostname: string, framed: boolean, search: string) {
  const host = hostname.toLowerCase();
  const first = host.split('.')[0];
  return production && !framed && !new URLSearchParams(search).has('sw') &&
    !((host.endsWith('.lovable.app') || host.endsWith('.gpt-eng.com') || host.endsWith('.gptengineer.run')) &&
      (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) || /^project--.+-dev$/.test(first))) &&
    !['lovableproject.com', 'lovableproject-dev.com', 'beta.lovable.dev'].some(d => host === d || host.endsWith('.' + d));
}