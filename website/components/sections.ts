import type { Field } from './FormCard';
export interface Section { label: string; list?: string; form?: { title: string; path: string; fields: Field[] }[] }
const T = (n: string, l: string): Field => ({ name: n, label: l });
const N = (n: string, l: string): Field => ({ name: n, label: l, type: 'number' });
export const SECTIONS: Record<string, Record<string, Section>> = {
  student: {
    'my-courses': { label: 'My Courses', list: '/courses/mine' },
    'live-classes': { label: 'Upcoming Live Classes', list: '/live/upcoming' },
    'my-results': { label: 'My Results', list: '/me/analytics' },
    'my-batches': { label: 'My Batches', list: '/me/batches' },
    notifications: { label: 'Notifications', list: '/notifications' },
    payments: { label: 'Payment History', list: '/me/payments' },
    support: { label: 'Support', form: [{ title: 'Contact support', path: '/support', fields: [T('subject', 'Subject'), T('message', 'Message')] }] },
  },
  teacher: {
    'my-courses': { label: 'My Courses', list: '/teacher/courses' },
    'my-batches': { label: 'My Batches', list: '/teacher/batches' },
    lectures: { label: 'Upload Lectures', form: [{ title: 'Add lecture (video id from Cloudflare Stream)', path: '/teacher/lectures', fields: [T('topicId', 'Topic ID'), T('title', 'Title'), T('providerVideoId', 'Video ID'), T('pdfKey', 'PDF object key')] }] },
    'live-classes': { label: 'Schedule Live Classes', list: '/teacher/live-classes', form: [{ title: 'Schedule', path: '/teacher/live-classes', fields: [T('batchId', 'Batch ID'), T('title', 'Title'), { name: 'startsAt', label: 'Starts', type: 'datetime-local' }] }] },
    tests: { label: 'Manage Tests', form: [
      { title: 'New test series', path: '/teacher/test-series', fields: [T('courseId', 'Course ID'), T('title', 'Title'), T('category', 'free|paid|practice|mock|full_length')] },
      { title: 'New test', path: '/teacher/tests', fields: [T('seriesId', 'Series ID'), T('title', 'Title'), N('durationMin', 'Duration (min)'), N('marksPerQuestion', 'Marks/question'), N('negativeMarks', 'Negative marks'), { name: 'isPublished', label: 'Publish', type: 'checkbox' }] },
      { title: 'Add MCQ', path: '/teacher/questions', fields: [T('testId', 'Test ID'), T('body', 'Question'), T('explanation', 'Explanation'), { name: 'options', label: 'Options JSON [{"body":"..","isCorrect":true},...]', type: 'json' }] }] },
  },
  admin: {
    overview: { label: 'Overview', list: '/admin/stats' },
    students: { label: 'Students', list: '/admin/users?role=student' },
    teachers: { label: 'Teachers', list: '/admin/users?role=teacher', form: [{ title: 'Add teacher', path: '/admin/teachers', fields: [T('fullName', 'Name'), T('email', 'Email'), { name: 'password', label: 'Password', type: 'password' }] }] },
    courses: { label: 'Courses', list: '/admin/courses', form: [{ title: 'Create course', path: '/courses', fields: [T('title', 'Title'), T('description', 'Description'), N('pricePaise', 'Price (paise)')] },
      { title: 'Add subject', path: '/admin/subjects', fields: [T('courseId', 'Course ID'), T('name', 'Subject')] }, { title: 'Add chapter', path: '/admin/chapters', fields: [T('parentId', 'Subject ID'), T('title', 'Chapter')] }, { title: 'Add topic', path: '/admin/topics', fields: [T('parentId', 'Chapter ID'), T('title', 'Topic')] }] },
    batches: { label: 'Batches', list: '/admin/batches', form: [{ title: 'Create batch', path: '/admin/batches', fields: [T('courseId', 'Course ID'), T('teacherId', 'Teacher ID'), T('name', 'Name')] }] },
    'recorded-videos': { label: 'Recorded Videos (pending)', list: '/admin/lectures/pending' },
    orders: { label: 'Orders', list: '/admin/orders' },
    payments: { label: 'Coupons', list: '/admin/coupons', form: [{ title: 'New coupon', path: '/admin/coupons', fields: [T('code', 'Code'), N('percentOff', '% off')] }] },
    notifications: { label: 'Notifications', form: [{ title: 'Broadcast', path: '/admin/notifications', fields: [T('title', 'Title'), T('body', 'Body'), T('batchId', 'Batch ID (optional)')] }, { title: 'Announcement', path: '/admin/announcements', fields: [T('title', 'Title'), T('body', 'Body')] }, { title: 'Banner', path: '/admin/banners', fields: [T('imageUrl', 'Image URL'), T('linkUrl', 'Link')] }] },
    reports: { label: 'Reports (revenue)', list: '/admin/reports/revenue' },
    'student-performance': { label: 'Student Performance', list: '/admin/reports/students' },
    settings: { label: 'Settings', list: '/admin/settings', form: [{ title: 'Set value', path: '/admin/settings', fields: [T('key', 'Key'), T('value', 'Value')] }] },
  },
};
