import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import React, { useEffect, useRef, useState } from 'react';
import styles from './styles.module.scss';
import { adoptSyntaxTheme, createSyntaxHighlighter } from './syntaxHighlighting';

const INITIAL_MESSAGE_ID = 'knowledge-assistant-welcome';
const ANSWER_PART_ID = 'answer';
const SOURCE_SNIPPET_MAX_LENGTH = 100;
const WELCOME_TEXT =
  'Hi! I am the Charts knowledge assistant. Ask me about installation, configuration, chart types, or APIs.';
const ANSWER_ERROR_TEXT = 'Sorry, I could not retrieve an answer this time.';
const CANCELLED_HINT = '*— Search stopped —*';

let messageSequence = 0;

function createMessageId(prefix) {
  messageSequence += 1;
  return `${prefix}-${Date.now()}-${messageSequence}`;
}

function isRecord(candidate) {
  return typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate);
}

function toDocumentationUrl(documentPath, siteBaseUrl) {
  const documentationPathMatch = documentPath.match(
    /^charts\/(?:website\/docs\/|docs\/)?(api|tutorials|examples)\/(.+?)\.mdx?$/,
  );

  if (!documentationPathMatch) {
    return null;
  }

  const [, documentationSection, pagePath] = documentationPathMatch;
  const normalizedBaseUrl = siteBaseUrl.endsWith('/') ? siteBaseUrl : `${siteBaseUrl}/`;
  return `${normalizedBaseUrl}docs/${documentationSection}/${pagePath}`;
}

function toSourceSnippet(sourceText) {
  const normalizedSnippet = sourceText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`|>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalizedSnippet.length <= SOURCE_SNIPPET_MAX_LENGTH) {
    return normalizedSnippet;
  }

  return `${normalizedSnippet.slice(0, SOURCE_SNIPPET_MAX_LENGTH - 1).trimEnd()}…`;
}

function getFallbackSourceTitle(documentPath) {
  const fileName = documentPath.split('/').pop()?.replace(/\.mdx?$/, '') ?? 'Documentation';
  return fileName.replace(/[-_]+/g, ' ');
}

function createSourceParts(responseBody, messageId, siteBaseUrl) {
  if (!Array.isArray(responseBody.sources)) {
    return [];
  }

  const documentTitles = new Map();
  if (Array.isArray(responseBody.selectedDocuments)) {
    responseBody.selectedDocuments.forEach((selectedDocument) => {
      if (
        isRecord(selectedDocument) &&
        typeof selectedDocument.path === 'string' &&
        typeof selectedDocument.title === 'string'
      ) {
        documentTitles.set(selectedDocument.path, selectedDocument.title);
      }
    });
  }

  const sourceCards = new Map();
  responseBody.sources.forEach((knowledgeSource) => {
    if (!isRecord(knowledgeSource) || typeof knowledgeSource.path !== 'string') {
      return;
    }

    const sourceUrl = toDocumentationUrl(knowledgeSource.path, siteBaseUrl);
    if (!sourceUrl) {
      return;
    }

    const sourceSnippet =
      typeof knowledgeSource.text === 'string' ? toSourceSnippet(knowledgeSource.text) : '';
    const existingSourceCard = sourceCards.get(knowledgeSource.path);

    if (!existingSourceCard || sourceSnippet.length > existingSourceCard.snippet.length) {
      sourceCards.set(knowledgeSource.path, {
        url: sourceUrl,
        title: documentTitles.get(knowledgeSource.path) ?? getFallbackSourceTitle(knowledgeSource.path),
        snippet: sourceSnippet,
      });
    }
  });

  return Array.from(sourceCards.values()).map((sourceCard, sourceIndex) => ({
    id: `${messageId}-source-${sourceIndex + 1}`,
    type: 'source',
    ...sourceCard,
  }));
}

function getApiErrorMessage(responseBody, responseStatus) {
  const apiMessage = responseBody?.error?.message;

  if (typeof apiMessage === 'string' && apiMessage.trim()) {
    return apiMessage;
  }

  return `The knowledge base request failed (HTTP ${responseStatus}).`;
}

function getRequestErrorMessage(requestError) {
  if (requestError instanceof TypeError) {
    return 'Unable to reach the knowledge base. Check the network and CORS configuration, then try again.';
  }

  return requestError instanceof Error
    ? requestError.message
    : 'The knowledge base is temporarily unavailable. Please try again later.';
}

async function parseResponseBody(response) {
  try {
    return await response.json();
  } catch {
    throw new Error('The knowledge base returned an unreadable response.');
  }
}

async function queryKnowledgeBase(queryApiUrl, question, abortSignal) {
  const response = await fetch(queryApiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question }),
    signal: abortSignal,
  });
  const responseBody = await parseResponseBody(response);

  if (!response.ok) {
    throw new Error(getApiErrorMessage(responseBody, response.status));
  }

  if (typeof responseBody.answer !== 'string' || !responseBody.answer.trim()) {
    throw new Error('The knowledge base did not return a valid answer.');
  }

  return responseBody;
}

function normalizeAnswerLinks(answer, siteBaseUrl) {
  const normalizedBaseUrl = siteBaseUrl.endsWith('/') ? siteBaseUrl : `${siteBaseUrl}/`;

  return answer
    .replace(/\]\(charts\/README\.md(?:#[^)]+)?\)/g, `](${normalizedBaseUrl}docs/tutorials/getting-started)`)
    .replace(
      /\]\(charts\/(?:website\/docs\/|docs\/)?(api|tutorials|examples)\/([^)#]+?)\.mdx?(?:#[^)]+)?\)/g,
      `](${normalizedBaseUrl}docs/$1/$2)`,
    );
}

function toInternalRoute(href, siteBaseUrl) {
  let destination;

  try {
    destination = new URL(href, window.location.href);
  } catch {
    return null;
  }

  if (destination.origin !== window.location.origin || !destination.pathname.startsWith(siteBaseUrl)) {
    return null;
  }

  return `${destination.pathname}${destination.search}${destination.hash}`;
}

function isPlainLeftClick(mouseEvent) {
  return (
    mouseEvent.button === 0 &&
    !mouseEvent.metaKey &&
    !mouseEvent.ctrlKey &&
    !mouseEvent.shiftKey &&
    !mouseEvent.altKey
  );
}

function AssistantIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2a8 8 0 0 0-8 8v1.1A3 3 0 0 0 2 14v2a3 3 0 0 0 3 3h1v-7H5v-2a7 7 0 0 1 14 0v2h-1v7h1a3 3 0 0 0 3-3v-2a3 3 0 0 0-2-2.9V10a8 8 0 0 0-8-8Z" />
      <path d="M8.3 10.7a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Zm7.4 0a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM8.8 14a4.5 4.5 0 0 0 6.4 0l1.1 1.1a6 6 0 0 1-8.6 0L8.8 14Z" />
    </svg>
  );
}

export default function KnowledgeAssistant({ queryApiUrl }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const dialogRef = useRef(null);
  const chatRef = useRef(null);
  const activeRunRef = useRef(null);
  const history = useHistory();
  const siteBaseUrl = useBaseUrl('/');
  const assistantAvatarUrl = useBaseUrl('img/aCharts-none.png');

  useEffect(() => {
    let isComponentMounted = true;

    async function initializeChat() {
      const [{ textPart }, highlightJs] = await Promise.all([
        import('@bndynet/ichat'),
        createSyntaxHighlighter().catch(() => undefined),
      ]);

      const chatElement = chatRef.current;

      if (!isComponentMounted || !chatElement) {
        return undefined;
      }

      chatElement.config = {
        locale: 'en',
        selfAvatar: 'You',
        assistantAvatar: assistantAvatarUrl,
        highlightJs,
      };
      chatElement.placeholder = 'Ask a question about Charts…';
      chatElement.showVoiceInput = false;
      chatElement.messages = [
        {
          id: INITIAL_MESSAGE_ID,
          role: 'assistant',
          parts: [textPart(WELCOME_TEXT)],
          timestamp: Date.now(),
        },
      ];

      const onSend = async (sendEvent) => {
        const question = sendEvent.detail?.content?.trim();

        if (!question) {
          return;
        }

        const userMessageId = createMessageId('knowledge-user');
        chatElement.addMessage({
          id: userMessageId,
          role: 'self',
          parts: [textPart(question)],
          timestamp: Date.now(),
        });

        // The run controller owns the assistant placeholder, the abort signal, and the
        // terminal transition, so the composer is always released back to the user.
        const run = chatElement.createRunController();
        activeRunRef.current = run;
        run.start([textPart('', { id: ANSWER_PART_ID, status: 'streaming' })]);

        const requestStartedAt = performance.now();

        try {
          const responseBody = await queryKnowledgeBase(queryApiUrl, question, run.signal);

          run.updatePart(ANSWER_PART_ID, {
            text: normalizeAnswerLinks(responseBody.answer.trim(), siteBaseUrl),
            status: 'complete',
          });
          createSourceParts(responseBody, run.messageId, siteBaseUrl).forEach((sourcePart) => {
            run.appendPart(sourcePart);
          });
          run.complete({ duration: Math.round(performance.now() - requestStartedAt) });
        } catch (requestError) {
          if (run.status !== 'streaming') {
            return;
          }

          run.updatePart(ANSWER_PART_ID, { text: ANSWER_ERROR_TEXT, status: 'error' });
          run.fail(getRequestErrorMessage(requestError));
        } finally {
          if (activeRunRef.current === run) {
            activeRunRef.current = null;
          }
        }
      };

      const onCancel = () => {
        activeRunRef.current?.cancel(CANCELLED_HINT);
      };

      const onLinkClick = (linkClickEvent) => {
        const { href, originalEvent } = linkClickEvent.detail;

        if (!isPlainLeftClick(originalEvent)) {
          return;
        }

        const route = toInternalRoute(href, siteBaseUrl);

        if (!route) {
          return;
        }

        linkClickEvent.preventDefault();
        dialogRef.current?.close();
        history.push(route);
      };

      const onMessagesChange = () => {
        if (highlightJs) {
          adoptSyntaxTheme(chatElement);
        }
      };

      chatElement.addEventListener('send', onSend);
      chatElement.addEventListener('cancel', onCancel);
      chatElement.addEventListener('link-click', onLinkClick);
      chatElement.addEventListener('messages-change', onMessagesChange);

      return () => {
        chatElement.removeEventListener('send', onSend);
        chatElement.removeEventListener('cancel', onCancel);
        chatElement.removeEventListener('link-click', onLinkClick);
        chatElement.removeEventListener('messages-change', onMessagesChange);
      };
    }

    let removeChatListeners;
    initializeChat().then((cleanup) => {
      if (!isComponentMounted) {
        cleanup?.();
        return;
      }

      removeChatListeners = cleanup;
    });

    return () => {
      isComponentMounted = false;
      activeRunRef.current?.cancel();
      removeChatListeners?.();
    };
  }, [assistantAvatarUrl, history, siteBaseUrl]);

  const openDialog = () => {
    if (!dialogRef.current) {
      return;
    }

    dialogRef.current.showModal();
    setIsDialogOpen(true);

    const chatElement = chatRef.current;
    chatElement?.ready?.then(() => chatElement.focusInput());
  };

  const closeDialog = () => {
    dialogRef.current?.close();
  };

  const onDialogClick = (clickEvent) => {
    if (clickEvent.target === clickEvent.currentTarget) {
      closeDialog();
    }
  };

  return (
    <div className={styles.knowledgeAssistant}>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="knowledge-assistant-title"
        onClick={onDialogClick}
        onClose={() => setIsDialogOpen(false)}
      >
        <section className={styles.panel}>
          <header className={styles.header}>
            <div className={styles.identity}>
              <span className={styles.headerIcon}>
                <AssistantIcon />
              </span>
              <div>
                <h2 id="knowledge-assistant-title">Charts Assistant</h2>
                <p>Answers grounded in the project documentation</p>
              </div>
            </div>
            <button
              className={styles.closeButton}
              type="button"
              aria-label="Close Charts Assistant"
              onClick={closeDialog}
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>
          <div className={styles.chatContainer}>
            <i-chat ref={chatRef} aria-label="Charts knowledge assistant conversation" />
          </div>
        </section>
      </dialog>

      <button
        className={styles.launchButton}
        type="button"
        aria-label="Open Charts Assistant"
        aria-haspopup="dialog"
        aria-expanded={isDialogOpen}
        onClick={openDialog}
      >
        <AssistantIcon />
        <span className={styles.launchLabel}>Ask AI</span>
      </button>
    </div>
  );
}
