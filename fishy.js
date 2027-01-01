
const CONFIG = {
    name: "Fishy.js",
    version: "0.4.0",
    timezone: "America/Chicago",
    targetName: "Gina K."
};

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
        const group = Object.values(bots).find(
            entry => entry.group_id === payload.group_id
        );

        // Ignore unknown groups.
        if (!group?.bot_id) {
            console.log("Unknown group:", payload.group_id);
            return new Response("OK");
        }

        const botId = group.bot_id;

        // !ff - Random dog fact. Available to everyone.
        if (payload.text?.trim().toLowerCase() === "!ff") {
            try {
                const response = await fetch(
                    "https://dogapi.dog/api/v1/facts?raw=true"
                );

                if (!response.ok) {
                    throw new Error(`Dog API returned ${response.status}`);
                }

                const fact = (await response.text()).trim();

                if (!fact) {
                    throw new Error("Empty fact returned");
                }

                const sent = await fetch(
                    "https://api.groupme.com/v3/bots/post",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            bot_id: botId,
                            text: fact
                        })
                    }
                );

                if (!sent.ok) {
                    throw new Error(
                        `GroupMe returned ${sent.status}: ${await sent.text()}`
                    );
                }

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

        // Send the daily reminder through the matching group bot.
        const groupMeResponse = await fetch(
            "https://api.groupme.com/v3/bots/post",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    bot_id: botId,
                    text: message
                })
            }
        );

        if (!groupMeResponse.ok) {
            console.error(
                "GroupMe send failed:",
                groupMeResponse.status,
                await groupMeResponse.text()
            );

            return new Response("GroupMe send failed", { status: 502 });
        }

        // Record that today's reminder was sent.
        await env.DAILY_REPLIES.put(key, "sent", {
            expirationTtl: 172800
        });

        return new Response("OK");
    }
};
