export type Role = 'CITIZEN' | 'OFFICER' | 'ADMIN' | 'SUPER_ADMIN';
export type ReportStatus = 'BARU' | 'DIVERIFIKASI' | 'DIPROSES' | 'SELESAI' | 'DITOLAK';
export type Urgency = 'RENDAH' | 'SEDANG' | 'TINGGI' | 'KRITIS';
export type AiStatus = 'PENDING' | 'SUCCESS' | 'LOW_CONFIDENCE' | 'NOT_A_PROBLEM' | 'FAILED';

export interface User {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: Role;
  departmentId: number | null;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  icon: string | null;
  departmentId: number | null;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface RegionStats {
  total: number;
  incoming: number;
  inProgress: number;
  completed: number;
}

export interface ReportPhoto {
  id: string;
  url: string;
  kind: 'REPORT' | 'PROOF';
  sortOrder: number;
}

export interface StatusLogItem {
  id: string;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus;
  note: string | null;
  createdAt: string;
  actor: {
    name: string;
    role: Role;
  } | null;
}

export interface ReportItem {
  id: string;
  ticketCode: string;
  title: string;
  description: string | null;
  latitude: number;
  longitude: number;
  address: string | null;
  district: string | null;
  village: string | null;
  urgency: Urgency;
  status: ReportStatus;
  rejectReason?: string | null;
  slaDueAt?: string | null;
  resolvedAt?: string | null;
  isAnonymous: boolean;
  supportCount: number;
  hasSupported?: boolean;
  createdAt: string;
  category: { id: number; slug: string; name: string; icon: string | null };
  department: { id: number; code: string; name: string } | null;
  assignee?: { id: string; name: string } | null;
  reporter?: { name: string; avatarUrl: string | null };
  photos: ReportPhoto[];
  statusLogs?: StatusLogItem[];
}

export interface CommentItem {
  id: string;
  body: string;
  createdAt: string;
  user: {
    name: string;
    avatarUrl: string | null;
    role: Role;
  };
}

export interface NotificationItem {
  id: string;
  reportId: string | null;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface AnalyzeResponse {
  draftId: string;
  ai: {
    status: AiStatus;
    isProblem: boolean;
    category: { id: number; slug: string; name: string };
    urgency: Urgency;
    confidence: number;
    reason: string;
    title: string;
    summary: string;
    department: { id: number; name: string } | null;
    needsManualCategory: boolean;
  };
}
