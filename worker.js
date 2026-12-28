// Cloudflare Worker для @soldforsoul_bot
// Переменные окружения (Settings -> Variables and Secrets):
//   BOT_TOKEN   = токен от @BotFather (тип Secret)
//   WEBAPP_URL  = https://имя-твоего-сайта.netlify.app

const SOLDFORSOUL_CHANNEL = "https://t.me/soldforsoul";
const SOULSHELL_CHANNEL = "https://t.me/soulshell1";
const ORDER_CONTACT = "https://t.me/soldforsoul1";

const WELCOME_TEXT =
  "<b>soldforsoul / soulshell</b>\n\n" +
  "Добро пожаловать. Откройте каталог прямо в Telegram, " +
  "перейдите в каналы брендов или свяжитесь с нами для оформления заказа.";

const DELIVERY_TEXT =
  "<b>Оплата и доставка</b>\n\n" +
  "• <b>По вопросам и заказу:</b> @soldforsoul1\n" +
  "• <b>Доставка:</b> любая удобная (Ozon, СДЭК и др.)\n" +
  "• <b>Оплата:</b> СБП";

async function tgCall(token, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function mainInlineKb(webappUrl) {
  return {
    inline_keyboard: [
      [{ text: "Открыть каталог", web_app: { url: webappUrl } }],
      [
        { text: "soldforsoul", url: SOLDFORSOUL_CHANNEL },
        { text: "soulshell", url: SOULSHELL_CHANNEL },
      ],
      [
        { text: "Оплата и доставка", callback_data: "info_delivery" },
        { text: "Написать", url: ORDER_CONTACT },
      ],
    ],
  };
}

function bottomReplyKb(webappUrl) {
  return {
    keyboard: [
      [
        { text: "Каталог", web_app: { url: webappUrl } },
        { text: "Оплата и доставка" },
      ],
      [{ text: "Связаться" }],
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

      if (cq.data === "info_delivery" && chatId && messageId) {
        await tgCall(token, "editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text: DELIVERY_TEXT,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "Написать @soldforsoul1", url: ORDER_CONTACT }],
              [{ text: "← Назад", callback_data: "back_main" }],
            ],
          },
        });
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
      } else if (cq.data === "back_main" && chatId && messageId) {
        await tgCall(token, "editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text: WELCOME_TEXT,
          parse_mode: "HTML",
          reply_markup: mainInlineKb(webappUrl),
        });
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
      }
      return new Response("OK", { status: 200 });
    }

    // Сообщения и команды
    const msg = update.message;
    if (!msg || !msg.chat) return new Response("OK", { status: 200 });

    const chatId = msg.chat.id;
    const text = (msg.text || "").trim();
    const low = text.toLowerCase();

    if (low === "/start") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: WELCOME_TEXT,
        parse_mode: "HTML",
        reply_markup: mainInlineKb(webappUrl),
      });
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Быстрое меню внизу ↓",
        reply_markup: bottomReplyKb(webappUrl),
      });
    } else if (low === "/shop" || low === "каталог") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Каталог товаров:",
        reply_markup: {
          inline_keyboard: [[{ text: "Открыть каталог", web_app: { url: webappUrl } }]],
        },
      });
    } else if (low === "/delivery" || low === "оплата и доставка" || low === "доставка") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: DELIVERY_TEXT,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "Написать @soldforsoul1", url: ORDER_CONTACT }],
            [{ text: "Открыть каталог", web_app: { url: webappUrl } }],
          ],
        },
      });
    } else if (low === "связаться" || low === "связь") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "По вопросам и оформлению заказа:",
        reply_markup: {
          inline_keyboard: [
            [{ text: "Написать @soldforsoul1", url: ORDER_CONTACT }],
            [
              { text: "soldforsoul", url: SOLDFORSOUL_CHANNEL },
              { text: "soulshell", url: SOULSHELL_CHANNEL },
            ],
          ],
        },
      });
    }

    return new Response("OK", { status: 200 });
  },
};
