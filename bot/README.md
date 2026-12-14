# SaifBot

Discord bot for the SaifCord community. The bot searches the plugin folders in the parent SaifCord repository and returns a Components V2 message that SaifCord's existing `EquicordHelper` recognizes as an inline, per-user plugin card.

## Command

- `/plugin` (Arabic localization: `/بلوقن`)
- Required option: `query` (Arabic localization: `الاسم`)
- Search is fuzzy, so partial or slightly misspelled plugin names can still match.

## Local development

From the repository root:

```sh
cd bot
npm install
DISCORD_TOKEN=your-token npm start
```

Keep the token private. Never commit `.env` or a real token.

## Bot-Hosting

This deployment is linked to the repository root. Configure:

- Runtime: Node.js 24
- Entry file: `bot/index.js`
- Start command: `cd /home/container/bot && npm install --no-fund --no-audit && exec node index.js`
- Environment secret: `DISCORD_TOKEN`

The app already recognizes the SaifCord bot ID `1528492372248236183` in `src/utils/constants.ts`. The token must belong to that bot for the in-chat plugin card to appear. If it belongs to a different bot, update the client-side allowlist to that bot's verified ID before expecting inline cards.

The catalog is read from `src/plugins`, `src/equicordplugins`, `src/saifcordplugins` and `src/userplugins` at startup. Restart after pulling repository updates so the search index refreshes.
