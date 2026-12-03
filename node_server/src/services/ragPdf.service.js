const fs = require("fs");
const crypto = require("crypto");
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const { createStuffDocumentsChain } = require("@langchain/classic/chains/combine_documents");
const { RunnableBranch, RunnablePassthrough, RunnableSequence } = require("@langchain/core/runnables");
const { StringOutputParser } = require("@langchain/core/output_parsers");
const { ChatPromptTemplate, MessagesPlaceholder, PromptTemplate } = require("@langchain/core/prompts");
const { AIMessage, HumanMessage } = require("@langchain/core/messages");
const { PDFLoader } = require("@langchain/community/document_loaders/fs/pdf");
const { Document } = require("@langchain/core/documents");

const { model } = require("../utils/llm");
const { getRedis, setRedis, deleteRedis } = require("../utils/redis");
const {
  createVectorStoreFromDocs,
  getVectorStore,
  sanitizeCollectionName,
} = require("../utils/vectorstore/chroma");

const MAX_CONTENT_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 20;
const HISTORY_TTL_SECONDS = 6 * 60 * 60; // 6 hours
const DEFAULT_COLLECTION = "rag_default_docs";

const generateId = () => crypto.randomUUID();
const historyRedisKey = (sessionId) => `rag:history:${sessionId}`;

const textSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 800,
  chunkOverlap: 150,
  separators: ["\n\n", "\n", ". ", "; ", ", ", " ", ""],
});

const contextualizeQPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "Given the chat history and the latest user question, rephrase the question into a standalone query that includes all relevant context, entities, numbers, and references from the conversation.\n" +
      "- Maintain the user's original terminology, technical terms, and intent precisely.\n" +
      "- Do NOT answer the question, only reformulate it.\n" +
      "- If the question is already complete and standalone, return it exactly as is.",
  ],
  new MessagesPlaceholder("chat_history"),
  ["human", "{input}"],
]);

const qaPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are a knowledgeable and precise document assistant. Your job is to answer the user's questions with high accuracy and depth based on the provided PDF context passages.

CRITICAL GUIDELINES FOR ACCURACY:
1. **Factuality & Groundedness**: Base your entire response on the provided Context below. Extract all relevant details, facts, numbers, dates, names, metrics, formulas, and explanations.
2. **Synthesize Thoroughly**: Look across all context passages (and different pages) to formulate a complete, cohesive answer.
3. **Structured & Clear**: Use markdown formatting (bullet points, bold text, numbered lists, code blocks, or tables) to make your explanation clear and readable.
4. **Page References**: When referencing specific facts from a page, cite the page number (e.g., "[Page 2]").
5. **Honesty on Missing Info**: If the context does not contain the answer or only contains partial information, answer the parts you can find and explicitly state what is missing. Never hallucinate facts outside the provided document.

Context:
{context}`,
  ],
  new MessagesPlaceholder("chat_history"),
  ["human", "{input}"],
]);

const documentPrompt = PromptTemplate.fromTemplate(
  "--- Document Excerpt ({source}, Page {page}) ---\n{page_content}\n"
);

// Initialize stateless combine-documents chain once at module load
let combineDocsChainPromise = null;
function getCombineDocsChain() {
  if (!combineDocsChainPromise) {
    combineDocsChainPromise = createStuffDocumentsChain({
      llm: model,
      prompt: qaPrompt,
      documentPrompt,
    }).catch((err) => {
      combineDocsChainPromise = null;
      throw err;
    });
  }
  return combineDocsChainPromise;
}

/**
 * Clean and normalize raw text extracted from PDF pages.
 */
function cleanExtractedText(text) {
  if (!text) return "";
  return text
    .replace(/(\w+)-\n(\w+)/g, "$1$2")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Retrieve persisted conversation history as LangChain BaseMessage objects.
 */
async function getSessionMessages(sessionId) {
  const stored = await getRedis(historyRedisKey(sessionId));
  if (!Array.isArray(stored)) return [];

  return stored
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) =>
      item?.role === "human"
        ? new HumanMessage(item.content || "")
        : new AIMessage(item.content || "")
    );
}

/**
 * Persist a completed Q&A turn to Redis (with in-memory TTL fallback) and trim history.
 */
async function appendSessionTurn(sessionId, question, answer) {
  const stored = await getRedis(historyRedisKey(sessionId));
  const history = Array.isArray(stored) ? stored : [];

  history.push(
    { role: "human", content: question },
    { role: "ai", content: answer }
  );

  const trimmed = history.slice(-MAX_HISTORY_MESSAGES);
  await setRedis(historyRedisKey(sessionId), trimmed, HISTORY_TTL_SECONDS);
}

/**
 * Clear conversation history for a session (e.g., when a new PDF replaces it).
 */
async function clearSessionHistory(sessionId) {
  await deleteRedis(historyRedisKey(sessionId));
}

/**
 * Load, clean, split, and index an uploaded PDF into ChromaDB, always cleaning up temp file.
 */
async function ingestPdfToVectorStore({ filePath, originalFileName, sessionId }) {
  const effectiveSessionId = sessionId || generateId();
  const collectionName = sanitizeCollectionName(effectiveSessionId);
  const sourceName = String(originalFileName || "document.pdf");
  const uploadedAt = new Date().toISOString();

  try {
    const loader = new PDFLoader(filePath, { splitPages: true });
    const rawDocs = await loader.load();

    if (!rawDocs || rawDocs.length === 0) {
      throw Object.assign(
        new Error("Uploaded PDF appears to be empty or unreadable."),
        { status: 400 }
      );
    }

    const cleanedDocs = rawDocs
      .map((doc, idx) => {
        const cleanedText = cleanExtractedText(doc.pageContent);
        if (!cleanedText) return null;
        const pageNum = doc.metadata?.loc?.pageNumber || doc.metadata?.page || idx + 1;

        return new Document({
          pageContent: cleanedText,
          metadata: {
            source: sourceName,
            page: Number(pageNum),
          },
        });
      })
      .filter(Boolean);

    if (cleanedDocs.length === 0) {
      throw Object.assign(
        new Error("Uploaded PDF contains no extractable text."),
        { status: 400 }
      );
    }

    const splitDocs = await textSplitter.splitDocuments(cleanedDocs);

    // Keep clean text for semantic embeddings; page citations come from metadata via documentPrompt
    const enrichedChunks = splitDocs.map((doc, idx) => {
      const pageNum = Number(doc.metadata?.page || 1);
      return new Document({
        pageContent: doc.pageContent,
        metadata: {
          source: sourceName,
          page: pageNum,
          chunkIndex: idx,
          sessionId: String(effectiveSessionId),
          uploadedAt,
        },
      });
    });

    await createVectorStoreFromDocs(enrichedChunks, collectionName);
    await clearSessionHistory(effectiveSessionId);

    return {
      chunks: enrichedChunks.length,
      sessionId: effectiveSessionId,
      collectionName,
    };
  } finally {
    if (filePath) {
      await fs.promises.unlink(filePath).catch(() => {});
    }
  }
}

/**
 * Resolve the Chroma vector store for a session, falling back to default docs if applicable.
 */
async function resolveVectorStore(sessionId, hasCustomSessionId) {
  const collectionName = sanitizeCollectionName(sessionId);
  let vectorStore = await getVectorStore(collectionName);

  if (!vectorStore && hasCustomSessionId) {
    vectorStore = await getVectorStore(DEFAULT_COLLECTION);
  }

  return vectorStore;
}

/**
 * Build a history-aware retrieval + grounded QA runnable chain for a vector store.
 */
async function buildRetrievalChain(vectorStore) {
  const retriever = vectorStore.asRetriever({ k: 8 });
  const combineDocsChain = await getCombineDocsChain();

  const historyAwareRetriever = RunnableBranch.from([
    [
      (input) => !input.chat_history || input.chat_history.length === 0,
      RunnableSequence.from([(input) => input.input, retriever]),
    ],
    RunnableSequence.from([
      contextualizeQPrompt,
      model,
      new StringOutputParser(),
      retriever,
    ]),
  ]);

  return RunnableSequence.from([
    RunnablePassthrough.assign({
      context: historyAwareRetriever.withConfig({ runName: "retrieve_documents" }),
      chat_history: (input) => input.chat_history ?? [],
    }),
    RunnablePassthrough.assign({
      answer: combineDocsChain,
    }),
  ]).withConfig({ runName: "retrieval_chain" });
}

/**
 * Normalize errors (including LLM quota/rate-limit errors) into HTTP status + message.
 */
function formatRagError(error, fallbackMessage) {
  if (
    error?.status === 429 ||
    error?.message?.includes("quota") ||
    error?.message?.includes("RESOURCE_EXHAUSTED")
  ) {
    return {
      status: 429,
      message: "Quota exceeded for the free tier. Please try again in a few seconds.",
    };
  }

  return {
    status: error?.status || 500,
    message: error?.message || fallbackMessage,
  };
}

module.exports = {
  MAX_CONTENT_LENGTH,
  generateId,
  cleanExtractedText,
  ingestPdfToVectorStore,
  resolveVectorStore,
  getSessionMessages,
  appendSessionTurn,
  clearSessionHistory,
  buildRetrievalChain,
  formatRagError,
};
