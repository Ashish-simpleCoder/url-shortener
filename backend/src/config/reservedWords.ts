/**
 * Words that can't be used as custom aliases.
 * These conflict with existing or planned routes.
 */
export const RESERVED_WORDS_CUSTOM_ALIAS = new Set([
   // API routes
   'api',
   'graphql',
   'webhook',
   'webhooks',

   // Auth routes
   'login',
   'logout',
   'register',
   'signup',
   'signin',
   'auth',
   'oauth',
   'callback',

   // Admin/system
   'admin',
   'dashboard',
   'settings',
   'account',
   'profile',

   // Health & monitoring
   'health',
   'healthz',
   'ready',
   'readyz',
   'status',
   'metrics',
   'ping',

   // Static/legal
   'about',
   'terms',
   'privacy',
   'help',
   'support',
   'contact',
   'docs',
   'blog',

   // Technical
   'static',
   'assets',
   'public',
   'favicon.ico',
   'robots.txt',
   'sitemap.xml',
   '.well-known',

   // Common vanity attempts
   'app',
   'www',
   'mail',
   'ftp',
   'cdn',
   'dev',
   'staging',
   'test',
])
