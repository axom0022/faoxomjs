# FaoxomJS v9 release and rollback runbook

This runbook does not authorize a release. It defines the controlled sequence once all evidence and approvals exist.

## Preconditions

1. Freeze the intended release commit.
2. Require `npm run validate:release:v9` to pass on that exact commit.
3. Confirm the branch is synchronized with `main` and has no unreviewed changes.
4. Review `CHANGELOG.md`, `docs/V9_MIGRATION.md`, `docs/V9_SUPPORT_POLICY.md`, and retained external evidence.
5. Confirm npm and GitHub publisher identities, least-privilege credentials, MFA, and package provenance settings.
6. Record rollback owner and communication channel.

## Candidate verification

```bash
npm ci --ignore-scripts
npm run validate:release:v9
npm pack --dry-run
npm pack
sha256sum faoxomjs-9.0.0.tgz
```

Install the exact tarball into a clean consumer and compare its hash with the release record. Never publish from a working tree containing uncommitted tracked changes.

## Merge and tag

1. Merge `v9-gpu-driven` into `main` through the repository's reviewed process.
2. Verify the resulting `main` commit and rerun required branch protection checks.
3. Create an annotated or signed `v9.0.0` tag according to project policy.
4. Verify the tag resolves to the reviewed commit.

## Publication

1. Publish the already-validated tarball, not a newly generated unverified artifact.
2. Verify npm package metadata, exports, declarations, provenance, and integrity.
3. Create GitHub release notes from the reviewed changelog.
4. Deploy documentation/examples only after package and tag verification.
5. Run clean post-publication install and smoke checks.

## Rollback

Git tags and published npm versions are immutable records and should not be silently replaced.

- For a documentation/example defect: restore the previous deployment while retaining the release record.
- For a package defect: stop promotion, deprecate the affected npm version with a clear message, and prepare a patched version.
- For a severe security or data-loss defect: follow incident response, revoke affected credentials, publish an advisory, and provide a fixed version or explicit downgrade guidance.
- For application regressions: pin the prior supported version, restore compatible archives/data, and retain failure evidence for the patch.

After rollback, record the trigger, decision owner, affected versions, remediation, and criteria for resuming release.
