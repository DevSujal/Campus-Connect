import { feedbacks as mockFeedbacks, users as mockUsers } from "../data/mockData";

const mockUsersMap = new Map(
  mockUsers.map((user) => [String(user.id ?? user.userId), user])
);

const normalizePerson = (raw = {}) => {
  if (!raw) return null;

  const id = raw.id ?? raw.userId ?? raw.uid ?? raw._id ?? null;
  const firstName = raw.firstName ?? raw.firstname ?? "";
  const lastName = raw.lastName ?? raw.lastname ?? "";
  const derivedName = [firstName, lastName].filter(Boolean).join(" ");
  const name = raw.name ?? raw.fullName ?? raw.displayName ?? derivedName;
  const safeName = name && name.trim().length > 0 ? name : "Unknown";

  const email = raw.email ?? raw.mail ?? null;
  const role = (raw.role ?? raw.userRole ?? raw.type ?? "")
    .toString()
    .toLowerCase();
  const department =
    raw.department?.name ??
    raw.departmentName ??
    raw.department ??
    raw.office ??
    null;

  const initials = safeName
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return {
    id,
    name: safeName,
    email,
    role,
    department,
    initials: initials || (safeName ? safeName.charAt(0).toUpperCase() : "?"),
  };
};

const normalizeFeedback = (raw = {}, source = "api") => {
  if (!raw) return null;

  const id = raw.id ?? raw.feedbackId ?? raw.uuid ?? raw._id ?? null;
  const userRaw =
    raw.user ??
    raw.givenBy ??
    raw.author ??
    (raw.userId && mockUsersMap.get(String(raw.userId)));

  return {
    id,
    complaintId:
      raw.complaintId ?? raw.ticketId ?? raw.parentId ?? raw.complaint_id ?? null,
    message: raw.message ?? raw.body ?? "",
    createdAt: raw.createdAt ?? raw.created_at ?? raw.createdOn ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? raw.updatedOn ?? null,
    anonymous: raw.anonymous ?? raw.isAnonymous ?? false,
    user: userRaw ? normalizePerson(userRaw) : null,
    source,
  };
};

class Feedback {
  feedback_url;

  constructor() {
    this.feedback_url =
      process.env.NEXT_PUBLIC_BACKEND_URL + "/api/v1/feedbacks";
  }

  async getFeedbackOfComplaint(complaintId) {
    if (!complaintId) {
      throw new Error("Complaint id is required to fetch feedback");
    }

    try {
      const response = await fetch(
        `${this.feedback_url}/get-complaint-feedbacks/${complaintId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Feedback not found");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.feedbacks ?? payload;

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.items)
        ? data.items
        : [];

      return list.map((item) => normalizeFeedback(item, "api"));
    } catch (error) {
      const fallback = mockFeedbacks
        .filter(
          (feedback) => String(feedback.complaintId) === String(complaintId)
        )
        .map((item) =>
          normalizeFeedback(
            {
              ...item,
              user: mockUsersMap.get(String(item.staffId)) ?? null,
            },
            "mock"
          )
        );

      return fallback;
    }
  }

  async createFeedback({ complaintId, message, isAnonymous, userId }) {
    if (!complaintId) {
      throw new Error("Complaint id is required to create feedback");
    }

    try {
      const response = await fetch(`${this.feedback_url}/create-feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          complaintId,
          message,
          isAnonymous,
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Feedback cannot be created");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.feedback ?? payload;

      return normalizeFeedback(data, "api");
    } catch (error) {
      const fallbackId = mockFeedbacks.length + 1;
      return normalizeFeedback(
        {
          id: fallbackId,
          complaintId,
          message,
          anonymous: isAnonymous,
          createdAt: new Date().toISOString(),
          userId,
        },
        "mock"
      );
    }
  }
}

const feedback = new Feedback();

export default feedback;
