const GitHubStrategy = require('passport-github2').Strategy;
const db = require('../db/pool');
const logger = require('../middleware/logger');

module.exports = (passport) => {
  // Skip GitHub strategy if credentials are not configured
  if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
    logger.warn('GitHub OAuth not configured — GitHub login disabled');
    return;
  }

  passport.use(
    new GitHubStrategy(
      {
        clientID:     process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL:  process.env.GITHUB_CALLBACK_URL,
        scope: ['user:email', 'repo'],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          const githubId = profile.id.toString();

          // Upsert user
          const { rows } = await db.query(
            `INSERT INTO users (email, username, display_name, avatar_url, github_id, github_token, is_verified)
             VALUES ($1, $2, $3, $4, $5, $6, true)
             ON CONFLICT (github_id) DO UPDATE
               SET display_name  = EXCLUDED.display_name,
                   avatar_url    = EXCLUDED.avatar_url,
                   github_token  = EXCLUDED.github_token,
                   updated_at    = NOW()
             RETURNING *`,
            [
              email,
              profile.username,
              profile.displayName || profile.username,
              profile.photos?.[0]?.value,
              githubId,
              _accessToken,
            ]
          );
          return done(null, rows[0]);
        } catch (err) {
          logger.error('GitHub OAuth error:', err);
          return done(err, null);
        }
      }
    )
  );
};
