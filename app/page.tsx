'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { HiOutlinePencilAlt } from 'react-icons/hi'
import { IoSend } from 'react-icons/io5'
import { FiMessageCircle, FiCpu, FiAlertCircle, FiRefreshCw } from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '69a03a8a406469cfcf886f33'

const GRADIENT_BG = 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)'

const SUGGESTED_STARTERS = [
  'Tell me a joke',
  "What's new today?",
  "Let's chat",
]

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Tell me a joke',
    timestamp: new Date(Date.now() - 120000),
  },
  {
    id: 'sample-2',
    role: 'agent',
    content: "Why don't scientists trust atoms? Because they make up everything! But seriously, I've got more where that came from. Want to hear another one?",
    timestamp: new Date(Date.now() - 115000),
  },
  {
    id: 'sample-3',
    role: 'user',
    content: "That's great! What about a programming joke?",
    timestamp: new Date(Date.now() - 60000),
  },
  {
    id: 'sample-4',
    role: 'agent',
    content: "Sure! There are only 10 types of people in the world: those who understand binary and those who don't. Classic, right? Programming humor never gets old -- well, unless it's a legacy codebase.",
    timestamp: new Date(Date.now() - 55000),
  },
  {
    id: 'sample-5',
    role: 'user',
    content: 'Can you recommend a good book to read?',
    timestamp: new Date(Date.now() - 30000),
  },
  {
    id: 'sample-6',
    role: 'agent',
    content: "Absolutely! If you're into fiction, I'd recommend **\"Project Hail Mary\"** by Andy Weir -- it's an incredibly fun sci-fi adventure. If you're leaning more toward non-fiction, **\"Atomic Habits\"** by James Clear is a fantastic read about building better routines. What genre are you in the mood for?",
    timestamp: new Date(Date.now() - 25000),
  },
]

// ─── Types ───────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  error?: boolean
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function formatTime(date: Date): string {
  if (!(date instanceof Date) || isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2 px-4 py-1">
      <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function WelcomeEmptyState({ onStarterClick }: { onStarterClick: (msg: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6">
        <FiMessageCircle className="w-8 h-8 text-primary" />
      </div>
      <h2 className="text-2xl font-semibold text-foreground mb-2 tracking-tight">
        Hey! What&apos;s on your mind?
      </h2>
      <p className="text-muted-foreground text-sm mb-8 max-w-sm text-center leading-relaxed">
        Start a conversation with ChatBuddy. Ask questions, share ideas, or just chat about anything.
      </p>
      <div className="flex flex-wrap gap-2 justify-center">
        {SUGGESTED_STARTERS.map((starter) => (
          <button
            key={starter}
            onClick={() => onStarterClick(starter)}
            className="px-4 py-2 rounded-full bg-secondary text-secondary-foreground text-sm font-medium border border-border hover:bg-secondary/80 transition-all duration-200 hover:shadow-sm"
          >
            {starter}
          </button>
        ))}
      </div>
    </div>
  )
}

function ChatBubble({
  message,
  onRetry,
}: {
  message: ChatMessage
  onRetry?: (msg: ChatMessage) => void
}) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex flex-col px-4 py-1', isUser ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[80%] md:max-w-[70%] px-4 py-2.5 shadow-sm',
          isUser
            ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-sm'
            : 'bg-card text-card-foreground border border-border rounded-2xl rounded-tl-sm',
          message.error && 'border-destructive/50 bg-destructive/5'
        )}
      >
        {isUser ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
        ) : message.error ? (
          <div className="flex items-center gap-2">
            <FiAlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{message.content}</p>
            {onRetry && (
              <button
                onClick={() => onRetry(message)}
                className="ml-1 flex items-center gap-1 text-xs text-primary hover:underline flex-shrink-0"
              >
                <FiRefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        ) : (
          renderMarkdown(message.content)
        )}
      </div>
      <span className="text-[10px] text-muted-foreground mt-1 px-1">
        {formatTime(message.timestamp)}
      </span>
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Initialize session ID in useEffect to avoid hydration mismatch
  useEffect(() => {
    setSessionId(crypto.randomUUID())
  }, [])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loading])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      const scrollHeight = textareaRef.current.scrollHeight
      textareaRef.current.style.height = Math.min(scrollHeight, 120) + 'px'
    }
  }, [inputValue])

  const displayMessages = showSampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || loading) return

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: content.trim(),
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, userMessage])
      setInputValue('')
      setLoading(true)
      setActiveAgentId(AGENT_ID)

      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }

      try {
        const result = await callAIAgent(content.trim(), AGENT_ID, {
          session_id: sessionId,
        })

        if (result.success) {
          const agentText =
            result?.response?.result?.response ??
            result?.response?.message ??
            'No response received.'

          const agentMessage: ChatMessage = {
            id: generateId(),
            role: 'agent',
            content: agentText,
            timestamp: new Date(),
          }
          setMessages((prev) => [...prev, agentMessage])
        } else {
          const errorText = result?.error ?? result?.response?.message ?? 'Something went wrong. Please try again.'
          const errorMessage: ChatMessage = {
            id: generateId(),
            role: 'agent',
            content: errorText,
            timestamp: new Date(),
            error: true,
          }
          setMessages((prev) => [...prev, errorMessage])
        }
      } catch {
        const errorMessage: ChatMessage = {
          id: generateId(),
          role: 'agent',
          content: 'Failed to connect. Please check your connection and try again.',
          timestamp: new Date(),
          error: true,
        }
        setMessages((prev) => [...prev, errorMessage])
      } finally {
        setLoading(false)
        setActiveAgentId(null)
      }
    },
    [loading, sessionId]
  )

  const handleRetry = useCallback(
    (errorMsg: ChatMessage) => {
      // Find the user message right before this error
      setMessages((prev) => {
        const errorIndex = prev.findIndex((m) => m.id === errorMsg.id)
        if (errorIndex < 1) return prev
        const userMsg = prev[errorIndex - 1]
        if (userMsg?.role !== 'user') return prev
        // Remove the error message
        const filtered = prev.filter((m) => m.id !== errorMsg.id)
        // Re-send the user message content
        setTimeout(() => sendMessage(userMsg.content), 0)
        return filtered
      })
    },
    [sendMessage]
  )

  const handleNewChat = useCallback(() => {
    setMessages([])
    setInputValue('')
    setLoading(false)
    setActiveAgentId(null)
    setSessionId(crypto.randomUUID())
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  return (
    <ErrorBoundary>
      <div
        className="h-screen flex flex-col bg-background text-foreground overflow-hidden"
        style={{ background: GRADIENT_BG, letterSpacing: '-0.01em', lineHeight: '1.55' }}
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <header className="flex-shrink-0 flex items-center justify-between px-4 md:px-6 h-14 backdrop-blur-[16px] bg-white/75 border-b border-border z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <FiMessageCircle className="w-4 h-4 text-primary" />
            </div>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">ChatBuddy</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <Switch
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
            {/* New Chat Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNewChat}
              className="h-9 w-9 rounded-full hover:bg-secondary"
              aria-label="New Chat"
            >
              <HiOutlinePencilAlt className="w-5 h-5" />
            </Button>
          </div>
        </header>

        {/* ── Message Area ────────────────────────────────────────────── */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {displayMessages.length === 0 && !loading ? (
            <WelcomeEmptyState onStarterClick={sendMessage} />
          ) : (
            <ScrollArea className="flex-1" ref={scrollAreaRef}>
              <div className="max-w-3xl mx-auto w-full py-4 space-y-1">
                {displayMessages.map((msg) => (
                  <ChatBubble
                    key={msg.id}
                    message={msg}
                    onRetry={msg.error ? handleRetry : undefined}
                  />
                ))}
                {loading && <TypingIndicator />}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
          )}
        </div>

        {/* ── Input Bar ───────────────────────────────────────────────── */}
        <div className="flex-shrink-0 backdrop-blur-[16px] bg-white/75 border-t border-border px-4 md:px-6 py-3 z-10">
          <div className="max-w-3xl mx-auto flex items-end gap-2">
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                rows={1}
                className="w-full resize-none rounded-2xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all duration-200"
                style={{ maxHeight: '120px', minHeight: '40px' }}
                disabled={loading}
              />
            </div>
            <Button
              onClick={() => sendMessage(inputValue)}
              disabled={!inputValue.trim() || loading}
              size="icon"
              className="h-10 w-10 rounded-full flex-shrink-0 transition-all duration-200"
              aria-label="Send message"
            >
              <IoSend className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-2">
            Shift+Enter for a new line
          </p>
        </div>

        {/* ── Agent Status ────────────────────────────────────────────── */}
        <div className="flex-shrink-0 backdrop-blur-[16px] bg-white/60 border-t border-border/50 px-4 py-2">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FiCpu className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Chat Agent</span>
              <Badge
                variant={activeAgentId ? 'default' : 'secondary'}
                className="text-[10px] px-1.5 py-0 h-4"
              >
                {activeAgentId ? 'Active' : 'Ready'}
              </Badge>
            </div>
            <span className="text-[10px] text-muted-foreground font-mono">
              {AGENT_ID.slice(0, 8)}...
            </span>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
