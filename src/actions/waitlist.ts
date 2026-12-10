"use server";

import { headers } from "next/headers";
import { DomainError, fail, isDuplicateKeyError, okVoid, toActionError } from "@/lib/action-helpers";
import { connectToDatabase } from "@/lib/db/mongoose";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { waitlistJoinSchema } from "@/lib/validation/schemas";
import { verifyRenderProof } from "@/lib/utils/waitlist-proof";
import { sendWaitlistSignupNotification } from "@/lib/services/email";
import { Invite, User, WaitlistSignup } from "@/models";
import type { ActionResult } from "@/types";

const JOINED_MESSAGE = "We’ll email you when an invite becomes available.";

/**
 * A successful signup is still retained when mail is temporarily unavailable,
 * but await delivery so the serverless request cannot finish before the
 * notification has had a chance to send.
 */
async function notifyWaitlistSignup(name: string, email: string): Promise<void> {
  try {
    await sendWaitlistSignupNotification({ name, email });
  } catch (error) {
    console.error("[waitlist] admin notification failed", error);
  }
}

/**
 * Public and unauthenticated — this is the whole point of the waitlist. It
 * only records a lead; it never grants access, so it needs no session.
 *
 * Bot resistance is layered, cheapest first:
 *  1. `hpCheck` is a honeypot and fails silently, so scripts cannot learn its
 *     presence. The signed render-proof fails loudly: returning success before
 *     a database write would leave a real person believing they had joined.
 *  2. Per-IP rate limit, checked only once the above pass, so a flood of bot
 *     traffic never touches the database or the limiter.
 */
export async function joinWaitlist(raw: unknown): Promise<ActionResult> {
  try {
    const input = waitlistJoinSchema.parse(raw);

    if (input.hpCheck.trim().length > 0) {
      return okVoid(JOINED_MESSAGE);
    }
    if (!verifyRenderProof(input.issuedAt, input.token)) {
      throw new DomainError("This form has expired. Refresh the page and try again.");
    }

    const headerList = await headers();
    const identifier = (headerList.get("cf-connecting-ip") ?? headerList.get("x-forwarded-for")?.split(",")[0]?.trim()) ?? "anonymous";

    try {
      await enforceRateLimit("waitlist:join", identifier);
      await connectToDatabase();
    } catch (error) {
      if (error instanceof RateLimitError) throw error;
      console.error("[waitlist] database or rate-limit infrastructure failed", error);
      return fail("We couldn’t join you to the waitlist right now. Please try again.");
    }

    let existingUser: unknown;
    let existingSignup: { status: "pending" | "approved" | "rejected" } | null;
    try {
      [existingUser, existingSignup] = await Promise.all([
        User.exists({ email: input.email }),
        WaitlistSignup.findOne({ email: input.email }).select("status").lean().exec(),
      ]);
    } catch (error) {
      console.error("[waitlist] lookup failed", error);
      return fail("We couldn’t join you to the waitlist right now. Please try again.");
    }
    if (existingUser) {
      throw new DomainError("You already have access to problems.live.");
    }
    if (existingSignup?.status === "pending") {
      return okVoid("Your access request is already pending.");
    }

    if (existingSignup?.status === "approved") {
      // "Approved" should mean a live, unclaimed Invite is on its way to
      // them (approveWaitlistSignup always creates one before marking the
      // signup approved). But that Invite can vanish later — bulk-cleared
      // via the admin "delete all invites" tool, most notably — leaving an
      // approved signup with nothing behind it. Fall through to reactivation
      // in that case instead of telling them to keep waiting forever.
      const hasLiveInvite = await Invite.exists({ email: input.email, status: "pending" });
      if (hasLiveInvite) {
        return okVoid("Your invitation is already being prepared. Please check your email soon.");
      }
    }

    // A previously rejected applicant, or an approved one whose invite no
    // longer exists, is allowed to reapply — reactivate the existing record
    // instead of inserting a second one, which the unique email index would
    // reject anyway.
    if (existingSignup?.status === "rejected" || existingSignup?.status === "approved") {
      let result;
      try {
        result = await WaitlistSignup.updateOne(
          { email: input.email, status: existingSignup.status },
          {
            $set: {
              name: input.name,
              status: "pending",
              respondedAt: null,
              respondedBy: null,
              createdAt: new Date(),
            },
          },
        ).exec();
      } catch (error) {
        console.error("[waitlist] reapply update failed", error);
        return fail("We couldn’t join you to the waitlist right now. Please try again.");
      }

      if (result.matchedCount === 0) {
        // Someone else already reactivated, re-approved, or otherwise
        // changed this record between our read and this write.
        return okVoid("Your access request is already pending.");
      }

      await notifyWaitlistSignup(input.name, input.email);

      return okVoid(JOINED_MESSAGE);
    }

    try {
      await WaitlistSignup.create({ name: input.name, email: input.email });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return okVoid("Your access request is already pending.");
      }
      console.error("[waitlist] signup creation failed", error);
      return fail("We couldn’t join you to the waitlist right now. Please try again.");
    }

    await notifyWaitlistSignup(input.name, input.email);

    return okVoid(JOINED_MESSAGE);
  } catch (error) {
    return toActionError(error);
  }
}
