// Types mirror the backend API (which serializes in camelCase).

export type PostCategory =
  | "jobs" | "internships" | "accommodation" | "visa_psw"
  | "university_life" | "events" | "tech" | "collaboration" | "success_stories";

export type UserType = "student" | "graduate" | "professional" | "job_seeker" | "recruiter" | "creator" | "newcomer";
export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  coverImageUrl?: string;
  userType?: UserType;
  isVerified?: boolean;
  company?: string;
  jobTitle?: string;
  university?: string;
  course?: string;
  studyLevel?: string;
  graduationDate?: string;
  intakeYear?: string;
  yearsExperience?: string;
  industry?: string;
  hiringFor?: string;
  openToNetworking?: boolean;
  openToReferrals?: boolean;
  openToMentoring?: boolean;
  targetRole?: string;
  experienceLevel?: string;
  jobType?: string;
  cvUploaded?: boolean;
  companyWebsite?: string;
  contentNiche?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  creatorTopics?: string[];
  destinationCity?: string;
  arrivalDate?: string;
  newcomerNeeds?: string[];
  bio?: string;
  city?: string;
  skills: string[];
  interests: string[];
  lookingFor?: string[];
  badge?: "student" | "alumni" | "recruiter";
  isFollowing?: boolean;
  hasRequested?: boolean;
  isPrivate?: boolean;
  postsCount?: number;
  allowMessagesFrom?: "everyone" | "followers" | "connections" | "no_one";
  allowStorySharing?: boolean;
  allowPostReshare?: boolean;
  followersCount: number;
  followingCount: number;
  isOnboarded: boolean;
}

export interface PostAuthor {
  id: string;
  fullName: string;
  avatarUrl?: string;
  university?: string;
  badge?: "student" | "alumni" | "recruiter";
}

export interface Comment {
  id: string;
  author: PostAuthor;
  body: string;
  createdAt: string;
}

export interface Post {
  id: string;
  author: PostAuthor;
  body: string;
  imageUrl?: string;
  category: PostCategory;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  isLiked: boolean;
  isSaved: boolean;
  resharesCount?: number;
  visibility?: "public" | "followers_only" | "community_only" | "private";
  allowReshare?: boolean;
  allowShareToStory?: boolean;
  comments?: Comment[];
  createdAt: string;
}

export interface AuthTokens { access: string; refresh: string; }

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const CATEGORY_LABELS: Record<PostCategory, string> = {
  jobs: "Jobs",
  internships: "Internships",
  accommodation: "Accommodation",
  visa_psw: "Visa & PSW",
  university_life: "University life",
  events: "Events",
  tech: "Tech",
  collaboration: "Collaboration",
  success_stories: "Success stories",
};

export interface Story {
  id: string;
  author: { id: string; fullName: string; avatarUrl?: string };
  imageUrl: string;
  caption?: string;
  visibility?: "public" | "followers" | "community" | "private";
  likesCount?: number;
  isLiked?: boolean;
  viewsCount?: number;
  createdAt: string;
  expiresAt: string;
}
