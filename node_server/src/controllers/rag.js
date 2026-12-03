const {
  MAX_CONTENT_LENGTH,
  generateId,
  ingestPdfToVectorStore,
  resolveVectorStore,
  getSessionMessages,
  appendSessionTurn,
  buildRetrievalChain,
  formatRagError,
} = require("../services/ragPdf.service");

/**
 * @desc Process uploaded PDF, clean text, generate high-quality chunks, and store in ChromaDB
 * @route POST /api/v1/rag/upload
 */
async function ragUploadPDF(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file uploaded" });
    }

    const result = await ingestPdfToVectorStore({
      filePath: req.file.path,
      originalFileName: req.file.originalname,
      sessionId: req.body?.sessionId,
    });

    return res.json({
      message: "PDF processed and indexed in ChromaDB successfully!",
      ...result,
    });
  } catch (error) {
    console.error("RAG upload error:", error);
    const { status, message } = formatRagError(
      error,
      "Something went wrong during PDF processing. Please try again."
    );
    return res.status(status).json({ error: message });
  }
}

/**
 * @desc High-accuracy multi-turn RAG retrieval and streaming answer generation
 * @route POST /api/v1/rag/ask
 */
async function ragAsk(req, res) {
  let headersSent = false;
  const abortController = new AbortController();

  res.on("close", () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const { question, content, sessionId: customSessionId } = req.body;
    const query = content || question;
    const sessionId = customSessionId || generateId();

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({ error: "Question is required." });
    }

    if (query.length > MAX_CONTENT_LENGTH) {
      return res.status(400).json({
        error: `Message too long. Max ${MAX_CONTENT_LENGTH} characters allowed.`,
      });
    }

    const vectorStore = await resolveVectorStore(sessionId, Boolean(customSessionId));
    if (!vectorStore) {
      return res.status(400).json({
        error: "Please upload a PDF document first before asking questions.",
      });
    }

    const [chatHistoryMessages, retrievalChain] = await Promise.all([
      getSessionMessages(sessionId),
      buildRetrievalChain(vectorStore),
    ]);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    headersSent = true;

    const stream = await retrievalChain.stream(
      {
        input: query,
        chat_history: chatHistoryMessages,
      },
      { signal: abortController.signal }
    );

    let fullAssistantResponse = "";

    for await (const chunk of stream) {
      if (abortController.signal.aborted) break;

      if (chunk && chunk.answer !== undefined) {
        fullAssistantResponse += chunk.answer;
        res.write(
          `data: ${JSON.stringify({
            type: "chunk",
            content: chunk.answer,
          })}\n\n`
        );
      }
    }

    if (abortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }

    if (fullAssistantResponse) {
      await appendSessionTurn(sessionId, query, fullAssistantResponse);
    }

    res.write(
      `data: ${JSON.stringify({
        type: "done",
        sessionId,
      })}\n\n`
    );
    res.end();
  } catch (error) {
    if (abortController.signal.aborted || error?.name === "AbortError") {
      if (!res.writableEnded) res.end();
      return;
    }

    console.error("RAG ask error:", error);
    const { status, message } = formatRagError(
      error,
      "Something went wrong. Please try again."
    );

    if (headersSent) {
      try {
        res.write(
          `data: ${JSON.stringify({
            type: "chunk",
            content: `\n\nError: ${message}`,
          })}\n\n`
        );
        res.write(
          `data: ${JSON.stringify({
            type: "done",
          })}\n\n`
        );
      } catch (writeErr) {
        console.error("Failed to write error chunk:", writeErr);
      }
      res.end();
    } else {
      res.status(status).json({ error: message });
    }
  }
}

module.exports = { ragUploadPDF, ragAsk };
