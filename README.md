# TecnoHelp

Assistente técnico no WhatsApp. A pessoa manda a dúvida e o bot responde com base nos manuais em PDF, citando de qual documento tirou a resposta.

A documentação da pasta `pdfs/` é usada com autorização da empresa.

## Como funciona

1. Os PDFs da pasta `pdfs/` são lidos, divididos em trechos e guardados num banco vetorial (ChromaDB).
2. A mensagem chega pelo WhatsApp (Baileys) e vai para um servidor Flask.
3. O servidor busca os 3 trechos mais parecidos com a pergunta.
4. O Llama 3.3 70B, pela Groq, escreve a resposta usando esses trechos.
5. A conversa fica salva no PostgreSQL.

## Como rodar

Precisa de Python 3, Node.js, PostgreSQL e uma chave da [Groq](https://console.groq.com/keys).

```bash
pip install -r requirements.txt
cd baileys
npm install
cd ..
```

Copie o `.env.example` para `.env` e preencha a chave da Groq e a senha do banco. Depois:

```bash
python interface_init.py
```

A janela inicia o servidor e abre o bot em outro terminal (Windows). Escaneie o QR code com o WhatsApp. Pela mesma janela dá para adicionar PDFs novos.

O arquivo `.env` e a pasta `auth/` (sessão do WhatsApp) não devem ir para o repositório.

## Feito com

Python, Flask, ChromaDB, Sentence Transformers, Groq, PostgreSQL, Node.js e Baileys.
