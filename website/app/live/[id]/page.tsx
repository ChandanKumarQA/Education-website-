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
  ExternalLink,
  Play,
  ShieldCheck,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateTimeUserTZ } from '@/services/api';

interface JoinSession {
  liveClassId: string;
  title: string;
  description?: string;
  batchName: string;
  provider?: string;
  meetingReference?: string | null;
  recordingUrlKey?: string | null;
  startsAt?: string;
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

function getYouTubeEmbedUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const shortMatch = trimmed.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  const watchMatch = trimmed.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const liveMatch = trimmed.match(/youtube\.com\/live\/([A-Za-z0-9_-]{6,})/);
  if (liveMatch) return `https://www.youtube.com/embed/${liveMatch[1]}`;
  if (trimmed.includes('youtube.com/embed/')) return trimmed;
  return null;
}

export default function LiveClassroomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id || '';

  const [session, setSession] = useState<JoinSession | null>(null);
  const [liveStatus, setLiveStatus] = useState<string>('scheduled');
  const [error, setError] = useState<string | null>(null);
  const [chatErr, setChatErr] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const isLive = liveStatus === 'live';

  const pollRoom = useCallback(async () => {
    try {
      const st = await authed<{ status: string }>(`/live-classroom/${id}/status`);
      if (st?.status) {
        setLiveStatus(st.status);
        if (st.status === 'live') {
          const list = await authed<ChatMessage[]>(`/live-classroom/${id}/messages`);
          setMessages(Array.isArray(list) ? list : []);
        } else {
          setMessages([]);
        }
      }
    } catch {
      // ignore poll blip
    }
  }, [id]);

  useEffect(() => {
    authed<JoinSession>(`/live-classroom/${id}/join`, { method: 'POST' })
      .then(async (s) => {
        setSession(s);
        setLiveStatus(s.status || 'scheduled');
        setHandRaised(Boolean(s.permissions?.handRaised));
        if (s.status === 'live') {
          const list = await authed<ChatMessage[]>(`/live-classroom/${id}/messages`).catch(() => []);
          setMessages(Array.isArray(list) ? list : []);
        }
      })
      .catch((e) => setError(e?.message || 'Access denied to this live classroom'));
  }, [id]);

  useEffect(() => {
    if (!session) return;
    const timer = setInterval(pollRoom, 3000);
    return () => clearInterval(timer);
  }, [session, pollRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !isLive || sending) return;
    const msg = text.trim();
    setSending(true);
    setChatErr(null);
    try {
      await authed(`/live-classroom/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: msg }),
      });
      setText('');
      await pollRoom();
    } catch (e: any) {
      setChatErr(e?.message || 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  async function toggleHand() {
    const next = !handRaised;
    setHandRaised(next);
    await authed(`/live-classroom/${id}/raise-hand`, {
      method: 'POST',
      body: JSON.stringify({ raised: next }),
    }).catch(() => {});
  }

  async function deleteMsg(msgId: string) {
    await authed(`/live-classroom/${id}/messages/${msgId}`, { method: 'DELETE' }).catch(() => {});
    pollRoom();
  }

  async function muteAll() {
    await authed(`/live-classroom/${id}/mute-all`, { method: 'POST' }).catch(() => {});
  }

  async function startClass() {
    setChatErr(null);
    await authed(`/live-classroom/${id}/start`, { method: 'POST' });
    setLiveStatus('live');
    await pollRoom();
  }

  async function endClass() {
    await authed(`/live-classroom/${id}/end`, { method: 'POST' });
    setLiveStatus('completed');
    setMessages([]);
    router.push(session?.isHost ? '/dashboard/admin/cms-live-classes' : '/dashboard/student/my-courses');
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

  const streamUrl = liveStatus === 'completed' && session.recordingUrlKey ? session.recordingUrlKey : session.meetingReference;
  const ytEmbed = getYouTubeEmbedUrl(streamUrl);
  const isDirectVideo = Boolean(streamUrl && /\.(mp4|webm|m3u8)(\?|$)/i.test(streamUrl));

  return (
    <AppShell>
      <div className="flex min-h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-card lg:h-[calc(100vh-7.5rem)] lg:flex-row">
        {/* Left: Video Stage & Controls */}
        <div className="flex flex-1 flex-col justify-between p-4">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/90 px-4 py-3">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  isLive
                    ? 'bg-red-600 text-white'
                    : liveStatus === 'scheduled'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-slate-700 text-slate-300'
                }`}
              >
                <Radio className={`h-3 w-3 ${isLive ? 'animate-pulse' : ''}`} />
                {isLive ? 'LIVE' : liveStatus}
              </span>
              <div>
                <h1 className="text-sm font-bold">{session.title}</h1>
                <p className="text-[11px] text-slate-400">
                  {session.batchName}
                  {session.startsAt ? ` • ${formatDateTimeUserTZ(session.startsAt)}` : ''}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <Wifi className="h-3.5 w-3.5" /> Connected
            </span>
          </div>

          {/* Video Stage */}
          <div className="my-4 flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-secondary text-center">
            {ytEmbed ? (
              <iframe
                src={ytEmbed}
                title={session.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full min-h-[260px] w-full"
              />
            ) : isDirectVideo && streamUrl ? (
              <video src={streamUrl} controls className="h-full max-h-[520px] w-full bg-black" />
            ) : (
              <div className="space-y-3 p-8">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 text-xl font-black text-primary">
                  {isLive ? 'LIVE' : liveStatus === 'completed' ? 'END' : 'SOON'}
                </div>
                <p className="text-sm font-semibold">
                  {isLive
                    ? 'Live Classroom Session is Active'
                    : liveStatus === 'completed'
                      ? 'This live class has ended'
                      : 'Waiting for teacher to start the live class'}
                </p>
                <p className="text-xs text-slate-400">
                  {session.isHost
                    ? isLive
                      ? 'You are the Host — all student messages appear privately in Live Chat.'
                      : 'Click "Go Live" below to start class and open Live Chat.'
                    : isLive
                      ? 'Send questions in Live Chat — only your teacher can see them.'
                      : 'Live chat will open automatically when the teacher goes live.'}
                </p>
                {streamUrl && /^https?:\/\//i.test(streamUrl) && (
                  <a
                    href={streamUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                  >
                    Open Live Stream <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Bottom Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-900/90 p-3">
            {session.isHost && !isLive && liveStatus !== 'completed' && (
              <button
                type="button"
                onClick={startClass}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Play className="h-4 w-4" /> Go Live (Open Chat)
              </button>
            )}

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

            {session.isHost && isLive && (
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
              onClick={session.isHost && isLive ? endClass : () => router.push(session.isHost ? '/dashboard/admin/cms-live-classes' : '/dashboard/student/my-courses')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              <PhoneOff className="h-4 w-4" />
              {session.isHost && isLive ? 'End Class' : 'Leave'}
            </button>
          </div>
        </div>

        {/* Right: Teacher-Only Live Chat Panel */}
        <aside className="flex h-96 w-full flex-col border-t border-slate-800 bg-slate-900 lg:h-full lg:w-96 lg:border-l lg:border-t-0">
          <div className="border-b border-slate-800 px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              {session.isHost ? 'Live Chat (All Students)' : 'Ask Teacher (Live Chat)'}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {session.isHost
                ? 'Sirf live class ke dauran active · sabhi students ke messages yahan dikhenge.'
                : 'Aapka message sirf teacher ko dikhega, aur sirf live class ke dauran.'}
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {!isLive ? (
              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 text-center text-slate-300">
                <Lock className="mx-auto mb-2 h-5 w-5 text-amber-400" />
                {liveStatus === 'scheduled' ? (
                  <p>Live chat sirf live class start hone ke baad open hoga.</p>
                ) : (
                  <p>Live class khatam ho chuki hai. Live chat ab closed hai.</p>
                )}
              </div>
            ) : messages.length === 0 ? (
              <p className="text-center text-slate-500">
                {session.isHost
                  ? 'Abhi koi student message nahi aaya.'
                  : 'Apna sawal likhein — ye sirf teacher ko dikhega.'}
              </p>
            ) : (
              messages.map((m) => {
                const isTeacher = m.senderRole !== 'student';
                return (
                  <div
                    key={m.id}
                    className={`group rounded-xl p-3 ${
                      isTeacher
                        ? 'border border-emerald-500/30 bg-emerald-950/40'
                        : 'bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-bold ${isTeacher ? 'text-emerald-300' : 'text-primary'}`}>
                        {m.senderName} {isTeacher ? `(${m.senderRole})` : ''}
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
                    <p className="mt-1 whitespace-pre-wrap text-slate-200">{m.message}</p>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {chatErr && (
            <div className="mx-3 mb-2 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-1.5 text-[11px] font-semibold text-red-200">
              {chatErr}
            </div>
          )}

          <form onSubmit={sendChat} className="flex gap-2 border-t border-slate-800 p-3">
            <input
              value={text}
              disabled={!isLive || sending}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                !isLive
                  ? 'Chat closed (class not live)'
                  : session.isHost
                    ? 'Reply to students...'
                    : 'Type message for teacher...'
              }
              maxLength={1000}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white outline-none focus:border-primary disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isLive || sending || !text.trim()}
              className="flex items-center justify-center rounded-xl bg-primary px-3.5 py-2 text-white hover:bg-primary-dark disabled:opacity-40"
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
