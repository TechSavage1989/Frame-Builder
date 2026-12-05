# Frame Builder development handoff

## Pending 3.51.19 organization-move bridge (2026-12-05, not yet released)

- Version 3.51.19 prepares for transferring the repository to the TechSavageWorks organization. The updater accepts release, asset and release-notes URLs under TechSavage1989 or TechSavageWorks for Frame-Builder only; the API redirect target is host-checked, so the /repositories/<id> redirect is followed. Feed and manifest URLs stay on TechSavage1989.
- release-validation.json previousVersion is 3.51.18, so the release's actual UI test runs 3.51.18 against the live feed. Release and promote this version before the transfer. After the transfer, previousVersion for later releases must be 3.51.19 or later.
- Local source checks pass on Linux (layout, desktop and updater tests including new owner/redirect cases). Hosted Windows CI and release verification have not run for this version yet.

## Current verified state (2026-11-07)

- Latest validated desktop release: 3.51.18, tag v3.51.18, immutable source e6c18fd566ef7c1b506e85c13070c9c1586d136b. The public stable feed points to this release.
- Owner reported an unwanted .frame-builder-update-<nonce> folder beside the Desktop executable during the 3.51.17 update.
- New jobs stage in existing per-user updates storage when it is on the same actual filesystem volume. Other-volume apps stage in a hidden nonce directory at that volume's root, never a Desktop sibling. Replacement and backup remain on the target volume.
- Filesystem device checks follow redirected folders. The native helper independently validates allowed paths and Windows volume identities. If it cannot prepare the selected location, the existing app stays open; it does not fall back to creating a Desktop folder.
- Housekeeping supports legacy sibling folders and both new staging locations. On failed replacement, the helper removes owned staging only after verifying restoration of the exact previous EXE. Pre-3.51.18 rollback clients retain per-user diagnostics; a successful retry of the known payload cleans them.
- Added local regression coverage for per-user/legacy cleanup and redirected-volume path selection. Hosted tests now exercise both real Desktop and C:/D: installation/rollback, assert no sibling folder while staging exists, and check hidden attributes and deferred diagnostic cleanup after a successful retry. Windows CI now runs these candidate EXE installation tests before publication, and the release workflow repeats them against the actual hosted bytes. Candidate CI 42351911598, exact-source CI 42352810662 and hosted release validation 42352811181 all passed.
- All 26 source checks and 16 native app/export/timer checks passed. Exact-source focus/background timings were 120718 and 300005 ms. Thirteen installer checks passed in candidate CI, exact-source CI and against the hosted release, including the real Desktop and separate C:/D: volumes.
- Actual 3.51.17-to-3.51.18 UI download, native confirmation, installation, visible relaunch, settings/window/shortcut preservation and cleanup passed. Its standard target was Frame Builder.exe. This transition uses the previous client's helper; the new helper was separately tested directly on the Desktop.
- Permanent evidence and hosted asset digests: validation/RELEASE_VERIFICATION_3.51.18.json. Release: https://github.com/TechSavage1989/Frame-Builder/releases/tag/v3.51.18.
- An earlier candidate run (42351722358) stopped at Windows identity/version verification. The cause was not established; the unchanged identity guard passed in the final candidate, exact-source CI and hosted release run. Do not describe that isolated result as a diagnosed user-PC issue.
- Current task remote branches fix/updater-staging-3.51.18, release/3.51.18 and docs/verify-3.51.18 cannot be deleted with the connected tools. Earlier cleanup limitations below remain. Local task branches are removed only after comparing their trees with merged main.
- An update initiated by 3.51.17 or earlier still uses its older helper. The first upgrade can therefore show its legacy folder until the new app cleans it. Manual replacement avoids that transition.

## Previous 3.51.17 verification (2026-11-07)

- Previous validated desktop release: 3.51.17, tag v3.51.17, immutable source 14be26a70a17fa57c55cb763981f21a4fbef5803. The stable feed pointed here before 3.51.18.
- Owner manually installed 3.51.16 and requested another small published update to test the updater. Version 3.51.17 changes only the viewer heading to "3D preview" and the displayed/package version. No updater runtime or geometry changes.
- Exact-source Windows CI passed: https://github.com/TechSavage1989/Frame-Builder/actions/runs/42349347109. All 16 native checks passed; focus/background timers ran at 120706 and 299997 ms.
- Hosted release verification passed: https://github.com/TechSavage1989/Frame-Builder/actions/runs/42349348335. Verified the actual hosted tag, assets, digests, ZIP contents, native file locking, target-volume staging, accented custom filename, visible restart and failed-launch rollback.
- Fresh actual 3.51.16-to-3.51.17 UI download and installation passed with the exact target "Frame Builder.exe". Settings, window size, shortcut target and cleanup were preserved. No previous installer run was reused.
- Immutable evidence and all asset digests are in validation/RELEASE_VERIFICATION_3.51.17.json. Current screenshots were recaptured from the generated app.
- The previous user-PC failure remains unconfirmed: the supplied install.log contains an older successful installation, not evidence of the reported failure. This is a test update, not an asserted fix for that unobserved failure.
- Remote branch cleanup is still unavailable through the connected GitHub tools. Current task branches are chore/updater-test-3.51.17, release/3.51.17 and docs/verify-3.51.17. Earlier feat/responsive-preview, release/3.51.16 and docs/verify-3.51.16 also remain. Local task branches are removed after matching the merged tree; do not repeat the timed-out browser fallback.

## Previous 3.51.16 verification (2026-11-07)

- Previous validated desktop release: 3.51.16, tag v3.51.16, immutable application source 1a4d688447408586a63f80a0c8fd70442f7d26f4. The public stable feed pointed to this release before 3.51.17.
- Exact-source Windows CI passed: https://github.com/TechSavage1989/Frame-Builder/actions/runs/42344553672. Hosted release and actual 3.51.15-to-3.51.16 UI update passed: https://github.com/TechSavage1989/Frame-Builder/actions/runs/42344566211.
- Native installation, file-lock wait, accented custom filename, cross-volume staging, failed-launch rollback, settings/window/shortcut continuity and cleanup passed. Evidence and asset digests are in validation/RELEASE_VERIFICATION_3.51.16.json. Production focus/background timers passed at 120705 and 299998 ms.
- Preview planning and meshing now run in an offline Blob worker. A revision guard and worker termination discard superseded requests; the fallback yields between parts when workers are unavailable. Exports stay disabled while pending or invalid, with the last valid preview retained.
- FrameV3.make performs derivation once. The main UI no longer repeats that planning on every keystroke. Rendering uses direct typed buffers and fewer temporary arrays; explode input is coalesced per animation frame.
- Shorter export labels, redundant viewer badges removed, and a wrapping narrow-window header. Current screenshots were recaptured from the real generated app.
- All four default styles plus an 18 x 24 in tiled model retain exactly matching STL bytes and triangle counts against the previous application. Local timing evidence is in validation/PREVIEW_RESPONSIVENESS_3.51.16.json. Measurements describe one local browser run, not a general build-speed guarantee.
- Existing 22 source checks pass. Added native integration coverage for responsive timers, cancellation, export gating, invalid-input recovery, slider coalescing and byte-identical worker fallback. These checks passed in exact-source Windows CI; hosted installation/rollback and the actual prior-app update also passed.
- Build the maintained browser source with python cad_source/build_html.py, then node scripts/sync-builder.cjs. The browser filename retains the accepted CAD baseline version. The CAD source STL header was aligned with the historical 3.51.0 header already shipped in the generated app so regeneration preserves export bytes.
- The expanded screenshot gallery is retained as a documented exception to the shared 2-4-image guideline because it was explicitly added for coverage of every main feature.

- Published 3.51.16 manifest summaries retain the earlier release's short wording; the linked full release notes are accurate. The generator now derives summaries from current release notes for future releases. Existing tags/assets were not replaced. This generator/documentation follow-up does not change the released application.
- Temporary remote branches could not be deleted because the GitHub connector has no branch-deletion operation and the browser fallback timed out. Cleanup remains for feat/responsive-preview, release/3.51.16 and the merged verification branch after this follow-up. The local feature branch was removed after checking its tree matched the merged source.

## Previous release verification (2026-10-25)

- Latest desktop release: Frame Builder 3.51.15, tag v3.51.15.
- Immutable application source: 1ff64849330e780c9e102b70af14975e3b67119e.
- Canonical public source/release repository: https://github.com/TechSavage1989/Frame-Builder.
- Source Windows CI for the exact release commit: https://github.com/TechSavage1989/Frame-Builder/actions/runs/40218549689.
- Completed hosted release verification: https://github.com/TechSavage1989/Frame-Builder/actions/runs/40218552668.
- Owner requested a small visible change and publication to test the updater. Version 3.51.15 adds an installed-version label beside the builder title, generated from package.json by scripts/sync-builder.cjs. The native window suite verifies its value.
- CAD/browser source, updater runtime, assets, dependencies and saved settings remain unchanged from 3.51.14. Generated desktop HTML changes only its title version and the header label.
- Main includes later documentation and evidence. Runtime and package/build identity match immutable v3.51.15; published tags and assets were not replaced.
- Windows portable ZIP contains "Frame Builder.exe" and "README.txt". The separately hosted versioned EXE is the updater payload.
- The stable feed points to v3.51.15. Fresh actual 3.51.14-to-3.51.15 download, digest verification, native confirmation, installation, visible relaunch, cleanup, settings, window size, custom filename and shortcut checks passed in the release run. Native file locking, accented filename, cross-volume staging and rollback also passed without reusing an earlier installer run.
- Prior 3.51.7 through 3.51.13 releases are development previews and are not stable feed entries. Previews through 3.51.12 require manual replacement. 3.51.13 was the independent-helper client used for the historical 3.51.13-to-3.51.14 test. Version 3.51.14 is the prior stable updater client.
- Original 3.51.6 had no updater, so its first installation requires the ZIP. Last user-accepted CAD/application geometry baseline remains Canvas Frame Builder 3.51.6.

## Preserved functional scope

- Original Snap, Top-Loading, Lightweight Adaptive Depth and Front Snap Borderless.
- Reinforced UV-printable panel joints, exact finished panel thickness and flat printing face.
- Optional Front Snap rear-perimeter frame springs, accepted reinforced breakaway easel, mounts and latch.
- Automatic/manual one-, two- and four-section planning, centered braces and hanger axes.
- Preview, detachable viewer, STL/STEP/3MF output and Bambu X1C exclusions.
- Browser source remains "browser/Canvas_Frame_v3_51_6_Builder_and_3D_Viewer.html". CAD source remains under "cad_source".
- Desktop title, installed-version label and package/update version are 3.51.18. Existing CAD/export version identifiers remain 3.51.6 where retained by the original source.
- Fusion Builder 1.4.2 is distinct. Rejected later Borderless fold-flat designs remain excluded.

## Source, build and testing

Use Node.js 22 on Windows:

~~~text
npm ci
npm run check
npm run build:windows
~~~

"Build_Windows.cmd" is the Windows shortcut. Output is under "dist".

- Legacy packaging helpers under cad_source are retained for baseline provenance. Desktop releases use the top-level npm/Electron build and release workflow; do not ship a legacy CAD ZIP as a desktop update.
- Runtime: "app/main.cjs", "app/preload.cjs", "app/desktop-ui.js", "app/update-*.cjs", "app/update-install.ps1".
- "scripts/sync-builder.cjs" generates desktop HTML from the preserved standalone model and updates only desktop-specific integration, title and installed-version label.
- 26 source checks pass, including staging location, redirected-volume selection, legacy cleanup, corrupted downloads, unsafe URLs/identity/version, retry/backoff, ETag persistence, cleanup ownership and real short-duration scheduler checks.
- Historical timeout and ETag-cache failures have negative controls. The Windows PowerShell missing-hash-command failure was reproduced in run 40178833753; corrected preflight passed in run 40178981099.
- Native frame/export suite covers all four styles, frame-spring toggle, active export guard, detached viewer, STL/STEP/3MF and isolated renderer.
- Full production native timing passed for the 3.51.16 release source in run 42344553672: first check 0 ms after schedule binding, native focus return at 120705 ms, and background check at 299998 ms.
- CI reruns frame/export checks. It may reuse full timer evidence only after checking a passed parent CI and unchanged relevant production sources; otherwise it runs the full wall-clock suite.
- Actual hosted installation/rollback passed in run 42344566211: held native file lock, accented custom filename, cross-volume staging, visible new window, forced-new-window failure, exact previous EXE restoration/restart and cleanup.
- Final 3.51.15-to-3.51.16 UI update and preference checks passed in run 42344566211. Its fixture removes the cached payload so the actual Download button must fetch and verify fresh bytes; cleanup asserts both helper logs and all transaction markers are gone. These use the previous portable EXE, real public feed, Download, busy guard, native confirmation, install/relaunch and saved preference/window/shortcut checks.
- Native integration scripts are for isolated test accounts/CI. Hosted updater integration explicitly requires a GitHub Windows runner.
- Prior-baseline local CAD regressions passed for all section choices, 13 spring/legacy cases and 15 reserved-bed safeguards. Those geometry sources are byte-identical in 3.51.15; the hosted native suite rechecked all four previews and exports. Commands: node cad_source/check_all_frame_sections.cjs; node cad_source/check_frame_springs.cjs; node cad_source/check_reserved_beds.cjs. Legacy reserved-bed scripts may write generated reports under Validation; keep those outputs out of releases.

## Identity, update feed, settings

- App ID: "com.techsavage3d.canvasframe".
- Feed: https://api.github.com/repos/TechSavage1989/Frame-Builder/releases/latest.
- Only stable releases with a valid matching manifest are offered. No separate binary repository or embedded credentials.
- Actual installed launcher path comes from "PORTABLE_EXECUTABLE_FILE", preserving custom filenames and shortcut targets.
- Per-user storage: Windows Roaming AppData "Canvas Frame Builder", normally "%APPDATA%\Canvas Frame Builder".
- Saved browser preferences remain in that existing profile. Window bounds are in "window-state.json".
- Updater files are under "updates": "check-cache.json", "install.log", transaction helper logs, downloaded hash-named EXEs, transaction/helper/health records, and one committed "rollback.exe".
- Same-volume transaction directories are transient and named ".frame-builder-update-<nonce>". From 3.51.18 they live in per-user updates storage or, for another-volume apps, at that volume's root with the Hidden attribute. Successful cleanup requires a healthy application and exited helper. Legacy sibling directories are accepted only for cleanup.
- Automatic checks occur at startup, every five minutes while online, and when the main window returns to focus after at least two minutes. They use single-flight requests, persistent validated cache/ETags, cooldowns and server backoff.
- Downloads and restart are user-controlled. Active model/export work prevents restart.
- Validation covers HTTPS repository/asset allowlists, size/SHA-256, PE format, exact product/version and release identity. Update ZIPs are not accepted.
- NSIS can use an x86 outer container for the x64 Electron application. Do not reject the correct portable wrapper solely because its outer PE machine is x86.
- Installer uses Windows PowerShell 5.1, explicit UTF-8 job reading, direct .NET SHA-256 and native module discovery. This avoids inherited PowerShell 7 module-path problems.
- Native negative controls: run 40184288439 shows detached PowerShell exits before preparation; actual UI run 40184559145 shows a directly attached helper dies when the GUI closes. Final independent-launcher lifecycle probe 40186547952 uses immutable 3.51.12, closes its actual GUI/portable parent, then verifies helper survival, replacement, a different visible healthy renderer and staging cleanup. This same-version diagnostic is not the genuine version migration. The historical 3.51.14 release gate separately verified 3.51.13 to 3.51.14; the current gate verifies 3.51.17 to 3.51.18.
- app/update-launch.cjs uses a short-lived Windows PowerShell bootstrap with Start-Process, native module precedence, a per-user working directory and redirected logs. It returns the actual independent helper PID. The GUI requires a matching live helper-ready record before exiting. Do not replace it with direct attached or detached Electron child-process launch.
- scripts/launch-matrix.cjs intentionally pins historical 3.51.10; scripts/launch-lifecycle.cjs intentionally pins historical 3.51.12. Both run only in isolated GitHub Windows CI and enable loopback debugging explicitly for the test. Production enables no debugger.

## Publication workflow

1. Start from latest maintained source. Increment package/package-lock versions for application changes. Never reuse a published version.
2. Update release notes, manifest notes and "release-validation.json". Set previousVersion to the appropriate prior updater-capable release; remove any old verifiedInstallerRun when application/version changes.
3. Sync authorized source to main and confirm hosted CI.
4. Create/update an unpublished matching "release/<version>" branch or run Windows Release from main.
5. The workflow builds a prerelease, checks its exact source/tag/assets/hashes and native behavior, then promotes only after installer verification. Failed final UI validation demotes it again. A deliberate bootstrap=true config keeps an initial update-capable preview prerelease and skips stable/UI promotion; the delivered 3.51.18 config has no bootstrap flag and sets previousVersion to 3.51.17.
6. Existing assets may be reverified after test/workflow repairs only if all production source/package/build identity matches the tag. Assets and tags remain immutable.
7. Recorded native installer tests can be reused only after validating the referenced job step succeeded, its production source matches, and its previous version matches. Final actual UI update still runs.
8. Allow the public stable feed to propagate after promotion. Verification uses normal backoff and logs unavailable feed responses rather than claiming current.
9. Update this handoff and AGENTS.md after completion. Preserve exact release source, CI evidence, hashes and limitations.

## Historical 3.51.15 asset digests

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| Frame_Builder_3.51.15_Windows_x64.exe | 100234877 | 9e8fea13988fe0c825be30a374d470354a61f70caefe42e8bf860bf87a963052 |
| Frame_Builder_3.51.15_Windows_x64.zip | 100243998 | 40dcec6a4ebb42db140ca3aa95207f351622059b060f7e5d72c86ddc1fec6f7b |

The hosted manifest and checksum file, and the stable-named EXE inside the ZIP, match those assets. Permanent machine-readable evidence is in validation/RELEASE_VERIFICATION_3.51.15.json. Historical 3.51.14 evidence remains in validation/RELEASE_VERIFICATION_3.51.14.json. Exact-source CI and the complete release run both passed for 1ff64849330e780c9e102b70af14975e3b67119e on hosted Windows Server 2025 (windows-2025-vs2026 image 20261021.278.1).

## Remaining limitations

- Not code signed. SHA-256 verifies integrity against the trusted release manifest, not publisher signing.
- Hosted Windows validation passed. The user's own Windows PC has not been tested by this session. Windows x64 portable is the supported target; macOS/Linux packaging was not performed.
- Offline/errors and Retry-After throttling are injected at the request layer and checked through native IPC/UI. No live shared-IP API limit or OS-wide network disconnect was forced.
- Mechanical geometry is unchanged; no new physical print/fit/load testing was performed.
- Hard power loss or forced termination of the installer helper was not tested; incomplete transactions are retained for recovery.
- Removable/exFAT and network-share installations were not tested. Cross-volume staging was validated between hosted Windows C: and D: drives.
- License remains unspecified; package declaration is UNLICENSED. Do not choose a license without authorization.
- Local Linux display/network restrictions are not target-platform validation. Use the hosted Windows workflow for portable verification.


## README refresh (2026-10-25)

Documentation-only update: reorganized the root README around the existing app icon, release downloads, numbered first-run steps, features, settings and update guidance. Claims were checked against current source, workflows and release metadata. Application source, versions, tags, release assets and repository access are unchanged. This documentation pass did not rerun physical printing or manual Windows PC tests; existing qualification limits above still apply.

## Repository layout (2026-10-26)

The root is reserved for README.md, AGENTS.md, DEVELOPMENT_HANDOFF.md, manifests, build entry points and the existing tool configuration. app/, browser/ and cad_source/ retain their existing source roles; assets/ holds branding; scripts/ holds build and test tooling; validation/ holds evidence. Supplementary guides belong in docs/. Current release notes are docs/releases/RELEASE_NOTES.md; before the next app release archive the previous notes as docs/releases/v<version>.md. Never add versioned notes or build outputs at the root. Keep published package filenames unchanged.

Run `node scripts/check-layout.cjs` before committing; CI rejects unexpected tracked or unignored root entries. Layout-only changes do not increment the app version, create tags/releases, or replace published assets. Do not use a release-trigger commit marker or a release branch for cleanup work.
