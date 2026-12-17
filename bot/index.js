const {
    Client,
    Events,
    GatewayIntentBits,
    PermissionFlagsBits,
    REST,
    Routes,
    SlashCommandBuilder
} = require("discord.js");
const { searchPlugins } = require("./src/catalog");

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const EXPECTED_BOT_ID = "1581986150254387312";
const COMPONENTS_V2_FLAG = 1 << 15;

if (!DISCORD_TOKEN) {
    console.error("[SaifBot] Missing DISCORD_TOKEN. Add it as a Secret environment variable in Bot-Hosting.");
    process.exit(1);
}

const pluginCommand = new SlashCommandBuilder()
    .setName("plugin")
    .setDescription("Search for a plugin in SaifCord")
    .addStringOption(option => option
        .setName("name")
        .setDescription("Plugin name or part of its name")
        .setRequired(true)
        .setMaxLength(64)
    );

const sayCommand = new SlashCommandBuilder()
    .setName("say")
    .setDescription("Send a message as SaifCord System")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(option => option
        .setName("message")
        .setDescription("The message the bot should send")
        .setRequired(true)
        .setMaxLength(2000)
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

    const pluginPath = String(plugin.folder || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
    const pluginUrl = "https://github.com/xxm-cmyk/SaifCord/tree/main/" + pluginPath;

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
                        label: "Open plugin",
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
        body: [pluginCommand.toJSON(), sayCommand.toJSON()]
    });
    console.log("[SaifBot] Registered /plugin and /say (Administrator only).");
}

client.once(Events.ClientReady, async readyClient => {
    console.log("[SaifBot] Logged in as " + readyClient.user.tag + " (" + readyClient.user.id + ").");

    if (readyClient.user.id !== EXPECTED_BOT_ID) {
        console.warn("[SaifBot] Bot ID does not match SaifCord's in-chat card ID. Expected " + EXPECTED_BOT_ID + ".");
        console.warn("[SaifBot] The slash command will work, but SaifCord's inline plugin card needs the matching SAIFCORD_BOT_USER_ID in src/utils/constants.ts.");
    }

    try {
        await registerCommands(readyClient.user.id);
    } catch (error) {
        console.error("[SaifBot] Failed to register slash commands:", error);
    }
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName === "say") {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({
                content: "You need Administrator permission to use this command.",
                ephemeral: true
            });
            return;
        }

        const message = interaction.options.getString("message", true).trim();
        if (!message) {
            await interaction.reply({ content: "The message cannot be empty.", ephemeral: true });
            return;
        }

        await interaction.reply({
            content: message,
            allowedMentions: { parse: [] }
        });
        return;
    }

    if (interaction.commandName !== "plugin") return;

    const query = interaction.options.getString("name", true).trim();
    if (!query) {
        await interaction.reply({ content: "Enter a plugin name to search.", ephemeral: true });
        return;
    }

    const matches = searchPlugins(query, 5);
    if (!matches.length) {
        await interaction.reply({
            content: "No plugin found close to **" + query.slice(0, 80) + "**. Try its English name or part of it.",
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
