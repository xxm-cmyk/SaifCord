const {
    Client,
    Events,
    GatewayIntentBits,
    REST,
    Routes,
    SlashCommandBuilder
} = require("discord.js");
const { searchPlugins } = require("./src/catalog");

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const EXPECTED_BOT_ID = "1528492372248236183";
const COMPONENTS_V2_FLAG = 1 << 15;

if (!DISCORD_TOKEN) {
    console.error("[SaifBot] Missing DISCORD_TOKEN. Add it as a Secret environment variable in Bot-Hosting.");
    process.exit(1);
}

const pluginCommand = new SlashCommandBuilder()
    .setName("plugin")
    .setNameLocalizations({ ar: "بلوقن" })
    .setDescription("Search for a SaifCord plugin")
    .setDescriptionLocalizations({ ar: "ابحث عن إضافة في SaifCord" })
    .addStringOption(option => option
        .setName("query")
        .setNameLocalizations({ ar: "الاسم" })
        .setDescription("The plugin name, even approximately")
        .setDescriptionLocalizations({ ar: "اسم الإضافة أو جزء منه" })
        .setRequired(true)
        .setMaxLength(64)
    );

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

function makePluginCard(plugin, alternatives) {
    const description = plugin.description || "إضافة متاحة ضمن مكتبة SaifCord.";
    const alternativeNames = alternatives
        .filter(item => item.name !== plugin.name && item.score >= plugin.score - 0.12)
        .slice(0, 3)
        .map(item => item.name);

    const detail = alternativeNames.length
        ? description + "\n\nنتائج قريبة: " + alternativeNames.join("، ")
        : description;

    const pluginUrl = "https://esharq.org/plugins/" + encodeURIComponent(plugin.name);

    return {
        type: 17,
        components: [
            { type: 10, content: "**" + plugin.name + "**" },
            { type: 10, content: detail.slice(0, 1900) },
            { type: 14, divider: true, spacing: 1 },
            {
                type: 1,
                components: [
                    {
                        type: 2,
                        style: 5,
                        label: "فتح الإضافة",
                        url: pluginUrl
                    }
                ]
            }
        ]
    };
}

async function registerCommands(applicationId) {
    const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(applicationId), {
        body: [pluginCommand.toJSON()]
    });
    console.log("[SaifBot] Registered /plugin (localized as /بلوقن).");
}

client.once(Events.ClientReady, async readyClient => {
    console.log("[SaifBot] Logged in as " + readyClient.user.tag + " (" + readyClient.user.id + ").");

    if (readyClient.user.id !== EXPECTED_BOT_ID) {
        console.warn("[SaifBot] Bot ID does not match SaifCord's in-chat card ID. Expected " + EXPECTED_BOT_ID + ".");
        console.warn("[SaifBot] The slash command will work, but SaifCord's inline plugin card needs the matching bot ID in src/utils/constants.ts.");
    }

    try {
        await registerCommands(readyClient.user.id);
    } catch (error) {
        console.error("[SaifBot] Failed to register slash commands:", error);
    }
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== "plugin" && interaction.commandName !== "بلوقن") return;

    const query = interaction.options.getString("query", true).trim();
    if (!query) {
        await interaction.reply({ content: "اكتب اسم الإضافة للبحث عنها.", ephemeral: true });
        return;
    }

    const matches = searchPlugins(query, 5);
    if (!matches.length) {
        await interaction.reply({
            content: "ما لقيت إضافة قريبة من **" + query.slice(0, 80) + "**. جرّب الاسم الإنجليزي أو جزءاً منه.",
            ephemeral: true
        });
        return;
    }

    const selected = matches[0];
    try {
        await interaction.reply({
            flags: COMPONENTS_V2_FLAG,
            components: [makePluginCard(selected, matches)],
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        console.error("[SaifBot] Failed to send plugin card:", error);
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content: "تعذّر عرض بطاقة الإضافة. راجع سجل البوت.", ephemeral: true }).catch(() => {});
        } else {
            await interaction.reply({ content: "تعذّر عرض بطاقة الإضافة. راجع سجل البوت.", ephemeral: true }).catch(() => {});
        }
    }
});

client.on(Events.Error, error => console.error("[SaifBot] Discord client error:", error));
process.on("unhandledRejection", error => console.error("[SaifBot] Unhandled rejection:", error));

client.login(DISCORD_TOKEN).catch(error => {
    console.error("[SaifBot] Login failed. Check DISCORD_TOKEN and the bot's authorization.", error);
    process.exitCode = 1;
});
