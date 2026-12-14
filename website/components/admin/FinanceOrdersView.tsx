'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Search,
  Download,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { authed } from '@/services/api';
import Modal from './Modal';
import ConfirmationDialog from './ConfirmationDialog';
import Pagination from './Pagination';

export interface FinanceOrderRow {
  orderId: string;
  gatewayOrderId?: string;
  finalAmountPaise: number;
  originalPricePaise: number;
  discountPaise: number;
  paymentStatus: string;
  orderDate: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentMobile?: string;
  courseId: string;
  courseName: string;
  couponCode?: string;
  paymentId?: string;
  transactionId?: string;
  paymentGateway: string;
  paymentMethod: string;
  paymentDate?: string;
  enrolledAt?: string;
  enrollmentStatus: string;
}

interface FinanceStats {
  totalRevenuePaise: string;
  todayRevenuePaise: string;
  monthRevenuePaise: string;
  successfulCount: number;
  pendingCount: number;
  failedCount: number;
  refundsTotalPaise: string;
  courseRevenue: { id: string; title: string; revenuePaise: string; ordersCount: number }[];
}

const formatINR = (paise: number | string) =>
  `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;

const STATUS_BADGE: Record<string, string> = {
  paid: 'bg-emerald-50 text-emerald-700',
  successful: 'bg-emerald-50 text-emerald-700',
  created: 'bg-slate-100 text-slate-700',
  pending: 'bg-amber-50 text-amber-700',
  failed: 'bg-red-50 text-accent',
  refunded: 'bg-purple-50 text-purple-700',
};

export default function FinanceOrdersView({ defaultStatus = 'all' }: { defaultStatus?: string }) {
  const [orders, setOrders] = useState<FinanceOrderRow[]>([]);
  const [stats, setStats] = useState<FinanceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(defaultStatus);
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<FinanceOrderRow | null>(null);
  const [refundOrder, setRefundOrder] = useState<FinanceOrderRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const [ordersData, statsData] = await Promise.all([
        authed<FinanceOrderRow[]>(`/admin/finance/orders?${params.toString()}`),
        authed<FinanceStats>('/admin/finance/stats'),
      ]);
      setOrders(ordersData);
      setStats(statsData);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    setStatusFilter(defaultStatus);
  }, [defaultStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleRefund() {
    if (!refundOrder) return;
    try {
      await authed('/admin/finance/refunds', {
        method: 'POST',
        body: JSON.stringify({ orderId: refundOrder.orderId, reason: 'Admin initiated refund' }),
      });
      setToast(`Refund processed for ${refundOrder.studentName}`);
      setRefundOrder(null);
      loadData();
    } catch (e: any) {
      setToast(e?.message || 'Refund failed');
    }
    setTimeout(() => setToast(null), 3000);
  }

  function exportCsv() {
    const header = ['Order ID', 'Student', 'Email', 'Course', 'Final Amount', 'Status', 'Date'];
    const rows = orders.map((o) => [
      o.orderId,
      o.studentName,
      o.studentEmail,
      o.courseName,
      formatINR(o.finalAmountPaise),
      o.paymentStatus,
      new Date(o.orderDate).toLocaleDateString('en-IN'),
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `course-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(orders.length / pageSize));
  const pagedOrders = orders.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Payment Dashboard Statistic Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Revenue', val: formatINR(stats?.totalRevenuePaise || 0), icon: IndianRupee, cls: 'bg-primary-light text-primary' },
          { label: "Today's Revenue", val: formatINR(stats?.todayRevenuePaise || 0), icon: IndianRupee, cls: 'bg-emerald-50 text-emerald-600' },
          { label: "This Month's Revenue", val: formatINR(stats?.monthRevenuePaise || 0), icon: IndianRupee, cls: 'bg-blue-50 text-blue-600' },
          { label: 'Successful Payments', val: String(stats?.successfulCount ?? 0), icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600' },
          { label: 'Pending Payments', val: String(stats?.pendingCount ?? 0), icon: Clock, cls: 'bg-amber-50 text-amber-600' },
          { label: 'Failed Payments', val: String(stats?.failedCount ?? 0), icon: XCircle, cls: 'bg-red-50 text-accent' },
          { label: 'Total Refunds', val: formatINR(stats?.refundsTotalPaise || 0), icon: RotateCcw, cls: 'bg-purple-50 text-purple-600' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.cls}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted">{card.label}</p>
                <p className="text-xl font-bold text-ink dark:text-white">{card.val}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Course Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student, email, phone, order ID..."
              className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment status"
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs font-semibold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Successful</option>
              <option value="created">Created / Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>

            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-dark"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Original</th>
                <th className="px-4 py-3 font-semibold">Discount</th>
                <th className="px-4 py-3 font-semibold">Final Paid</th>
                <th className="px-4 py-3 font-semibold">Method / Txn</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Enrollment</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-ink-muted">
                    Loading orders from PostgreSQL...
                  </td>
                </tr>
              ) : pagedOrders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-ink-muted">
                    No orders found.
                  </td>
                </tr>
              ) : (
                pagedOrders.map((o) => (
                  <tr key={o.orderId} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold">{o.orderId.slice(0, 8)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink dark:text-white">{o.studentName}</p>
                      <p className="text-[11px] text-ink-muted">{o.studentEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{o.courseName}</td>
                    <td className="px-4 py-3 text-ink-muted">{formatINR(o.originalPricePaise)}</td>
                    <td className="px-4 py-3 text-emerald-600">
                      {o.discountPaise > 0 ? `-${formatINR(o.discountPaise)}` : '—'}
                      {o.couponCode ? ` (${o.couponCode})` : ''}
                    </td>
                    <td className="px-4 py-3 font-bold text-ink dark:text-white">{formatINR(o.finalAmountPaise)}</td>
                    <td className="px-4 py-3">
                      <p>{o.paymentMethod}</p>
                      <p className="font-mono text-[10px] text-ink-muted">{o.transactionId || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{new Date(o.orderDate).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[o.paymentStatus] || 'bg-slate-100 text-slate-700'}`}>
                        {o.paymentStatus === 'paid' ? 'Successful' : o.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${o.enrollmentStatus === 'Active' ? 'bg-primary-light text-primary-dark' : 'bg-slate-100 text-ink-muted'}`}>
                        {o.enrollmentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-dark"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        {o.paymentStatus === 'paid' && (
                          <button
                            type="button"
                            onClick={() => setRefundOrder(o)}
                            className="font-semibold text-accent hover:underline"
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* Payment Details Modal */}
      <Modal open={Boolean(selectedOrder)} title="Payment & Order Details" onClose={() => setSelectedOrder(null)}>
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-surface p-3.5 dark:bg-slate-800">
              <p className="mb-1.5 font-bold uppercase tracking-wider text-primary">Student Information</p>
              <p><strong>Name:</strong> {selectedOrder.studentName}</p>
              <p><strong>Student ID:</strong> {selectedOrder.studentId}</p>
              <p><strong>Email:</strong> {selectedOrder.studentEmail}</p>
              <p><strong>Mobile:</strong> {selectedOrder.studentMobile || '—'}</p>
            </div>

            <div className="rounded-xl bg-surface p-3.5 dark:bg-slate-800">
              <p className="mb-1.5 font-bold uppercase tracking-wider text-primary">Course Information</p>
              <p><strong>Course:</strong> {selectedOrder.courseName}</p>
              <p><strong>Original Price:</strong> {formatINR(selectedOrder.originalPricePaise)}</p>
              <p><strong>Discount:</strong> {formatINR(selectedOrder.discountPaise)} {selectedOrder.couponCode ? `(${selectedOrder.couponCode})` : ''}</p>
              <p><strong>Final Paid:</strong> {formatINR(selectedOrder.finalAmountPaise)}</p>
            </div>

            <div className="rounded-xl bg-surface p-3.5 dark:bg-slate-800">
              <p className="mb-1.5 font-bold uppercase tracking-wider text-primary">Transaction & Enrollment</p>
              <p><strong>Order ID:</strong> {selectedOrder.orderId}</p>
              <p><strong>Transaction ID:</strong> {selectedOrder.transactionId || '—'}</p>
              <p><strong>Gateway:</strong> {selectedOrder.paymentGateway} ({selectedOrder.paymentMethod})</p>
              <p><strong>Payment Status:</strong> {selectedOrder.paymentStatus}</p>
              <p><strong>Enrollment Status:</strong> {selectedOrder.enrollmentStatus}</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Refund Confirmation */}
      <ConfirmationDialog
        open={Boolean(refundOrder)}
        title="Process Refund"
        message={
          refundOrder
            ? `Refund ${formatINR(refundOrder.finalAmountPaise)} to ${refundOrder.studentName} for "${refundOrder.courseName}"?`
            : ''
        }
        confirmLabel="Confirm Refund"
        onConfirm={handleRefund}
        onCancel={() => setRefundOrder(null)}
      />
    </div>
  );
}
