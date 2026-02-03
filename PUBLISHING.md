# Publishing

This package is published to npm automatically via GitHub Actions when you
create a release.

## Setup (one-time)

1. **Create an npm access token:**
   - Go to [npmjs.com](https://www.npmjs.com) → Account Settings → Access Tokens
   - Generate a new "Automation" token

2. **Add the token to GitHub:**
   - Go to your repo → Settings → Secrets and variables → Actions
   - Create a new secret named `NPM_TOKEN` with your npm token

## Publishing a new version

1. Update the version in `package.json`
2. Update `CHANGELOG.md` with your changes
3. Commit and push to main
4. Go to GitHub → Releases → "Create a new release"
5. Create a tag matching your version (e.g., `v0.1.0`)
6. Fill in release notes
7. Click "Publish release"

The CI workflow will automatically build, test, and publish to npm.

## Version guidelines

- **Patch** (0.1.0 → 0.1.1): Bug fixes, documentation updates
- **Minor** (0.1.0 → 0.2.0): New features, backwards-compatible changes
- **Major** (0.1.0 → 1.0.0): Breaking changes

## Testing locally before publishing

```bash
npm run build:clean
npm test
npm pack
```

This creates a `.tgz` file you can install in another project to verify it
works:

```bash
npm install ./path/to/convex-elevenlabs-0.1.0.tgz
```
