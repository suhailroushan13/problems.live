/**
 * Importing this barrel guarantees every schema is registered with Mongoose
 * before any `populate()` call needs it.
 *
 * Models are wrapped with `requestScopedModel`: a no-op everywhere except
 * Cloudflare Workers, where each request needs its own connection (see
 * `@/lib/db/request-scope`).
 */
import { requestScopedModel } from "../lib/db/request-scope";
import { User as UserModel } from "./User";
import { Category as CategoryModel } from "./Category";
import { Problem as ProblemModel } from "./Problem";
import { Solution as SolutionModel } from "./Solution";
import { Comment as CommentModel } from "./Comment";
import {
  ProblemValidation as ProblemValidationModel,
  SolutionVote as SolutionVoteModel,
  CommentVote as CommentVoteModel,
  CommentAward as CommentAwardModel,
} from "./Vote";
import { Report as ReportModel } from "./Report";
import { Notification as NotificationModel } from "./Notification";
import { Setting as SettingModel } from "./Setting";
import { RateLimit as RateLimitModel } from "./RateLimit";
import { AuditLog as AuditLogModel } from "./AuditLog";
import { SiteVisit as SiteVisitModel } from "./SiteVisit";
import { ProblemClick as ProblemClickModel } from "./ProblemClick";
import { ProblemBookmark as ProblemBookmarkModel } from "./ProblemBookmark";
import { Passkey as PasskeyModel } from "./Passkey";
import { EmailLog as EmailLogModel } from "./EmailLog";
import { Invite as InviteModel } from "./Invite";
import { WaitlistSignup as WaitlistSignupModel } from "./WaitlistSignup";

export type { IUser } from "./User";
export type { ICategory } from "./Category";
export {
  computeHotScore,
  problemSignal,
  type IProblem,
  type PostImage,
  type ProblemLocation,
  type ModerationMeta,
} from "./Problem";
export type { ISolution } from "./Solution";
export type { IComment } from "./Comment";
export type {
  IProblemValidation,
  ISolutionVote,
  ICommentVote,
  ICommentAward,
  VoteDirection,
} from "./Vote";
export type { IReport, ReportTargetType, ReportStatus } from "./Report";
export type { INotification } from "./Notification";
export type { ISetting } from "./Setting";
export type { IRateLimit } from "./RateLimit";
export type { IAuditLog } from "./AuditLog";
export type { ISiteVisit } from "./SiteVisit";
export type { IProblemClick } from "./ProblemClick";
export type { IProblemBookmark } from "./ProblemBookmark";
export type { IPasskey } from "./Passkey";
export type { IEmailLog } from "./EmailLog";
export type { IInvite } from "./Invite";
export type { IWaitlistSignup, WaitlistSignupStatus } from "./WaitlistSignup";

export const User = requestScopedModel(UserModel);
export const Category = requestScopedModel(CategoryModel);
export const Problem = requestScopedModel(ProblemModel);
export const Solution = requestScopedModel(SolutionModel);
export const Comment = requestScopedModel(CommentModel);
export const ProblemValidation = requestScopedModel(ProblemValidationModel);
export const SolutionVote = requestScopedModel(SolutionVoteModel);
export const CommentVote = requestScopedModel(CommentVoteModel);
export const CommentAward = requestScopedModel(CommentAwardModel);
export const Report = requestScopedModel(ReportModel);
export const Notification = requestScopedModel(NotificationModel);
export const Setting = requestScopedModel(SettingModel);
export const RateLimit = requestScopedModel(RateLimitModel);
export const AuditLog = requestScopedModel(AuditLogModel);
export const SiteVisit = requestScopedModel(SiteVisitModel);
export const ProblemClick = requestScopedModel(ProblemClickModel);
export const ProblemBookmark = requestScopedModel(ProblemBookmarkModel);
export const Passkey = requestScopedModel(PasskeyModel);
export const EmailLog = requestScopedModel(EmailLogModel);
export const Invite = requestScopedModel(InviteModel);
export const WaitlistSignup = requestScopedModel(WaitlistSignupModel);
