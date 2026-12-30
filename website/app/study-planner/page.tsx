'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

export default function StudyPlannerPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planForm, setPlanForm] = useState({
    title: '', examId: '', targetExamDate: '', dailyQuestionsTarget: '30',
    dailyLecturesTarget: '2', dailyMinutesTarget: '120', planScope: 'daily',
  });
  const [taskForm, setTaskForm] = useState({
    title: '', subjectLabel: '', chapterLabel: '', taskType: 'practice',
    targetDate: new Date().toISOString().slice(0, 10), plannedMinutes: '45',
  });
  const [logMins, setLogMins] = useState('30');

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  async function load() {
    if (!getAccessToken()) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }
    setLoggedIn(true);
    setLoading(true);
    setErr(null);
    try {
      const res = await authed<any>('/ecosystem/planner');
      setData(res);
    } catch (e: any) {
      setErr(e.message || 'Unable to load study planner');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createPlan(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/ecosystem/planner/plans', { method: 'POST', body: JSON.stringify(planForm) });
      notify('Study plan saved!');
      setShowPlanForm(false);
      setPlanForm({ ...planForm, title: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/ecosystem/planner/tasks', {
        method: 'POST',
        body: JSON.stringify({ ...taskForm, planId: data?.activePlan?.id || null }),
      });
      notify('Study task added.');
      setTaskForm({ ...taskForm, title: '', chapterLabel: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function toggleTask(t: any) {
    await authed(`/ecosystem/planner/tasks/${t.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted: !t.isCompleted }),
    });
    load();
  }

  async function deleteTask(id: string) {
    await authed(`/ecosystem/planner/tasks/${id}`, { method: 'DELETE' });
    load();
  }

  async function logTime() {
    const m = Math.max(1, Number(logMins || 0));
    await authed('/ecosystem/planner/log-time', { method: 'POST', body: JSON.stringify({ minutes: m }) });
    notify(`Logged ${m} minutes studied!`);
    load();
  }

  const plan = data?.activePlan;
  const today = data?.today || { questionsSolved: 0, lecturesCompleted: 0, minutesStudied: 0, streakDays: 0, daysToExam: null };
  const pct = (val: number, goal: number) => (goal > 0 ? Math.min(100, Math.round((val * 100) / goal)) : 0);

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black">
              <Calendar className="h-6 w-6 text-primary" /> Study Planner &amp; Daily Goals
            </h1>
            <p className="text-sm text-ink-muted">Track daily targets, exam countdown, study streak, and subject-wise tasks.</p>
          </div>
          {loggedIn && (
            <button type="button" onClick={() => setShowPlanForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
              <Plus className="h-4 w-4" /> {plan ? 'New Study Plan' : 'Create Study Plan'}
            </button>
          )}
        </div>

        {!loggedIn ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-bold">Sign in to create your personalized Study Planner &amp; track your daily streak.</p>
            <Link href="/login?next=/study-planner" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white">Sign In</Link>
          </div>
        ) : loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : (
          <>
            {err && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

            {showPlanForm && (
              <form onSubmit={createPlan} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-sm font-extrabold">Create Custom Study Plan</h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <input required placeholder="Plan Title (e.g. GATE EC 90-Day Plan)" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:bg-slate-800" />
                  <select value={planForm.examId} onChange={(e) => setPlanForm({ ...planForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                    <option value="">Target Exam (optional)</option>
                    {(data?.exams || []).map((ex: any) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <input type="date" value={planForm.targetExamDate} onChange={(e) => setPlanForm({ ...planForm, targetExamDate: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                  <input type="number" placeholder="Daily Qs" value={planForm.dailyQuestionsTarget} onChange={(e) => setPlanForm({ ...planForm, dailyQuestionsTarget: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                  <input type="number" placeholder="Daily Lectures" value={planForm.dailyLecturesTarget} onChange={(e) => setPlanForm({ ...planForm, dailyLecturesTarget: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                  <input type="number" placeholder="Daily Mins" value={planForm.dailyMinutesTarget} onChange={(e) => setPlanForm({ ...planForm, dailyMinutesTarget: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowPlanForm(false)} className="rounded-lg border px-4 py-2 text-xs font-semibold">Cancel</button>
                  <button type="submit" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Save Plan</button>
                </div>
              </form>
            )}

            {/* Top Goal KPI Cards */}
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-ink-muted"><Flame className="h-4 w-4 text-amber-500" /> Study Streak</p>
                <p className="mt-2 text-3xl font-black text-amber-600">{today.streakDays} <span className="text-sm font-bold">days</span></p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-ink-muted"><Clock className="h-4 w-4 text-primary" /> Exam Countdown</p>
                <p className="mt-2 text-3xl font-black text-primary">{today.daysToExam !== null ? `${today.daysToExam}d` : 'Set Date'}</p>
                {plan?.targetExamDate && <p className="text-[10px] text-ink-muted">{formatDateIST(plan.targetExamDate)}</p>}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-ink-muted"><Target className="h-4 w-4 text-emerald-600" /> Questions Today</p>
                <p className="mt-2 text-2xl font-black">{today.questionsSolved} / {plan?.dailyQuestionsTarget ?? 30}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct(today.questionsSolved, plan?.dailyQuestionsTarget ?? 30)}%` }} />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-bold uppercase text-ink-muted">Study Time Today</p>
                <p className="mt-2 text-2xl font-black">{today.minutesStudied}m / {plan?.dailyMinutesTarget ?? 120}m</p>
                <div className="mt-2 flex gap-1.5">
                  <input type="number" min="1" max="720" value={logMins} onChange={(e) => setLogMins(e.target.value)} className="w-16 rounded-lg border px-2 py-1 text-xs dark:bg-slate-800" />
                  <button type="button" onClick={logTime} className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-bold text-white">+ Log Min</button>
                </div>
              </div>
            </section>

            {/* Add Task Form */}
            <form onSubmit={addTask} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-6">
              <input required placeholder="Task (e.g. Solve 25 Network Theory Qs)" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:bg-slate-800" />
              <input placeholder="Subject" value={taskForm.subjectLabel} onChange={(e) => setTaskForm({ ...taskForm, subjectLabel: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <select value={taskForm.taskType} onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="practice">Practice</option>
                <option value="lecture">Lecture</option>
                <option value="test">Mock Test</option>
                <option value="revision">Revision</option>
                <option value="notes">Notes</option>
              </select>
              <input type="date" value={taskForm.targetDate} onChange={(e) => setTaskForm({ ...taskForm, targetDate: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Add Task</button>
            </form>

            {/* Tasks List */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-extrabold">Study Tasks ({(data?.tasks || []).length})</h2>
              {(data?.tasks || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-ink-muted">No tasks yet — add your first daily target above!</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.tasks || []).map((t: any) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <button type="button" onClick={() => toggleTask(t)} className="flex flex-1 items-center gap-3 text-left">
                        {t.isCompleted ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <Circle className="h-5 w-5 shrink-0 text-slate-300" />}
                        <div className="min-w-0">
                          <p className={`font-bold ${t.isCompleted ? 'line-through text-ink-muted' : ''}`}>{t.title}</p>
                          <p className="text-[11px] text-ink-muted">
                            {t.subjectLabel || 'General'} · <span className="uppercase">{t.taskType}</span> · {formatDateIST(t.targetDate)} · {t.plannedMinutes} min
                          </p>
                        </div>
                      </button>
                      <button type="button" onClick={() => deleteTask(t.id)} className="rounded-lg bg-red-50 p-1.5 text-danger" aria-label="Delete task">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
