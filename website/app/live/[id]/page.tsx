'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Hand,
  Send,
  Trash2,
  PhoneOff,
  Radio,
  Wifi,
  Lock,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed } from '@/services/api';

interface JoinSession {
  liveClassId: string;
  title: string;
  batchName: string;
  roomName: string;
  status: string;
  isHost: boolean;
  token: string;
  permissions: {
    canPublishAudio: boolean;
    canPublishVideo: boolean;
    canSendChat: boolean;
    handRaised: boolean;
  };
}

interface ChatMessage {
  id: string;
  message: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  createdAt: string;
}

export default function LiveClassroomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id || '';

  const [session, setSession] = useState<JoinSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    try {
      const list = await authed<ChatMessage[]>(`/live-classroom/${id}/messages`);
      setMessages(list);
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    authed<JoinSession>(`/live-classroom/${id}/join`, { method: 'POST' })
      .then((s) => {
        setSession(s);
        setHandRaised(Boolean(s.permissions?.handRaised));
        loadMessages();
      })
      .catch((e) => setError(e?.message || 'Access denied to this live classroom'));
  }, [id, loadMessages]);

  useEffect(() => {
    if (!session) return;
    const timer = setInterval(loadMessages, 3000);
    return () => clearInterval(timer);
  }, [session, loadMessages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const msg = text.trim();
    setText('');
    await authed(`/live-classroom/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message: msg }),
    });
    loadMessages();
  }

  async function toggleHand() {
    const next = !handRaised;
    setHandRaised(next);
    await authed(`/live-classroom/${id}/raise-hand`, {
      method: 'POST',
      body: JSON.stringify({ raised: next }),
    });
  }

  async function deleteMsg(msgId: string) {
    await authed(`/live-classroom/${id}/messages/${msgId}`, { method: 'DELETE' });
    loadMessages();
  }

  async function muteAll() {
    await authed(`/live-classroom/${id}/mute-all`, { method: 'POST' });
  }

  async function endClass() {
    await authed(`/live-classroom/${id}/end`, { method: 'POST' });
    router.push('/dashboard/student/my-courses');
  }

  if (error) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <Lock className="mx-auto h-10 w-10 text-accent" />
            <h1 className="text-lg font-bold text-ink dark:text-white">Classroom Access Denied</h1>
            <p className="text-xs text-ink-muted dark:text-slate-400">{error}</p>
            <button
              type="button"
              onClick={() => router.push('/courses')}
              className="rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white"
            >
              Back to Courses
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <AppShell>
        <div className="p-12 text-center text-sm text-ink-muted dark:text-slate-400">Connecting to Live Classroom...</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex min-h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-card lg:h-[calc(100vh-7.5rem)] lg:flex-row">
      {/* Left: Video Stage & Controls */}
      <div className="flex flex-1 flex-col justify-between p-4">
        {/* Top Bar */}
        <div className="flex items-center justify-between rounded-xl bg-slate-900/90 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE
            </span>
            <div>
              <h1 className="text-sm font-bold">{session.title}</h1>
              <p className="text-[11px] text-slate-400">
                {session.batchName} • Room: {session.roomName}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
            <Wifi className="h-3.5 w-3.5" /> Connected
          </span>
        </div>

        {/* Video Stage */}
        <div className="my-4 flex flex-1 items-center justify-center rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-secondary p-8 text-center">
          <div className="space-y-2">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 text-2xl font-bold text-primary">
              LIVE
            </div>
            <p className="text-sm font-semibold">LiveKit WebRTC Classroom Ready</p>
            <p className="text-xs text-slate-400">
              {session.isHost ? 'You are the Host (Publishing Enabled)' : 'Viewing Mode • Raise hand to request mic'}
            </p>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-900/90 p-3">
          <button
            type="button"
            disabled={!session.isHost && !session.permissions?.canPublishAudio}
            onClick={() => setMicOn((m) => !m)}
            className={`rounded-xl p-3 transition disabled:opacity-40 ${micOn ? 'bg-primary text-white' : 'bg-slate-800 text-slate-300'}`}
            aria-label="Toggle microphone"
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            disabled={!session.isHost && !session.permissions?.canPublishVideo}
            onClick={() => setCamOn((c) => !c)}
            className={`rounded-xl p-3 transition disabled:opacity-40 ${camOn ? 'bg-primary text-white' : 'bg-slate-800 text-slate-300'}`}
            aria-label="Toggle camera"
          >
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>

          {session.isHost && (
            <button type="button" className="rounded-xl bg-slate-800 p-3 text-slate-300 hover:bg-slate-700" aria-label="Share screen">
              <MonitorUp className="h-4 w-4" />
            </button>
          )}

          {!session.isHost && (
            <button
              type="button"
              onClick={toggleHand}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                handRaised ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Hand className="h-4 w-4" />
              {handRaised ? 'Hand Raised' : 'Raise Hand'}
            </button>
          )}

          {session.isHost && (
            <button
              type="button"
              onClick={muteAll}
              className="rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Mute All
            </button>
          )}

          <button
            type="button"
            onClick={session.isHost ? endClass : () => router.push('/dashboard/student/my-courses')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            <PhoneOff className="h-4 w-4" />
            {session.isHost ? 'End Class' : 'Leave'}
          </button>
        </div>
      </div>

      {/* Right: Real-time Chat Panel */}
      <aside className="flex h-96 w-full flex-col border-t border-slate-800 bg-slate-900 lg:h-full lg:w-96 lg:border-l lg:border-t-0">
        <div className="border-b border-slate-800 px-4 py-3">
          <h2 className="text-sm font-bold">Live Class Chat</h2>
          <p className="text-[11px] text-slate-400">Messages are saved for this classroom</p>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {messages.length === 0 ? (
            <p className="text-center text-slate-500">No messages yet. Say hello!</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="group rounded-xl bg-slate-800/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-primary">
                    {m.senderName} {m.senderRole !== 'student' ? `(${m.senderRole})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400">
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {session.isHost && (
                      <button
                        type="button"
                        onClick={() => deleteMsg(m.id)}
                        className="text-slate-400 hover:text-accent"
                        aria-label="Delete message"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-slate-200">{m.message}</p>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={sendChat} className="flex gap-2 border-t border-slate-800 p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white outline-none focus:border-primary"
          />
          <button
            type="submit"
            className="flex items-center justify-center rounded-xl bg-primary px-3.5 py-2 text-white hover:bg-primary-dark"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
      </div>
    </AppShell>
  );
}
