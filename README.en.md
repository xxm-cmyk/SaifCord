<div align="center">

# SaifCord

**SC_- · Founded by Saif**

### An Arabic-first, customizable Discord client mod

**An independent derivative based on Equicord, which is built on Vencord.**

[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)

</div>

---

## About

SaifCord is an independent derivative focused on an Arabic Discord experience, including right-to-left text support and customizable plugins.

The project is under active development. Files present in the repository do not imply that every feature or installer is ready for use; features will be documented after they are tested.

## Build from source

Requirements: Node.js 22 or newer, pnpm at the version specified in package.json, and Git.

~~~bash
git clone https://github.com/xxm-cmyk/SaifCord.git
cd SaifCord
pnpm install --frozen-lockfile
pnpm build
~~~

Development and verification commands are listed in package.json. Do not run injection or uninstall commands before reviewing their instructions and understanding the backup and restore behavior.

## Official releases

Ready-to-use builds are published on [GitHub Releases](https://github.com/xxm-cmyk/SaifCord/releases). To publish a new version, update the version in package.json, push the changes to main, then manually run the **SaifCord Release** workflow from the Actions tab on the main branch. The workflow validates and builds the project, creates the vX.Y.Z tag, and uploads release assets including the Windows installer.

If the Releases page is empty, no official release has been published yet. Source files alone are not a ready-to-install build.

## Credits and licensing

SaifCord is a derivative project. Original file-level notices and licenses are retained. See NOTICE.md for current attribution guidance, TRADEMARK.md for the SaifCord identity policy, UPSTREAM_NOTICE.md and UPSTREAM_TRADEMARK.md for preserved Esharq-era notices where applicable, LICENSE for GPL-3.0-or-later, and PRIVACY_POLICY.md for privacy details.

The core is based on [Equicord](https://github.com/Equicord/Equicord), which is itself based on [Vencord](https://github.com/Vendicated/Vencord).

## Disclaimer

SaifCord is an unofficial modification of the Discord client and is not affiliated with Discord Inc. Client modifications conflict with Discord's Terms of Service and may result in account action. Use at your own risk.