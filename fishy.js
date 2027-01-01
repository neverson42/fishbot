
const CONFIG = {
    name: "Fishy.js",
    version: "0.3.0",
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
            console.log("Name:", payload.name);
            console.log("User ID:", payload.sender_id);
        } catch {
            return new Response("Invalid JSON", { status: 400 });
        }

        // Ignore messages from bots and anyone other than Gina.
        if (
            payload.sender_type === "bot" ||
            payload.name !== CONFIG.targetName
        ) {
            return new Response("OK");
        }

        // Handle !ff - random dog fact.
        if (payload.text?.trim().toLowerCase() === "!ff") {
            let message;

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

                message = fact;
            } catch (error) {
                console.error("Fact fetch failed:", error);
                message = "Fishy couldn't reel in a fact right now. Try again later!";
            }

            const groupMeResponse = await fetch(
                "https://api.groupme.com/v3/bots/post",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        bot_id: env.GROUPME_BOT_ID,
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

        // Send the message through GroupMe.
        const groupMeResponse = await fetch(
            "https://api.groupme.com/v3/bots/post",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    bot_id: env.GROUPME_BOT_ID,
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
