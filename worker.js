// Cloudflare Worker для @soldforsoul_bot (100% бесплатно, 24/7, без серверов)
// Переменные окружения (Settings -> Variables and Secrets):
//   BOT_TOKEN   = токен от @BotFather (лучше тип Secret)
//   WEBAPP_URL  = https://имя-твоего-сайта.netlify.app
//   ADMIN_ID    = твой числовой telegram id (опционально, для команды /drop)
//   (опционально) KV-хранилище с именем привязки SUBS — для подписки на дропы

const SOLDFORSOUL_CHANNEL = "https://t.me/soldforsoul";
const SOULSHELL_CHANNEL = "https://t.me/soulshell1";
const ORDER_CONTACT = "https://t.me/soldforsoul1";

const WELCOME_TEXT =
  "<b>soldforsoul / soulshell</b>\n\n" +
  "открывай каталог прямо здесь, следи за новыми дропами или пиши по заказу.";

const DELIVERY_TEXT =
  "<b>оплата и доставка</b>\n\n" +
  "— заказ и уточнение замеров: @soldforsoul1\n" +
  "— доставка: СДЭК / курьер / самовывоз (уточняй при заказе)\n" +
  "— все актуальные вещи и архив смотри в каталоге";

async function tgCall(token, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

async function getSubs(env) {
  if (!env.SUBS) return [];
  const raw = await env.SUBS.get("subscribers");
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

async function saveSubs(env, list) {
  if (!env.SUBS) return false;
  await env.SUBS.put("subscribers", JSON.stringify([...new Set(list)]));
  return true;
}

function mainInlineKb(webappUrl, isSub = false) {
  return {
    inline_keyboard: [
      [{ text: "открыть магазин", web_app: { url: webappUrl } }],
      [
        { text: "soldforsoul", url: SOLDFORSOUL_CHANNEL },
        { text: "soulshell", url: SOULSHELL_CHANNEL },
      ],
      [
        { text: "оплата и доставка", callback_data: "info_delivery" },
        { text: "написать", url: ORDER_CONTACT },
      ],
      [{ text: isSub ? "дропы: вкл" : "уведомления о дропах", callback_data: "toggle_drops" }],
    ],
  };
}

function bottomReplyKb(webappUrl) {
  return {
    keyboard: [
      [
        { text: "каталог", web_app: { url: webappUrl } },
        { text: "доставка" },
      ],
      [{ text: "дропы" }, { text: "связь" }],
    ],
    resize_keyboard: true,
  };
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return new Response("soldforsoul_bot worker is running", { status: 200 });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const token = (env.BOT_TOKEN || "").trim();
    const webappUrl = (env.WEBAPP_URL || "https://soldforsoul.netlify.app").trim();
    const adminId = Number(env.ADMIN_ID || 0);

    if (!token) {
      return new Response("BOT_TOKEN is missing", { status: 500 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    // Inline кнопки (callback_query)
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message?.chat?.id;
      const messageId = cq.message?.message_id;
      const userId = cq.from?.id;

      if (cq.data === "info_delivery" && chatId && messageId) {
        await tgCall(token, "editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text: DELIVERY_TEXT,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "написать @soldforsoul1", url: ORDER_CONTACT }],
              [{ text: "← назад", callback_data: "back_main" }],
            ],
          },
        });
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
      } else if (cq.data === "back_main" && chatId && messageId) {
        const subs = await getSubs(env);
        await tgCall(token, "editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text: WELCOME_TEXT,
          parse_mode: "HTML",
          reply_markup: mainInlineKb(webappUrl, subs.includes(userId)),
        });
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
      } else if (cq.data === "toggle_drops" && chatId && messageId && userId) {
        if (!env.SUBS) {
          await tgCall(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "подписка скоро заработает — пока следи в каналах",
            show_alert: false,
          });
        } else {
          const subs = await getSubs(env);
          let note;
          let isSub;
          if (subs.includes(userId)) {
            await saveSubs(env, subs.filter((id) => id !== userId));
            note = "уведомления выключены";
            isSub = false;
          } else {
            subs.push(userId);
            await saveSubs(env, subs);
            note = "уведомления включены";
            isSub = true;
          }
          await tgCall(token, "editMessageReplyMarkup", {
            chat_id: chatId,
            message_id: messageId,
            reply_markup: mainInlineKb(webappUrl, isSub),
          });
          await tgCall(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: note,
          });
        }
      }
      return new Response("OK", { status: 200 });
    }

    // Обычные сообщения и команды
    const msg = update.message;
    if (!msg || !msg.chat) return new Response("OK", { status: 200 });

    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = (msg.text || "").trim();
    const low = text.toLowerCase();

    if (low === "/start") {
      const subs = await getSubs(env);
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: WELCOME_TEXT,
        parse_mode: "HTML",
        reply_markup: mainInlineKb(webappUrl, subs.includes(userId)),
      });
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "быстрое меню внизу ↓",
        reply_markup: bottomReplyKb(webappUrl),
      });
    } else if (low === "/shop" || low === "каталог") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "открыть каталог:",
        reply_markup: {
          inline_keyboard: [[{ text: "открыть магазин", web_app: { url: webappUrl } }]],
        },
      });
    } else if (low === "/delivery" || low === "доставка") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: DELIVERY_TEXT,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "написать @soldforsoul1", url: ORDER_CONTACT }],
            [{ text: "открыть магазин", web_app: { url: webappUrl } }],
          ],
        },
      });
    } else if (low === "связь") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "по заказу и вопросам:",
        reply_markup: {
          inline_keyboard: [
            [{ text: "написать @soldforsoul1", url: ORDER_CONTACT }],
            [
              { text: "soldforsoul", url: SOLDFORSOUL_CHANNEL },
              { text: "soulshell", url: SOULSHELL_CHANNEL },
            ],
          ],
        },
      });
    } else if (low === "дропы") {
      if (!env.SUBS) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: "все анонсы новых дропов пока публикуются в каналах:",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "soldforsoul", url: SOLDFORSOUL_CHANNEL },
                { text: "soulshell", url: SOULSHELL_CHANNEL },
              ],
            ],
          },
        });
      } else {
        const subs = await getSubs(env);
        let reply;
        let isSub;
        if (subs.includes(userId)) {
          await saveSubs(env, subs.filter((id) => id !== userId));
          reply = "уведомления о дропах выключены.";
          isSub = false;
        } else {
          subs.push(userId);
          await saveSubs(env, subs);
          reply = "готово — пришлю уведомление, когда выйдет новый дроп.";
          isSub = true;
        }
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: reply,
          reply_markup: mainInlineKb(webappUrl, isSub),
        });
      }
    } else if (low === "/id") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `твой id: <code>${userId}</code>`,
        parse_mode: "HTML",
      });
    } else if (low.startsWith("/drop") && adminId && userId === adminId) {
      const announce = text.slice(5).trim();
      if (!announce) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: "использование: /drop текст нового дропа",
        });
      } else if (!env.SUBS) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: "для рассылки подключи KV с именем SUBS в настройках воркера.",
        });
      } else {
        const subs = await getSubs(env);
        let sent = 0;
        for (const uid of subs) {
          const r = await tgCall(token, "sendMessage", {
            chat_id: uid,
            text: announce,
            reply_markup: {
              inline_keyboard: [[{ text: "открыть магазин", web_app: { url: webappUrl } }]],
            },
          });
          if (r && r.ok) sent += 1;
        }
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: `рассылка завершена: ${sent} / ${subs.length}`,
        });
      }
    }

    return new Response("OK", { status: 200 });
  },
};
  
