
const CONFIG = {
    name: "Fishy.js",
    version: "0.5.4",
    timezone: "America/Chicago",
    targetName: "Gina K.",

    fosterHQ: "https://app.jotform.com/261505418388159",
    staffHQ: "https://app.jotform.com/261618243154151",

    supplyRequest: "https://docs.google.com/forms/d/e/1FAIpQLSdD5mvrzvU6rsJqlQaJTFXa1d04cMG_VDNVDImCIbFpA3UzeA/viewform",
    fosterClass: "https://form.jotform.com/260996424139062",

    // Enable or disable !staffhq in TEST_ENV.
    allowStaffCommandsInTestEnv: true,

    // Enable or disable !testwelcome in TEST_ENV.
    allowWelcomeTestCommand: true
};

const WELCOME_MESSAGE =
    "Hey! 👋 Welcome to the group!\n\n" +
    "I'm Fishy.js, the Fishy's Friends Rescue bot. 🐟\n\n" +
    "I can help with a few things around here. Type !help to see what I can do!\n\n" +
    "Glad to have you aboard! 🐾";

export default {
    async fetch(request, env) {
        if (request.method === "GET") {
            return new Response(`${CONFIG.name} v${CONFIG.version} is online.`);
        }

        if (request.method !== "POST") {
            return new Response("Method Not Allowed", { status: 405 });
        }

        let payload;

        try {
            payload = await request.json();
        } catch {
            return new Response("Invalid JSON", { status: 400 });
        }

        // Ignore messages from bots.
        if (payload.sender_type === "bot") {
            return new Response("OK");
        }

        // Load group configuration.
        let bots;

        try {
            bots = JSON.parse(env.GROUPME_BOTS_JSON);
        } catch (error) {
            console.error("Invalid GROUPME_BOTS_JSON:", error);
            return new Response("Invalid bot configuration", { status: 500 });
        }

        // Find the configuration matching the incoming group.
        const groupEntry = Object.entries(bots).find(
            ([, entry]) => entry.group_id === payload.group_id
        );

        if (!groupEntry) {
            console.log("Unknown group:", payload.group_id);
            return new Response("OK");
        }

        const [groupKey, group] = groupEntry;

        if (!group.bot_id) {
            return new Response("OK");
        }

        const botId = group.bot_id;

        // Shared GroupMe message sender.
        async function sendMessage(text) {
            const response = await fetch(
                "https://api.groupme.com/v3/bots/post",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        bot_id: botId,
                        text
                    })
                }
            );

            if (!response.ok) {
                throw new Error(
                    `GroupMe returned ${response.status}: ${await response.text()}`
                );
            }
        }

        // Determine staff command permissions.
        const isStaffGroup =
            groupKey === "EXEC" ||
            groupKey === "FFR" ||
            (
                 groupKey === "TEST_ENV" &&
                CONFIG.allowStaffCommandsInTestEnv
            );

        // All commands are case-insensitive.
        const command = payload.text?.trim().toLowerCase();

        // !testwelcome - Manually test welcome message in TEST_ENV.
        if (command === "!testwelcome") {
            if (
                groupKey !== "TEST_ENV" ||
                !CONFIG.allowWelcomeTestCommand
            ) {
                return new Response("OK");
            }

            try {
                await sendMessage(WELCOME_MESSAGE);
            } catch (error) {
                console.error("!testwelcome failed:", error);
            }

            return new Response("OK");
        }

        // Detect new members joining or being added.
        const eventType = payload.event?.type || "";

        const membershipEvent =
            /membership\..*(joined|added|rejoined)/i.test(eventType);

        const systemText = payload.text?.trim() || "";

        const membershipText =
            /^.+ joined the group\.?$/i.test(systemText) ||
            /^.+ added .+ to the group\.?$/i.test(systemText);

        const isNewMember =
            membershipEvent ||
            (
                (payload.system === true ||
                 payload.sender_type === "system") &&
                membershipText
            );

        if (isNewMember) {
            try {
                const welcomeKey = payload.id
                    ? `welcome:${payload.id}`
                    : null;

                if (
                    welcomeKey &&
                    await env.DAILY_REPLIES.get(welcomeKey)
                ) {
                    return new Response("OK");
                }

                await sendMessage(WELCOME_MESSAGE);

                if (welcomeKey) {
                    await env.DAILY_REPLIES.put(
                        welcomeKey,
                        "sent",
                        { expirationTtl: 2592000 }
                    );
                }
            } catch (error) {
                console.error("Welcome message failed:", error);
            }

            return new Response("OK");
        }

        // Ignore other system messages.
        if (
            payload.system === true ||
            payload.sender_type === "system"
        ) {
            return new Response("OK");
        }

        // !help - List available commands.
        if (command === "!help") {
            const commands = [
                "🐟 Fishy.js Commands:",
                "",
                "!fosterhq   - Foster HQ",
                ...(isStaffGroup
                    ? ["!staffhq     - Staff HQ"]
                    : []),
                "!req           - Supply request form",
                "!class         - SWOKK9 virtual foster class",
                "!ff              - Random dog fact",
            ];

            try {
                await sendMessage(commands.join("\n"));
            } catch (error) {
                console.error("!help failed:", error);
            }

            return new Response("OK");
        }

        // !fosterhq - Available in all groups.
        if (command === "!fosterhq") {
            try {
                await sendMessage(
                    `🐾 Foster HQ:\n${CONFIG.fosterHQ}`
                );
            } catch (error) {
                console.error("!fosterhq failed:", error);
            }

            return new Response("OK");
        }

        // !staffhq - Available only in permitted groups.
        if (command === "!staffhq") {
            if (!isStaffGroup) {
                return new Response("OK");
            }

            try {
                await sendMessage(
                    `🔒 Staff HQ:\n${CONFIG.staffHQ}`
                );
            } catch (error) {
                console.error("!staffhq failed:", error);
            }

            return new Response("OK");
        }

        // !req - Supply request form. Available in all groups.
        if (command === "!req") {
            try {
                await sendMessage(
                    `🐟 SUPPLY REQUEST\n\n` +
                    `Submit a request here:\n${CONFIG.supplyRequest}`
                );
            } catch (error) {
                console.error("!req failed:", error);
            }

            return new Response("OK");
        }

        // !class - SWOKK9 virtual foster class. Available in all groups.
        if (command === "!class") {
            try {
                await sendMessage(
                    `🎓 SWOKK9 Virtual Foster Class\n` +
                    `Sign up here:\n${CONFIG.fosterClass}`
                );
            } catch (error) {
                console.error("!class failed:", error);
            }

            return new Response("OK");
        }

        // !ff - Existing random dog fact functionality.
        if (command === "!ff") {
            try {
                const response = await fetch(
                    "https://dogapi.dog/api/v1/facts?raw=true"
                );
        
                if (!response.ok) {
                    throw new Error(
                        `Dog API returned ${response.status}`
                    );
                }
        
                const fact = (await response.text()).trim();
        
                if (!fact) {
                    throw new Error("Empty fact returned");
                }
        
                await sendMessage(
                    "🐟 Fishy's Dog Fact\n\n" + fact
                );
        
            } catch (error) {
                console.error("!ff failed:", error);
            }
        
            return new Response("OK");
        }

        // Daily reminder remains restricted to Gina.
        if (payload.name !== CONFIG.targetName) {
            return new Response("OK");
        }

        // Determine today's date in Central time.
        const now = new Date();

        const dateKey = new Intl.DateTimeFormat("en-CA", {
            timeZone: CONFIG.timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(now);

        const key = `reminder:${payload.sender_id}:${dateKey}`;

        // Check whether today's reminder has already been sent.
        const alreadyReplied = await env.DAILY_REPLIES.get(key);

        if (alreadyReplied) {
            return new Response("OK");
        }

        // Format the date and weekday.
        const today = new Intl.DateTimeFormat("en-US", {
            timeZone: CONFIG.timezone,
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        }).format(now);

        const message =
            `Hi ${payload.name}! Just wanted to remind you that today is ${today}.`;

        try {
            await sendMessage(message);

            await env.DAILY_REPLIES.put(key, "sent", {
                expirationTtl: 172800
            });

        } catch (error) {
            console.error("Daily reminder failed:", error);
        }

        return new Response("OK");
    }
};
