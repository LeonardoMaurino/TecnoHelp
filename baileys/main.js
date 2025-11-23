import makeWASocket, {
  Browsers,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestWaWebVersion,
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import { Boom } from "@hapi/boom";

// fetch para comunicação com Flask
const fetch = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

const CONNECTION_TYPE = "QR"; // ou "NUMBER"
const PHONE_NUMBER = "5561990000000"; // formato E.164
const USE_LATEST_VERSION = true;

export const initWASocket = async () => {
  console.clear();
  console.log("🚀 Iniciando bot Baileys...");

  // Carregar estado de autenticação
  const { state, saveCreds } = await useMultiFileAuthState("./auth");

  // Pegar última versão do WA Web
  const { version, isLatest } = await fetchLatestWaWebVersion();
  console.log(
    `📦 Usando versão WA Web: ${version.join(".")}${
      isLatest ? " (mais recente)" : " (desatualizado)"
    }`
  );

  // Criar socket
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    version: USE_LATEST_VERSION ? version : undefined,
    browser:
      CONNECTION_TYPE === "NUMBER"
        ? Browsers.ubuntu("Chrome")
        : Browsers.appropriate("Desktop"),
  });

  // LOGIN VIA NÚMERO (PAIRING CODE)
  if (CONNECTION_TYPE === "NUMBER" && !sock.authState.creds.registered) {
    try {
      const code = await sock.requestPairingCode(PHONE_NUMBER);
      console.log("📲 Seu código de pareamento:");
      console.log(code);
    } catch (err) {
      console.log("❌ Erro ao gerar pairing code:", err);
    }
  }

  // CONEXÃO
  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && CONNECTION_TYPE === "QR") {
      console.clear();
      console.log("📱 Escaneie o QR abaixo:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("✅ Bot conectado com sucesso!");
    }

    if (connection === "close") {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;

      console.log("⚠️ Conexão fechada:", code);

      if (shouldReconnect) {
        console.log("🔄 Tentando reconectar...");
        setTimeout(() => initWASocket(), 3000);
      } else {
        console.log("❌ Sessão inválida. Apague a pasta auth.");
      }
    }
  });

  // Salvar credenciais sempre que mudarem
  sock.ev.on("creds.update", saveCreds);

  // RECEBIMENTO DE MENSAGENS (somente novas)
  sock.ev.on("messages.upsert", async (msg) => {
    if (msg.type !== "notify") return; // Ignora histórico

    const m = msg.messages[0];
    if (!m.message || m.key.fromMe) return; // Ignora mensagens do próprio bot

    const sender = m.key.remoteJid;

    // Ignorar mensagens antigas (antes da conexão)
    const messageTimestamp = m.messageTimestamp;
    const nowTimestamp = Math.floor(Date.now() / 1000);
    if (messageTimestamp < nowTimestamp - 10) return;

    const texto =
      m.message.conversation ||
      m.message.extendedTextMessage?.text ||
      "";

    console.log("💬 Recebido:", texto);

    // Enviar para Flask
    try {
      const resp = await fetch("http://127.0.0.1:5000/mensagem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario: sender, mensagem: texto }),
      });

      const raw = await resp.text();
      const data = JSON.parse(raw);

      if (data.resposta) {
        await sock.sendMessage(sender, { text: data.resposta });
        console.log("🤖 Resposta enviada!");
      }
    } catch (err) {
      console.log("❌ Erro enviando para Flask:", err);
      await sock.sendMessage(sender, {
        text: "⚠️ Ocorreu um erro ao processar sua mensagem.",
      });
    }
  });
};

// Inicializa o bot
initWASocket();
