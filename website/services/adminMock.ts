// Clearly separated mock data for Admin Dashboard visual development.
// Replace with real backend API calls as endpoints become available.

export interface AdminKPI {
  id: string;
  label: string;
  value: string;
  change: string;
  positive: boolean;
  period: string;
}

export const ADMIN_KPIS: AdminKPI[] = [
  { id: 'students', label: 'Total Students', value: '12,480', change: '+14.2%', positive: true, period: 'vs last month' },
  { id: 'active', label: 'Active Students', value: '8,940', change: '+9.8%', positive: true, period: 'vs last month' },
  { id: 'teachers', label: 'Total Teachers', value: '64', change: '+4.0%', positive: true, period: 'vs last month' },
  { id: 'courses', label: 'Total Courses', value: '48', change: '+6.7%', positive: true, period: 'vs last month' },
  { id: 'enrollments', label: 'Total Enrollments', value: '18,320', change: '+18.5%', positive: true, period: 'vs last month' },
  { id: 'revenue', label: 'Total Revenue', value: '₹42.8L', change: '+22.1%', positive: true, period: 'vs last month' },
  { id: 'live', label: 'Upcoming Live Classes', value: '14', change: '+2', positive: true, period: 'scheduled today' },
  { id: 'tests', label: 'Tests Conducted', value: '312', change: '+11.4%', positive: true, period: 'this month' },
];

export const REVENUE_SERIES = {
  daily: [
    { label: 'Mon', value: 48000 },
    { label: 'Tue', value: 62000 },
    { label: 'Wed', value: 55000 },
    { label: 'Thu', value: 78000 },
    { label: 'Fri', value: 84000 },
    { label: 'Sat', value: 96000 },
    { label: 'Sun', value: 71000 },
  ],
  monthly: [
    { label: 'Jul', value: 320000 },
    { label: 'Aug', value: 410000 },
    { label: 'Sep', value: 390000 },
    { label: 'Oct', value: 520000 },
    { label: 'Nov', value: 610000 },
    { label: 'Dec', value: 740000 },
  ],
  yearly: [
    { label: '2022', value: 1850000 },
    { label: '2023', value: 2640000 },
    { label: '2024', value: 3420000 },
    { label: '2025', value: 4180000 },
    { label: '2026', value: 4920000 },
  ],
};

export interface StudentRecord {
  id: string;
  name: string;
  email: string;
  mobile: string;
  enrolledCourses: number;
  registeredAt: string;
  status: 'Active' | 'Inactive';
}

export const MOCK_STUDENTS: StudentRecord[] = [
  { id: 'STU-1001', name: 'Aarav Sharma', email: 'aarav.s@lms.test', mobile: '+91 98765 43210', enrolledCourses: 3, registeredAt: '2026-11-12', status: 'Active' },
  { id: 'STU-1002', name: 'Priya Verma', email: 'priya.v@lms.test', mobile: '+91 98765 43211', enrolledCourses: 2, registeredAt: '2026-11-18', status: 'Active' },
  { id: 'STU-1003', name: 'Rohan Mehta', email: 'rohan.m@lms.test', mobile: '+91 98765 43212', enrolledCourses: 1, registeredAt: '2026-11-25', status: 'Inactive' },
  { id: 'STU-1004', name: 'Ananya Iyer', email: 'ananya.i@lms.test', mobile: '+91 98765 43213', enrolledCourses: 4, registeredAt: '2026-12-01', status: 'Active' },
  { id: 'STU-1005', name: 'Kabir Khan', email: 'kabir.k@lms.test', mobile: '+91 98765 43214', enrolledCourses: 2, registeredAt: '2026-12-05', status: 'Active' },
  { id: 'STU-1006', name: 'Sneha Patel', email: 'sneha.p@lms.test', mobile: '+91 98765 43215', enrolledCourses: 1, registeredAt: '2026-12-09', status: 'Active' },
];

export interface TeacherRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  assignedCourses: number;
  totalStudents: number;
  status: 'Active' | 'On Leave';
}

export const MOCK_TEACHERS: TeacherRecord[] = [
  { id: 'TCH-201', name: 'Rahul Verma', email: 'rahul.v@lms.test', phone: '+91 98111 22334', assignedCourses: 4, totalStudents: 3420, status: 'Active' },
  { id: 'TCH-202', name: 'Dr. Priya Nair', email: 'priya.n@lms.test', phone: '+91 98111 22335', assignedCourses: 3, totalStudents: 2180, status: 'Active' },
  { id: 'TCH-203', name: 'Amitabh Singh', email: 'amitabh.s@lms.test', phone: '+91 98111 22336', assignedCourses: 5, totalStudents: 4890, status: 'Active' },
  { id: 'TCH-204', name: 'Neha Kapoor', email: 'neha.k@lms.test', phone: '+91 98111 22337', assignedCourses: 2, totalStudents: 1120, status: 'On Leave' },
];

export interface CoursePerfRecord {
  id: string;
  name: string;
  teacher: string;
  students: number;
  enrollments: number;
  revenue: string;
  status: 'Published' | 'Draft';
}

export const MOCK_COURSE_PERF: CoursePerfRecord[] = [
  { id: 'CRS-01', name: 'Full Stack Web Development (Next.js + NestJS)', teacher: 'Rahul Verma', students: 1840, enrollments: 1920, revenue: '₹18.4L', status: 'Published' },
  { id: 'CRS-02', name: 'Python & Data Science Bootcamp', teacher: 'Dr. Priya Nair', students: 1290, enrollments: 1350, revenue: '₹11.2L', status: 'Published' },
  { id: 'CRS-03', name: 'Free Foundation & Aptitude Course', teacher: 'Amitabh Singh', students: 4520, enrollments: 4520, revenue: '₹0', status: 'Published' },
  { id: 'CRS-04', name: 'System Design & Microservices', teacher: 'Rahul Verma', students: 420, enrollments: 435, revenue: '₹6.8L', status: 'Draft' },
];

export const MOCK_ENROLLMENTS = [
  { id: 'ENR-901', student: 'Aarav Sharma', course: 'Full Stack Web Development', date: '14 Dec 2026', status: 'Paid', amount: '₹4,999' },
  { id: 'ENR-902', student: 'Priya Verma', course: 'Python & Data Science Bootcamp', date: '14 Dec 2026', status: 'Paid', amount: '₹2,999' },
  { id: 'ENR-903', student: 'Ananya Iyer', course: 'Free Foundation & Aptitude', date: '13 Dec 2026', status: 'Free', amount: '₹0' },
  { id: 'ENR-904', student: 'Kabir Khan', course: 'Full Stack Web Development', date: '13 Dec 2026', status: 'Pending', amount: '₹4,999' },
];

export const MOCK_TRANSACTIONS = [
  { id: 'TXN-88412', student: 'Aarav Sharma', course: 'Full Stack Web Development', method: 'Razorpay UPI', amount: '₹4,999', date: '14 Dec 2026', status: 'Success' },
  { id: 'TXN-88411', student: 'Priya Verma', course: 'Python & Data Science', method: 'Credit Card', amount: '₹2,999', date: '14 Dec 2026', status: 'Success' },
  { id: 'TXN-88410', student: 'Rohan Mehta', course: 'Full Stack Web Development', method: 'NetBanking', amount: '₹4,999', date: '13 Dec 2026', status: 'Failed' },
  { id: 'TXN-88409', student: 'Sneha Patel', course: 'Python & Data Science', method: 'UPI', amount: '₹2,999', date: '12 Dec 2026', status: 'Success' },
];

export const MOCK_UPCOMING_CLASSES = [
  { id: 'LC-01', title: 'Next.js App Router & Server Actions', teacher: 'Rahul Verma', batch: 'FS-Batch-A', date: '14 Dec 2026', time: '06:00 PM', students: 340, status: 'Live' },
  { id: 'LC-02', title: 'Exploratory Data Analysis with Pandas', teacher: 'Dr. Priya Nair', batch: 'DS-Batch-B', date: '14 Dec 2026', time: '08:00 PM', students: 215, status: 'Scheduled' },
  { id: 'LC-03', title: 'Number System & Remainder Theorem', teacher: 'Amitabh Singh', batch: 'Foundation-01', date: '15 Dec 2026', time: '10:00 AM', students: 680, status: 'Scheduled' },
];

export const MOCK_ACTIVITIES = [
  { id: 1, title: 'New student registration', desc: 'Sneha Patel registered via web portal', time: '10 mins ago', type: 'student' },
  { id: 2, title: 'Payment received', desc: '₹4,999 received from Aarav Sharma (UPI)', time: '25 mins ago', type: 'payment' },
  { id: 3, title: 'Live class scheduled', desc: 'Rahul Verma scheduled Next.js Deep Dive', time: '1 hour ago', type: 'live' },
  { id: 4, title: 'New test published', desc: 'JavaScript & TypeScript Basics Test', time: '3 hours ago', type: 'test' },
  { id: 5, title: 'Teacher added', desc: 'Neha Kapoor joined Quantitative Aptitude faculty', time: 'Yesterday', type: 'teacher' },
];
