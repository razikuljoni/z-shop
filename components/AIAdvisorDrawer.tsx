'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, ShoppingBag, Sparkles, User as UserIcon, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { formatBdt } from '@/lib/money';
import type { AdvisorRecommendation } from '@/lib/advisor';
import { AdvisorMarkdown } from '@/components/store/AdvisorMarkdown';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  fallback?: boolean;
  recommendedProducts?: AdvisorRecommendation[];
  timestamp: string;
}

const INITIAL_PROMPTS = [
  'Compare noise cancelling headphones',
  'Best monitor for coding and gaming?',
  'Find gifts under ৳5,000',
  'Suggest a keyboard for office work',
];

let msgCounter = 0;
const getNextMsgId = (prefix: string) => {
  msgCounter += 1;
  return `${prefix}-${msgCounter}`;
};

const timeLabel = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function AIAdvisorDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-initial',
      sender: 'ai',
      text: 'Hello! I am **Z-Genie**, the AI shopping assistant for Z Shop. I search the live catalog — ask me to compare products, find deals in BDT, or suggest gear for a budget.',
      timestamp: 'Just now',
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener('zshop:open-advisor', open);
    return () => window.removeEventListener('zshop:open-advisor', open);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  if (!isOpen) return null;

  const appendAi = (msg: Omit<ChatMessage, 'id' | 'sender' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev,
      { ...msg, id: getNextMsgId('ai'), sender: 'ai', timestamp: timeLabel() },
    ]);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? inputPrompt).trim();
    if (!query || isLoading) return;

    setMessages((prev) => [
      ...prev,
      { id: getNextMsgId('user'), sender: 'user', text: query, timestamp: timeLabel() },
    ]);
    setInputPrompt('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/gemini/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'general_advisor', query }),
      });
      const data = (await response.json().catch(() => null)) as
        | { text?: unknown; isFallback?: unknown; recommendations?: unknown }
        | null;

      if (!response.ok || typeof data?.text !== 'string') {
        appendAi({
          text:
            typeof data?.text === 'string'
              ? data.text
              : 'Z-Genie is unavailable right now. Use catalog search — results there are live.',
          fallback: true,
        });
        return;
      }

      appendAi({
        text: data.text,
        fallback: data.isFallback === true,
        recommendedProducts:
          Array.isArray(data.recommendations) && data.recommendations.length > 0
            ? (data.recommendations as AdvisorRecommendation[])
            : undefined,
      });
    } catch {
      appendAi({
        text: 'Z-Genie could not be reached. Use catalog search — results there are always live.',
        fallback: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Z-Genie AI shopping assistant"
        className="flex h-full w-full max-w-lg flex-col border-l border-line bg-card text-ink shadow-lift"
      >
        <div className="flex items-center justify-between border-b border-line bg-header p-4 text-white sm:p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-marigold text-header">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Z-Genie shopping assistant</h2>
              <p className="text-[11px] text-primary-soft">Searches the live Z Shop catalog</p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close Z-Genie assistant"
            className="rounded-full p-2 text-primary-soft hover:bg-white/10 hover:text-white"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm sm:p-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Bot size={15} aria-hidden="true" />
                </div>
              )}
              <div
                className={`max-w-[85%] space-y-2.5 rounded-2xl p-3.5 leading-relaxed ${
                  msg.sender === 'user'
                    ? 'rounded-tr-none bg-primary text-white'
                    : 'rounded-tl-none border border-line bg-surface-muted text-body'
                }`}
              >
                {msg.fallback && (
                  <p className="rounded-md bg-warning-soft px-2 py-1 text-[11px] font-semibold text-warning">
                    Live catalog fallback — AI answer unavailable
                  </p>
                )}
                <AdvisorMarkdown text={msg.text} />

                {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                  <div className="space-y-2 border-t border-line pt-2">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                      <ShoppingBag size={12} aria-hidden="true" /> Suggested products
                    </p>
                    {msg.recommendedProducts.map((prod) => (
                      <Link
                        key={prod.slug}
                        href={`/products/${prod.slug}`}
                        onClick={close}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card p-2 hover:border-primary"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface-muted">
                            {prod.image ? (
                              <Image
                                src={prod.image}
                                alt=""
                                fill
                                sizes="40px"
                                className="object-contain"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="flex h-full items-center justify-center text-sm font-bold text-muted">
                                {prod.title.charAt(0)}
                              </span>
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-ink">{prod.title}</span>
                            <span className="block text-xs font-bold text-primary">{formatBdt(prod.price)}</span>
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold text-primary">View</span>
                      </Link>
                    ))}
                  </div>
                )}

                <p
                  className={`text-right text-[10px] ${
                    msg.sender === 'user' ? 'text-primary-soft' : 'text-muted'
                  }`}
                >
                  {msg.timestamp}
                </p>
              </div>
              {msg.sender === 'user' && (
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                  <UserIcon size={14} aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2.5 text-muted">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              </div>
              <span className="text-xs">Checking the live catalog...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-surface-muted px-4 py-2">
          {INITIAL_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSendMessage(prompt)}
              disabled={isLoading}
              className="shrink-0 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-medium text-body hover:border-primary hover:text-primary disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSendMessage();
          }}
          className="flex gap-2 border-t border-line bg-card p-4"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputPrompt}
            onChange={(event) => setInputPrompt(event.target.value)}
            maxLength={500}
            placeholder="Ask about products, budgets, or comparisons..."
            aria-label="Ask Z-Genie"
            className="min-w-0 flex-1 rounded-xl border border-line-strong bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={isLoading || !inputPrompt.trim()}
            aria-label="Send message"
            className="flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {isLoading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
          </button>
        </form>
      </div>
    </div>
  );
}
