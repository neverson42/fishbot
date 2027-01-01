
/**
 * Fishy.js
 * GroupMe chatbot for Fishy's Friends Rescue
 *
 * Hosted on Cloudflare Workers
 * Repository: fishbot
 */

const CONFIG = {
    name: "Fishy.js",
    version: "0.1.0",
    timezone: "America/Chicago"
};

export default {
    async fetch(request, env, ctx) {
        // Basic endpoint information
        if (request.method === "GET") {
            return new Response(
                `${CONFIG.name} v${CONFIG.version} is online.`,
                {
                    status: 200,
                    headers: {
                        "Content-Type": "text/plain"
                    }
                }
            );
        }

        // GroupMe webhook endpoint
        if (request.method === "POST") {
            try {
                const payload = await request.json();

                // Message handling will be implemented here.

                return new Response("OK", {
                    status: 200
                });

            } catch (error) {
                return new Response("Invalid JSON", {
                    status: 400
                });
            }
        }

        // Unsupported request method
        return new Response("Method Not Allowed", {
            status: 405,
            headers: {
                "Allow": "GET, POST"
            }
        });
    }
};
