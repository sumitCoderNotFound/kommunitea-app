import { api, saveTokens } from "./client";
import type { AuthTokens, User, Post, Paginated, PostCategory, Comment } from "../types";
export const authApi = {
  async login(email: string, password: string) {
    const { data } = await api.post<AuthTokens>("/auth/login/", { email, password });
    await saveTokens(data.access, data.refresh);
    return data;
  },
  async register(payload: { fullName: string; email: string; password: string }) {
    const { data } = await api.post<User>("/auth/register/", payload);
    return data;
  },
  async me() {
    const { data } = await api.get<User>("/auth/me/");
    return data;
  },
};

export interface PostFilters { category?: PostCategory; search?: string; page?: number; mine?: boolean; author?: string; }

export const postsApi = {
  async list(filters: PostFilters = {}) {
    const { data } = await api.get<Paginated<Post>>("/posts/", { params: filters });
    return data;
  },
  async getById(id: string) {
    const { data } = await api.get<Post>(`/posts/${id}/`);
    return data;
  },
  // Image upload uses multipart/form-data. On RN, the file is { uri, name, type }.
  async create(payload: {
    body: string;
    category: PostCategory;
    image?: { uri: string; name: string; type: string } | null;
  }) {
    const form = new FormData();
    form.append("body", payload.body);
    form.append("category", payload.category);
    if (payload.image) {
      // RN FormData accepts this shape for file uploads.
      form.append("image", payload.image as unknown as Blob);
    }
    const { data } = await api.post<Post>("/posts/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  async toggleLike(id: string) {
    const { data } = await api.post<Post>(`/posts/${id}/like/`);
    return data;
  },
  async comment(id: string, body: string) {
    const { data } = await api.post<Comment>(`/posts/${id}/comments/`, { body });
    return data;
  },
  async reshare(id: string, commentText?: string) {
    const { data } = await api.post<Post>(`/posts/${id}/reshare/`, { commentText: commentText ?? "" });
    return data;
  },
  async reshares(userId: string) {
    const { data } = await api.get<Post[]>("/posts/reshares/", { params: { user: userId } });
    return data;
  },
};

// --- Profiles / Explore ---
export const accountApi = {
  async myData() {
    const { data } = await api.get("/auth/my-data/");
    return data;
  },
  async deleteAccount() {
    await api.delete("/auth/delete-account/");
  },
};

export const profilesApi = {
  async list(params: { search?: string; page?: number } = {}) {
    const { data } = await api.get<Paginated<User>>("/profiles/", { params });
    return data;
  },
  async getById(id: string) {
    const { data } = await api.get<User>(`/profiles/${id}/`);
    return data;
  },
  async follow(id: string) {
    const { data } = await api.post(`/profiles/${id}/follow/`);
    return data;
  },
  async unfollow(id: string) {
    await api.post(`/profiles/${id}/unfollow/`);
  },
  async followers(id: string, search?: string) {
    const { data } = await api.get<User[]>(`/profiles/${id}/followers/`, { params: search ? { search } : {} });
    return data;
  },
  async following(id: string, search?: string) {
    const { data } = await api.get<User[]>(`/profiles/${id}/following/`, { params: search ? { search } : {} });
    return data;
  },
  async updateMe(payload: Partial<User>) {
    const { data } = await api.patch<User>("/profiles/me/", payload);
    return data;
  },
  async uploadAvatar(image: { uri: string; name: string; type: string }) {
    const form = new FormData();
    form.append("avatar", image as unknown as Blob);
    const { data } = await api.patch<User>("/profiles/me/avatar/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  async uploadCover(image: { uri: string; name: string; type: string }) {
    const form = new FormData();
    form.append("cover_image", image as unknown as Blob);
    const { data } = await api.patch<User>("/profiles/me/cover/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  async analytics() {
    const { data } = await api.get<CareerAnalytics>("/profiles/me/analytics/");
    return data;
  },
  async activeNearby() {
    const { data } = await api.get<ActiveNearby>("/profiles/me/active-nearby/");
    return data;
  },
  async achievements() {
    const { data } = await api.get<{ achievements: Achievement[]; earnedCount: number; total: number }>("/profiles/me/achievements/");
    return data;
  },
  async replies() {
    const { data } = await api.get<ReplyItem[]>("/profiles/me/replies/");
    return data;
  },
};

// --- Notifications ---
export interface AppNotification {
  id: string;
  actor: { id: string; fullName: string; avatarUrl?: string };
  verb: "like" | "comment" | "follow" | "request" | "message" | "follow_accepted" | "story_like" | "story_reply" | "story_share" | "streak" | "message_reaction" | "view_once_opened";
  verbDisplay: string;
  text: string;
  postId: number | null;
  // optional navigation targets (backward compatible — may be absent on old notifications)
  conversationId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  storyId?: string | null;
  userId?: string | null;
  jobId?: string | null;
  eventId?: string | null;
  referralId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const notificationsApi = {
  async list() {
    const { data } = await api.get<{ results: AppNotification[] }>("/notifications/");
    return data.results ?? (data as unknown as AppNotification[]);
  },
  async unreadCount() {
    const { data } = await api.get<{ count: number }>("/notifications/unread-count/");
    return data.count;
  },
  async readAll() {
    await api.post("/notifications/read-all/");
  },
  async markRead(id: string) {
    // Single mark-read; if the endpoint isn't deployed yet, fail quietly so the app never crashes.
    try {
      await api.post(`/notifications/${id}/read/`);
    } catch {
      // no-op fallback
    }
  },
};

// --- Messaging (used in the next stage) ---
export type MessageKind = "text" | "image" | "gif" | "doodle" | "view_once" | "document" | "location";
export interface MessageReaction { emoji: string; count: number; mine: boolean; }
export interface ChatMessage {
  id: string;
  sender: { id: string; fullName: string; avatarUrl?: string; isOnline?: boolean } | null;
  body: string;
  kind?: MessageKind;
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  gifUrl?: string;
  lat?: number | null;
  lng?: number | null;
  viewed?: boolean;
  reactions?: MessageReaction[];
  isAi?: boolean;
  isRead: boolean;
  createdAt: string;
}
export type ConversationKind = "direct" | "group" | "community" | "broadcast" | "ai";
export interface Conversation {
  id: string;
  kind: ConversationKind;
  title?: string;
  displayTitle?: string;
  imageUrl?: string;
  participantCount?: number;
  otherUser: { id: string; fullName: string; avatarUrl?: string; university?: string; isOnline?: boolean } | null;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  updatedAt: string;
  isRequest?: boolean;
}

export const messagesApi = {
  async conversations(params: { kind?: string; requests?: boolean } = {}) {
    const q: Record<string, string> = {};
    if (params.kind) q.kind = params.kind;
    if (params.requests) q.requests = "true";
    const { data } = await api.get<{ results: Conversation[] }>("/conversations/", { params: q });
    return data.results ?? (data as unknown as Conversation[]);
  },
  async start(userId: string) {
    const { data } = await api.post<Conversation>("/conversations/", { userId });
    return data;
  },
  async createGroup(payload: { title: string; participantIds: string[]; kind?: "group" | "community" | "broadcast" }) {
    const { data } = await api.post<Conversation>("/conversations/group/", payload);
    return data;
  },
  async aiAssistant() {
    const { data } = await api.get<Conversation>("/conversations/ai/");
    return data;
  },
  async accept(conversationId: string) {
    await api.post(`/conversations/${conversationId}/accept/`);
  },
  async decline(conversationId: string) {
    await api.post(`/conversations/${conversationId}/decline/`);
  },
  async counts() {
    const { data } = await api.get<{ requestCount: number; unreadTotal: number }>("/conversations/counts/");
    return data;
  },
  async messages(conversationId: string) {
    const { data } = await api.get<ChatMessage[]>(`/conversations/${conversationId}/messages/`);
    return data;
  },
  async send(conversationId: string, body: string) {
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/`, { body });
    return data;
  },
  async sendImage(conversationId: string, image: { uri: string; name: string; type: string }, opts: { viewOnce?: boolean; doodle?: boolean } = {}) {
    const form = new FormData();
    form.append("image", image as unknown as Blob);
    if (opts.viewOnce) { form.append("viewOnce", "true"); form.append("kind", "view_once"); }
    else if (opts.doodle) form.append("kind", "doodle");
    else form.append("kind", "image");
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/`, form, { headers: { "Content-Type": "multipart/form-data" } });
    return data;
  },
  async sendGif(conversationId: string, gifUrl: string) {
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/`, { kind: "gif", gifUrl });
    return data;
  },
  async sendDocument(conversationId: string, file: { uri: string; name: string; type: string }) {
    const form = new FormData();
    form.append("file", file as unknown as Blob);
    form.append("kind", "document");
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/`, form, { headers: { "Content-Type": "multipart/form-data" } });
    return data;
  },
  async sendLocation(conversationId: string, lat: number, lng: number, label: string) {
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/`, { kind: "location", lat, lng, body: label });
    return data;
  },
  async openViewOnce(conversationId: string, messageId: string) {
    const { data } = await api.post<{ viewed: boolean; imageUrl: string }>(`/conversations/${conversationId}/messages/${messageId}/open/`);
    return data;
  },
  async react(conversationId: string, messageId: string, emoji: string) {
    const { data } = await api.post<ChatMessage>(`/conversations/${conversationId}/messages/${messageId}/react/`, { emoji });
    return data;
  },
};

// --- Giphy GIF search (key from EXPO_PUBLIC_GIPHY_API_KEY) ---
export interface Gif { id: string; preview: string; full: string; }
const GIPHY_KEY = process.env.EXPO_PUBLIC_GIPHY_API_KEY ?? "";
export const giphyApi = {
  enabled: () => GIPHY_KEY.length > 0,
  async search(query: string): Promise<Gif[]> {
    if (!GIPHY_KEY) return [];
    const url = query.trim()
      ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(query)}&limit=24&rating=pg`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=24&rating=pg`;
    const res = await fetch(url);
    const json = await res.json();
    return (json.data ?? []).map((g: any) => ({
      id: g.id,
      preview: g.images?.fixed_width_small?.url ?? g.images?.fixed_width?.url,
      full: g.images?.downsized_medium?.url ?? g.images?.original?.url,
    }));
  },
};

// --- Scheduler (Career & Life OS) ---
export type TaskCategory =
  | "interview" | "job_deadline" | "accommodation" | "visa" | "university"
  | "projects" | "networking" | "career_fair" | "community_event"
  | "personal_goal" | "certification" | "referral_followup" | "other";

export interface Task {
  id: string;
  title: string;
  notes?: string;
  category: TaskCategory;
  priority: "high" | "medium" | "low";
  dueAt: string | null;
  completed: boolean;
  completedAt: string | null;
  source: string;
  createdAt: string;
}
export interface WeeklyGoal {
  id: string; title: string; target: number; progress: number; done: boolean; weekStart: string;
  kind?: "jobs" | "networking" | "custom"; status?: "active" | "completed" | "archived"; applicationsCount?: number;
}
export type ApplicationStatus = "saved" | "applied" | "response" | "interview" | "rejected" | "offer" | "follow_up";
export interface JobApplication {
  id: string;
  goal?: string | null;
  company: string;
  roleTitle?: string;
  jobLink?: string;
  source?: string;
  status: ApplicationStatus;
  appliedDate?: string | null;
  followUpDate?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
export interface Opportunity {
  id: string; kind: "opportunity" | "event"; title: string; org?: string; location?: string; deadline: string | null;
}
export interface FocusItem { icon: string; text: string; }
export interface ConsistencyDay { date: string; count: number; }
export interface Overview {
  greetingStats: { tasksRemaining: number; interviewsToday: number; opportunitiesExpiring: number };
  todayFocus: FocusItem[];
  consistency?: ConsistencyDay[];
  streak: number;
  longestStreak: number;
  tasksThisMonth: number;
}

type Rows<T> = { results: T[] } | T[];
const rows = <T,>(d: Rows<T>): T[] => (Array.isArray(d) ? d : d.results);

export const schedulerApi = {
  async tasks() {
    const { data } = await api.get<Rows<Task>>("/scheduler/tasks/");
    return rows(data);
  },
  async createTask(payload: Partial<Task>) {
    const { data } = await api.post<Task>("/scheduler/tasks/", payload);
    return data;
  },
  async updateTask(id: string, payload: Partial<Task>) {
    const { data } = await api.patch<Task>(`/scheduler/tasks/${id}/`, payload);
    return data;
  },
  async deleteTask(id: string) {
    await api.delete(`/scheduler/tasks/${id}/`);
  },
  async goals() {
    const { data } = await api.get<Rows<WeeklyGoal>>("/scheduler/goals/");
    return rows(data);
  },
  async createGoal(payload: { title: string; target: number; kind?: string }) {
    const { data } = await api.post<WeeklyGoal>("/scheduler/goals/", payload);
    return data;
  },
  async incrementGoal(id: string) {
    const { data } = await api.post<WeeklyGoal>(`/scheduler/goals/${id}/increment/`);
    return data;
  },
  async updateGoal(id: string, payload: Partial<WeeklyGoal>) {
    const { data } = await api.patch<WeeklyGoal>(`/scheduler/goals/${id}/`, payload);
    return data;
  },
  async applications(params: { status?: string; goal?: string } = {}) {
    const { data } = await api.get<Rows<JobApplication>>("/scheduler/applications/", { params });
    return rows(data);
  },
  async createApplication(payload: Partial<JobApplication>) {
    const { data } = await api.post<JobApplication>("/scheduler/applications/", payload);
    return data;
  },
  async setApplicationStatus(id: string, status: ApplicationStatus) {
    const { data } = await api.post<JobApplication>(`/scheduler/applications/${id}/status/`, { status });
    return data;
  },
  async updateApplication(id: string, payload: Partial<JobApplication>) {
    const { data } = await api.patch<JobApplication>(`/scheduler/applications/${id}/`, payload);
    return data;
  },
  async deleteApplication(id: string) {
    await api.delete(`/scheduler/applications/${id}/`);
  },
  async opportunities(kind?: "opportunity" | "event") {
    const { data } = await api.get<Opportunity[]>("/scheduler/opportunities/", { params: kind ? { kind } : {} });
    return data;
  },
  async addOpportunityToScheduler(opportunityId: string) {
    const { data } = await api.post<Task>("/scheduler/opportunities/", { opportunityId });
    return data;
  },
  async overview() {
    const { data } = await api.get<Overview>("/scheduler/overview/");
    return data;
  },
};

export function suggestCategory(title: string): TaskCategory {
  const t = title.toLowerCase();
  if (t.includes("interview")) return "interview";
  if (t.includes("deadline")) return "job_deadline";
  if (t.includes("rent") || t.includes("accommodation") || t.includes("flat") || t.includes("house")) return "accommodation";
  if (t.includes("visa") || t.includes("psw") || t.includes("brp")) return "visa";
  if (t.includes("assignment") || t.includes("exam") || t.includes("coursework") || t.includes("lecture")) return "university";
  if (t.includes("network")) return "networking";
  if (t.includes("fair")) return "career_fair";
  if (t.includes("meetup") || t.includes("event") || t.includes("workshop")) return "community_event";
  if (t.includes("project") || t.includes("portfolio") || t.includes("hackathon")) return "projects";
  if (t.includes("cert") || t.includes("course")) return "certification";
  if (t.includes("referral") || t.includes("follow up") || t.includes("follow-up")) return "referral_followup";
  return "other";
}

export const CATEGORY_LABEL: Record<TaskCategory, string> = {
  interview: "Interview", job_deadline: "Job Deadline", accommodation: "Accommodation",
  visa: "Visa", university: "University", projects: "Projects", networking: "Networking",
  career_fair: "Career Fair", community_event: "Community Event", personal_goal: "Personal Goal",
  certification: "Certification", referral_followup: "Referral Follow-up", other: "Other",
};
export const CATEGORY_COLOR: Record<TaskCategory, string> = {
  interview: "#8B5CF6", job_deadline: "#FF6B6B", accommodation: "#F59E0B", visa: "#F43F5E",
  university: "#0EA5E9", projects: "#10B981", networking: "#D946EF", career_fair: "#6366F1",
  community_event: "#14B8A6", personal_goal: "#A855F7", certification: "#EAB308",
  referral_followup: "#EC4899", other: "#6B7280",
};

// --- Stories ---
import type { Story } from "../types";
export type StoryVisibility = "public" | "followers" | "community" | "private";
export const storiesApi = {
  async list() {
    const { data } = await api.get<Paginated<Story>>("/stories/");
    return data;
  },
  async create(payload: { image: { uri: string; name: string; type: string }; caption?: string; visibility?: StoryVisibility }) {
    const form = new FormData();
    form.append("image", payload.image as unknown as Blob);
    if (payload.caption) form.append("caption", payload.caption);
    form.append("visibility", payload.visibility ?? "public");
    const { data } = await api.post<Story>("/stories/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  async like(id: string) {
    const { data } = await api.post<{ liked: boolean; likesCount: number }>(`/stories/${id}/like/`);
    return data;
  },
  async view(id: string) {
    const { data } = await api.post<{ viewsCount: number }>(`/stories/${id}/view/`);
    return data;
  },
  async reply(id: string, body: string) {
    const { data } = await api.post<{ detail: string; conversationId: string }>(`/stories/${id}/reply/`, { body });
    return data;
  },
  async share(id: string, userIds: string[]) {
    const { data } = await api.post<{ detail: string; shared: number }>(`/stories/${id}/share/`, { userIds });
    return data;
  },
};

// --- Profile extras: analytics, achievements, communities, projects ---
export interface CareerAnalytics {
  applications: number; interviews: number; referrals: number;
  networking: number; completedTasks: number; careerScore: number;
}
export interface ActiveNearby {
  count: number;
  scope: "university" | "city" | "everyone";
  where: string;
  users: { id: string; fullName: string; avatarUrl?: string; university?: string }[];
}
export interface Achievement {
  key: string; title: string; icon: string; desc: string;
  earned: boolean; progress: number; target: number;
}
export interface ReplyItem { id: number; body: string; postId: number; createdAt: string; }
export interface Community {
  id: number; name: string; description: string; category: string;
  imageUrl: string; membersCount: number; isMember: boolean; createdAt: string;
}
export type ProjectCategory = "web_app" | "mobile_app" | "ai_ml" | "backend" | "frontend" | "full_stack" | "ui_ux" | "startup_idea" | "university_project" | "open_source" | "other";
export type ProjectStatus = "idea" | "in_progress" | "completed" | "looking_for_team" | "open_to_collab";
export type ProjectVisibility = "public" | "followers" | "community" | "private";
export interface ProjectLink { type: string; label?: string; url: string; }
export interface Project {
  id: number;
  title: string;
  tagline?: string;
  description: string;
  category: ProjectCategory;
  status: ProjectStatus;
  coverImageUrl?: string;
  screenshotUrls?: string[];
  demoVideo?: string;
  techStack: string[];
  links: ProjectLink[];
  lookingForCollaborators: boolean;
  rolesNeeded: string[];
  visibility: ProjectVisibility;
  isOwner?: boolean;
  createdAt: string;
}
export interface CreateProjectPayload {
  title: string; tagline?: string; description?: string;
  category?: ProjectCategory; status?: ProjectStatus;
  demoVideo?: string; techStack?: string[]; links?: ProjectLink[];
  lookingForCollaborators?: boolean; rolesNeeded?: string[]; visibility?: ProjectVisibility;
}
export const projectsApi = {
  async list(userId?: string) {
    const { data } = await api.get<Paginated<Project>>("/projects/", { params: userId ? { user: userId } : {} });
    return data.results ?? (data as unknown as Project[]);
  },
  async create(payload: CreateProjectPayload) {
    const { data } = await api.post<Project>("/projects/", payload);
    return data;
  },
  async update(id: number, payload: Partial<CreateProjectPayload>) {
    const { data } = await api.patch<Project>(`/projects/${id}/`, payload);
    return data;
  },
  // Upload cover and/or screenshots via multipart PATCH (backend reads FILES.getlist("screenshots")).
  async uploadMedia(id: number, media: { cover?: { uri: string; name: string; type: string }; screenshots?: { uri: string; name: string; type: string }[] }) {
    const form = new FormData();
    if (media.cover) form.append("coverImage", media.cover as any);
    (media.screenshots ?? []).forEach((s) => form.append("screenshots", s as any));
    const { data } = await api.patch<Project>(`/projects/${id}/`, form, { headers: { "Content-Type": "multipart/form-data" } });
    return data;
  },
  async remove(id: number) {
    await api.delete(`/projects/${id}/`);
  },
};
export const communitiesApi = {
  async list(params: { mine?: boolean; category?: string; search?: string } = {}) {
    const q: Record<string, string> = {};
    if (params.mine) q.mine = "true";
    if (params.category) q.category = params.category;
    if (params.search) q.search = params.search;
    const { data } = await api.get<Paginated<Community>>("/communities/", { params: q });
    return data.results ?? (data as unknown as Community[]);
  },
  async suggestions() {
    const { data } = await api.get<Community[]>("/communities/suggestions/");
    return data;
  },
  async create(payload: { name: string; description?: string; category?: string }) {
    const { data } = await api.post<Community>("/communities/", payload);
    return data;
  },
  async join(id: number) {
    const { data } = await api.post<{ isMember: boolean; membersCount: number }>(`/communities/${id}/join/`);
    return data;
  },
  async leave(id: number) {
    const { data } = await api.post<{ isMember: boolean; membersCount: number }>(`/communities/${id}/leave/`);
    return data;
  },
};
export const projectsApiLegacyRemoved = true;

// --- Jobs / Referrals ---
export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType: string;
  visaSponsorship: boolean;
  description?: string;
  applyUrl: string;
  postedBy?: string;
  isActive: boolean;
  createdAt: string;
}

// --- Streak (per-user, permanent, synced) ---
export type StreakActivity =
  | "app_open" | "post_created" | "comment_created" | "like_created" | "message_sent"
  | "task_completed" | "profile_updated" | "community_joined" | "project_added" | "job_saved" | "follow_created";
export interface StreakDay { date: string; count: number; }
export interface Streak {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate?: string | null;
  hasCheckedInToday: boolean;
  activitiesToday: number;
  weekActivity: boolean[];     // Mon..Sun
  history: StreakDay[];        // last 90 days
}
export const streakApi = {
  async get() {
    const { data } = await api.get<Streak>("/streak/");
    return data;
  },
  async touch(activityType: StreakActivity = "app_open") {
    // Records a meaningful activity; idempotent within a day (backend enforces it).
    const { data } = await api.post<Streak>("/streak/touch/", { activityType });
    return data;
  },
};

export const jobsApi = {
  async list() {
    const { data } = await api.get<Paginated<Job>>("/jobs/");
    return data.results ?? (data as unknown as Job[]);
  },
};
