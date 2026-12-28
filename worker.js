// Cloudflare Worker для @soldforsoul_bot
// Переменные окружения (Settings -> Variables and Secrets):
//   BOT_TOKEN   = 9215549082:AAG1eZ5MkC-FwiJRDcSEZaYxcyhhe0GJd5s (тип Secret)
//   WEBAPP_URL  = https://soldforsoul.netlify.app
//   ADMIN_ID    = 1280044235 (для получения заявок на кастом; узнать командой /id)

const SOLDFORSOUL_CHANNEL = "https://t.me/soldforsoul";
const SOULSHELL_CHANNEL = "https://t.me/soulshell1";
const ORDER_CONTACT = "https://t.me/soldforsoul1";

const CUSTOM_PROMPT_MARKER = "Заявка на кастом";

const WELCOME_TEXT =
  "<b>soldforsoul / soulshell</b>\n\n" +
  "Добро пожаловать. Откройте каталог прямо в Telegram, " +
  "оставьте заявку на кастом или свяжитесь с нами для оформления заказа.";

const DELIVERY_TEXT =
  "<b>Оплата и доставка</b>\n\n" +
  "• <b>По вопросам и заказу:</b> @soldforsoul1\n" +
  "• <b>Доставка:</b> любая удобная (Ozon, СДЭК и др.)\n" +
  "• <b>Оплата:</b> СБП";

const CUSTOM_PROMPT_TEXT =
  "<b>" + CUSTOM_PROMPT_MARKER + "</b>\n\n" +
  "Напишите одним сообщением в ответ на это:\n" +// Cloudflare Worker для @soldforsoul_bot
// Переменные в wrangler.toml ([vars]):
//   ADMIN_ID     = 1280044235 (узнать командой /id)
//   WEBAPP_URL   = https://soldforsoul.netlify.app
// Секреты (Cloudflare -> Настройки -> Переменные и секреты -> Секрет):
//   BOT_TOKEN    = 9215549082:AAG1eZ5MkC-FwiJRDcSEZaYxcyhhe0GJd5s
//   GITHUB_TOKEN = Fine-grained token GitHub с правом Contents: Read & write на soldforsoul/soldforsoul-bot

const SOLDFORSOUL_CHANNEL = "https://t.me/soldforsoul";
const SOULSHELL_CHANNEL = "https://t.me/soulshell1";
const ORDER_CONTACT = "https://t.me/soldforsoul1";
const BOT_MINIAPP_URL = "https://t.me/soldforsoul_bot/shop";

const GH_OWNER = "soldforsoul";
const GH_REPO = "soldforsoul-bot";
const GH_PATH = "products.json";

const CUSTOM_PROMPT_MARKER = "Заявка на кастом";

const WELCOME_TEXT =
  "<b>soldforsoul / soulshell</b>\n\n" +
  "Добро пожаловать. Откройте каталог прямо в Telegram, " +
  "оставьте заявку на кастом или свяжитесь с нами для оформления заказа.";

const DELIVERY_TEXT =
  "<b>Оплата и доставка</b>\n\n" +
  "• <b>По вопросам и заказу:</b> @soldforsoul1\n" +
  "• <b>Доставка:</b> любая удобная (Ozon, СДЭК и др.)\n" +
  "• <b>Оплата:</b> СБП";

const CUSTOM_PROMPT_TEXT =
  "<b>" + CUSTOM_PROMPT_MARKER + "</b>\n\n" +
  "Напишите одним сообщением в ответ на это:\n" +
  "— замеры\n" +
  "— пожелания по цвету или деталям";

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
      [{ text: "Заявка на кастом", callback_data: "custom_request" }],
      [
        { text: "Оплата и доставка", callback_data: "info_delivery" },
        { text: "Написать", url: ORDER_CONTACT },
      ],
    ],
  };
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function base64ToUtf8(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function ghGetProducts(ghToken) {
  const url = `https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/contents/${GH_PATH}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${ghToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "soldforsoul-bot-worker",
    },
  });
  if (!res.ok) throw new Error(`GitHub GET ${res.status}`);
  const data = await res.json();
  const products = JSON.parse(base64ToUtf8(data.content));
  return { sha: data.sha, products };
}

async function ghSaveProducts(ghToken, sha, products, commitMsg) {
  const url = `https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/contents/${GH_PATH}`;
  const content = utf8ToBase64(JSON.stringify(products, null, 2));
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${ghToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "soldforsoul-bot-worker",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: commitMsg,
      content,
      sha,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub PUT ${res.status}: ${errText.slice(0, 120)}`);
  }
}

function buildProductPost(item, webappUrl) {
  const brandLabel = item.brand === "soulshell" ? "soulshell" : "soldforsoul";
  const lines = [
    `<b>${escapeHtml(brandLabel)}</b>`,
    ``,
    `<b>${escapeHtml(item.name)}</b>`,
  ];

  if (item.sold) {
    lines.push(`Статус: sold`);
  } else if (item.price) {
    const priceFmt = Number(item.price).toLocaleString("ru-RU");
    lines.push(`Цена: <b>${escapeHtml(priceFmt)} ₽</b>`);
  }

  if (item.measurements && typeof item.measurements === "object") {
    const m = item.measurements;
    const mParts = [];
    if (m.waist) mParts.push(`Пояс: ${escapeHtml(m.waist)}`);
    if (m.thigh) mParts.push(`Бедро: ${escapeHtml(m.thigh)}`);
    if (m.length) mParts.push(`Длина: ${escapeHtml(m.length)}`);
    if (m.hem) mParts.push(`Выход: ${escapeHtml(m.hem)}`);
    if (mParts.length) {
      lines.push(``);
      lines.push(mParts.join("\n"));
    }
  }

  const deepLink = `${BOT_MINIAPP_URL}?startapp=${encodeURIComponent(item.id)}`;
  const keyboard = [
    [{ text: "Открыть вещь", url: deepLink }],
  ];
  if (!item.sold) {
    keyboard.push([{ text: "Написать для заказа", url: ORDER_CONTACT }]);
  }

  const firstImg = Array.isArray(item.images) && item.images.length ? item.images[0] : "";
  let photoUrl = "";
  if (firstImg) {
    if (/^https?:\/\//i.test(firstImg)) {
      photoUrl = firstImg;
    } else {
      const cleanBase = webappUrl.replace(/\/+$/, "");
      const cleanPath = firstImg.replace(/^\.?\//, "");
      photoUrl = `${cleanBase}/${cleanPath}`;
    }
  }

  return {
    caption: lines.join("\n"),
    photoUrl,
    reply_markup: { inline_keyboard: keyboard },
  };
}

async function sendProductPost(token, targetChatId, post) {
  if (post.photoUrl) {
    const photoRes = await tgCall(token, "sendPhoto", {
      chat_id: targetChatId,
      photo: post.photoUrl,
      caption: post.caption,
      parse_mode: "HTML",
      reply_markup: post.reply_markup,
    });
    if (photoRes && photoRes.ok) return photoRes;
  }
  return tgCall(token, "sendMessage", {
    chat_id: targetChatId,
    text: post.caption,
    parse_mode: "HTML",
    reply_markup: post.reply_markup,
  });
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
    const ghToken = (env.GITHUB_TOKEN || "").trim();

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
      const fromId = Number(cq.from?.id || 0);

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
      } else if (cq.data === "custom_request" && chatId) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: CUSTOM_PROMPT_TEXT,
          parse_mode: "HTML",
          reply_markup: {
            force_reply: true,
            input_field_placeholder: "Замеры, пожелания по цвету или деталям...",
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
      } else if (cq.data === "pub_cancel" && adminId && fromId === adminId) {
        await tgCall(token, "editMessageReplyMarkup", {
          chat_id: chatId,
          message_id: messageId,
          reply_markup: { inline_keyboard: [] },
        });
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id, text: "Публикация отменена" });
      } else if ((cq.data?.startsWith("pub:sfs:") || cq.data?.startsWith("pub:sh:")) && adminId && fromId === adminId) {
        const parts = cq.data.split(":");
        const channelHandle = parts[1] === "sh" ? "@soulshell1" : "@soldforsoul";
        const targetId = parts.slice(2).join(":");
        try {
          const { products } = await ghGetProducts(ghToken);
          const item = products.find((p) => p.id === targetId);
          if (!item) {
            await tgCall(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: "Товар не найден",
              show_alert: true,
            });
          } else {
            const post = buildProductPost(item, webappUrl);
            const pubRes = await sendProductPost(token, channelHandle, post);
            if (pubRes && pubRes.ok) {
              await tgCall(token, "sendMessage", {
                chat_id: chatId,
                text: `Опубликовано в <b>${escapeHtml(channelHandle)}</b>: ${escapeHtml(item.name)} (<code>${escapeHtml(item.id)}</code>)`,
                parse_mode: "HTML",
              });
              await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id, text: "Опубликовано" });
            } else {
              const desc = pubRes?.description || "проверьте, что бот добавлен админом в канал";
              await tgCall(token, "sendMessage", {
                chat_id: chatId,
                text: `Не удалось опубликовать в ${escapeHtml(channelHandle)}: ${escapeHtml(desc)}`,
              });
              await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id, text: "Ошибка публикации" });
            }
          }
        } catch (err) {
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: `Ошибка публикации: ${escapeHtml(err.message)}`,
          });
          await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id, text: "Ошибка" });
        }
      }
      return new Response("OK", { status: 200 });
    }

    // Сообщения и команды
    const msg = update.message;
    if (!msg || !msg.chat) return new Response("OK", { status: 200 });

    const chatId = msg.chat.id;
    const fromId = Number(msg.from?.id || 0);
    const text = (msg.text || "").trim();
    const low = text.toLowerCase();

    // Обработка ответа на "Заявка на кастом"
    const repliedText = msg.reply_to_message?.text || "";
    if (repliedText.includes(CUSTOM_PROMPT_MARKER) && text) {
      const from = msg.from || {};
      const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Без имени";
      const username = from.username ? `@${from.username}` : "без @username";

      if (adminId) {
        const adminMsg =
          "<b>Новая заявка на кастом</b>\n\n" +
          `<b>От:</b> ${escapeHtml(fullName)} (${escapeHtml(username)})\n` +
          `<b>ID:</b> <code>${from.id}</code>\n\n` +
          `<b>Описание:</b>\n${escapeHtml(text)}`;

        const kbRows = [];
        if (from.username) {
          kbRows.push([{ text: `Написать ${username}`, url: `https://t.me/${from.username}` }]);
        }

        await tgCall(token, "sendMessage", {
          chat_id: adminId,
          text: adminMsg,
          parse_mode: "HTML",
          reply_markup: kbRows.length ? { inline_keyboard: kbRows } : undefined,
        });
      }

      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Заявка принята. Скоро свяжемся с вами в личных сообщениях.",
        reply_markup: mainInlineKb(webappUrl),
      });
      return new Response("OK", { status: 200 });
    }

    // Админ-команды управления (/items, /sold <id>, /avail <id> [price], /post <id>)
    if (
      adminId &&
      fromId === adminId &&
      (low === "/items" || low.startsWith("/sold ") || low.startsWith("/avail ") || low.startsWith("/post "))
    ) {
      if (!ghToken) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: "Добавьте секрет <code>GITHUB_TOKEN</code> в настройках Cloudflare Worker (с правом Contents: Read & write на soldforsoul-bot).",
          parse_mode: "HTML",
        });
        return new Response("OK", { status: 200 });
      }
      try {
        const { sha, products } = await ghGetProducts(ghToken);

        if (low === "/items") {
          const lines = products.map((p) => {
            const status = p.sold ? "sold" : (p.price ? `${p.price} ₽` : "в наличии");
            return `<code>${escapeHtml(p.id)}</code> — ${escapeHtml(p.name)} (${status})`;
          });
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: "<b>Товары в products.json:</b>\n\n" + lines.join("\n") +
              "\n\nКоманды:\n" +
              "<code>/sold id</code> — отметить sold\n" +
              "<code>/avail id цена</code> — вернуть в наличие\n" +
              "<code>/post id</code> — предпросмотр и автопост в канал",
            parse_mode: "HTML",
          });
        } else if (low.startsWith("/sold ")) {
          const targetId = text.split(/\s+/)[1]?.trim();
          const item = products.find((p) => p.id === targetId);
          if (!item) {
            await tgCall(token, "sendMessage", { chat_id: chatId, text: `Товар ${targetId} не найден.` });
          } else {
            item.sold = true;
            await ghSaveProducts(ghToken, sha, products, `mark ${targetId} sold`);
            await tgCall(token, "sendMessage", {
              chat_id: chatId,
              text: `Готово: <b>${escapeHtml(item.name)}</b> (<code>${escapeHtml(targetId)}</code>) → <b>sold</b>`,
              parse_mode: "HTML",
            });
          }
        } else if (low.startsWith("/avail ")) {
          const parts = text.split(/\s+/);
          const targetId = parts[1]?.trim();
          const newPrice = parts[2] ? Number(parts[2]) : null;
          const item = products.find((p) => p.id === targetId);
          if (!item) {
            await tgCall(token, "sendMessage", { chat_id: chatId, text: `Товар ${targetId} не найден.` });
          } else {
            item.sold = false;
            if (newPrice && !Number.isNaN(newPrice)) item.price = newPrice;
            await ghSaveProducts(ghToken, sha, products, `mark ${targetId} available`);
            await tgCall(token, "sendMessage", {
              chat_id: chatId,
              text: `Готово: <b>${escapeHtml(item.name)}</b> (<code>${escapeHtml(targetId)}</code>) → <b>в наличии</b>` +
                (item.price ? ` (${item.price} ₽)` : ""),
              parse_mode: "HTML",
            });
          }
        } else if (low.startsWith("/post ")) {
          const targetId = text.split(/\s+/)[1]?.trim();
          const item = products.find((p) => p.id === targetId);
          if (!item) {
            await tgCall(token, "sendMessage", { chat_id: chatId, text: `Товар ${targetId} не найден.` });
          } else {
            const post = buildProductPost(item, webappUrl);
            const previewKb = {
              inline_keyboard: [
                ...post.reply_markup.inline_keyboard,
                [
                  { text: "В @soldforsoul", callback_data: `pub:sfs:${item.id}` },
                  { text: "В @soulshell1", callback_data: `pub:sh:${item.id}` },
                ],
                [{ text: "Отмена", callback_data: "pub_cancel" }],
              ],
            };
            await sendProductPost(token, chatId, {
              ...post,
              caption: "<i>Предпросмотр поста:</i>\n\n" + post.caption,
              reply_markup: previewKb,
            });
          }
        }
      } catch (err) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: `Ошибка GitHub: ${escapeHtml(err.message)}`,
        });
      }
      return new Response("OK", { status: 200 });
    }

    if (low === "/start") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: WELCOME_TEXT,
        parse_mode: "HTML",
        reply_markup: mainInlineKb(webappUrl),
      });
    } else if (low === "/shop" || low === "каталог") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Каталог товаров:",
        reply_markup: {
          inline_keyboard: [[{ text: "Открыть каталог", web_app: { url: webappUrl } }]],
        },
      });
    } else if (low === "/custom" || low === "кастом") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: CUSTOM_PROMPT_TEXT,
        parse_mode: "HTML",
        reply_markup: {
          force_reply: true,
          input_field_placeholder: "Замеры, пожелания по цвету или деталям...",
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
    } else if (low === "/id") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `Ваш Telegram ID: <code>${msg.from?.id}</code>`,
        parse_mode: "HTML",
      });
    }

    return new Response("OK", { status: 200 });
  },
};
  "— замеры\n" +
  "— пожелания по цвету или деталям";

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
        { text: "Заявка на кастом", callback_data: "custom_request" },
      ],
      [
        { text: "Оплата и доставка", callback_data: "info_delivery" },
        { text: "Написать", url: ORDER_CONTACT },
      ],
    ],
  };
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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
      } else if (cq.data === "custom_request" && chatId) {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: CUSTOM_PROMPT_TEXT,
          parse_mode: "HTML",
          reply_markup: {
            force_reply: true,
            input_field_placeholder: "Замеры, пожелания по цвету или деталям...",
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

    // Обработка ответа на "Заявка на кастом"
    const repliedText = msg.reply_to_message?.text || "";
    if (repliedText.includes(CUSTOM_PROMPT_MARKER) && text) {
      const from = msg.from || {};
      const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Без имени";
      const username = from.username ? `@${from.username}` : "без @username";

      if (adminId) {
        const adminMsg =
          "<b>Новая заявка на кастом</b>\n\n" +
          `<b>От:</b> ${escapeHtml(fullName)} (${escapeHtml(username)})\n` +
          `<b>ID:</b> <code>${from.id}</code>\n\n` +
          `<b>Описание:</b>\n${escapeHtml(text)}`;

        const kbRows = [];
        if (from.username) {
          kbRows.push([{ text: `Написать ${username}`, url: `https://t.me/${from.username}` }]);
        }

        await tgCall(token, "sendMessage", {
          chat_id: adminId,
          text: adminMsg,
          parse_mode: "HTML",
          reply_markup: kbRows.length ? { inline_keyboard: kbRows } : undefined,
        });
      }

      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Заявка принята. Скоро свяжемся с вами в личных сообщениях.",
        reply_markup: mainInlineKb(webappUrl),
      });
      return new Response("OK", { status: 200 });
    }

    if (low === "/start") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: WELCOME_TEXT,
        parse_mode: "HTML",
        reply_markup: mainInlineKb(webappUrl),
      });
    } else if (low === "/shop" || low === "каталог") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: "Каталог товаров:",
        reply_markup: {
          inline_keyboard: [[{ text: "Открыть каталог", web_app: { url: webappUrl } }]],
        },
      });
    } else if (low === "/custom" || low === "кастом") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: CUSTOM_PROMPT_TEXT,
        parse_mode: "HTML",
        reply_markup: {
          force_reply: true,
          input_field_placeholder: "Замеры, пожелания по цвету или деталям...",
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
    } else if (low === "/id") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `Ваш Telegram ID: <code>${msg.from?.id}</code>`,
        parse_mode: "HTML",
      });
    }

    return new Response("OK", { status: 200 });
  },
};
