// Notify the receiver of a chat message.
// The app sends only the message id. Everything shown in the notification is read from the
// database, so a caller cannot notify strangers or invent the sender or text.

import { createClient } from "npm:@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_AGE_MS = 5 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const shorten = (s: string, max: number) => (s.length > max ? s.slice(0, max - 3) + "..." : s);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = await db.auth.getUser(jwt);
    const user = auth?.user;
    if (!user) return reply({ error: "Not signed in" }, 401);

    const body = await req.json().catch(() => null);
    const messageId = body?.message_id;
    if (typeof messageId !== "string" || !UUID.test(messageId)) {
      return reply({ error: "message_id is required" }, 400);
    }

    const { data: message, error: messageError } = await db
      .from("messages")
      .select("book_id, from_user_id, to_user_id, text, created_at")
      .eq("id", messageId)
      .maybeSingle();
    if (messageError) throw messageError;
    // Same answer for "missing" and "not yours", so ids cannot be probed.
    if (!message || message.from_user_id !== user.id) return reply({ error: "Not found" }, 404);
    if (Date.now() - new Date(message.created_at).getTime() > MAX_AGE_MS) {
      return reply({ ok: true, sent: 0 });
    }

    const { data: tokens, error: tokenError } = await db
      .from("push_tokens")
      .select("token")
      .eq("user_id", message.to_user_id);
    if (tokenError) throw tokenError;
    if (!tokens?.length) return reply({ ok: true, sent: 0 });

    const { data: book } = UUID.test(message.book_id)
      ? await db.from("books").select("title").eq("id", message.book_id).maybeSingle()
      : { data: null };

    const sender = shorten(String(user.user_metadata?.name || "Someone"), 50);
    const title = book?.title
      ? `${sender} (${shorten(book.title, 50)})`
      : `Message from ${sender}`;

    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(
        tokens.map(({ token }) => ({
          to: token,
          title,
          body: shorten(message.text, 80),
          sound: "default",
        }))
      ),
    });
    if (!res.ok) {
      console.error("Expo push error:", res.status);
      return reply({ error: "Push delivery failed" }, 502);
    }
    return reply({ ok: true, sent: tokens.length });
  } catch (e) {
    console.error("send-message-notification error:", e);
    return reply({ error: "Internal error" }, 500);
  }
});
