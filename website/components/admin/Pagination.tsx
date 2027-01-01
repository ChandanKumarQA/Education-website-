'use client';

import PaginationBar from '@/components/PaginationBar';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  totalItems?: number;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  label?: string;
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  pageSize = 10,
  onPageSizeChange,
  label = 'items',
}: PaginationProps) {
  if (totalPages <= 1 && !onPageSizeChange) return null;

  return (
    <div className="border-t border-slate-100 p-3 dark:border-slate-800">
      <PaginationBar
        page={page}
        pageSize={pageSize}
        totalItems={totalItems ?? totalPages * pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        compact
        label={label}
      />
    </div>
  );
}
