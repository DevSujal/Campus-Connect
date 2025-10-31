import {
  complaints as mockComplaints,
  users as mockUsers,
} from "../data/mockData";

const mockUsersMap = new Map(
  mockUsers.map((user) => [String(user.id ?? user.userId), user])
);

const normalizePerson = (raw = {}) => {
  if (!raw) {
    return null;
  }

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

const resolveUserFromFallback = (userId) => {
  if (!userId) return null;
  const fallbackUser = mockUsersMap.get(String(userId));
  return fallbackUser ? normalizePerson(fallbackUser) : null;
};

const normalizeComplaint = (raw = {}, source = "api") => {
  if (!raw) {
    return null;
  }

  const id = raw.id ?? raw.complaintId ?? raw.uuid ?? raw._id ?? null;
  const statusRaw = raw.status ?? raw.currentStatus ?? raw.state ?? "PENDING";
  const status = statusRaw.toString().toUpperCase().replace(/\s+/g, "");

  const anonymous = raw.anonymous ?? raw.isAnonymous ?? false;
  const createdAt = raw.createdAt ?? raw.created_at ?? raw.createdOn ?? null;
  const updatedAt = raw.updatedAt ?? raw.updated_at ?? raw.updatedOn ?? createdAt;

  const studentRaw =
    raw.student ??
    raw.createdBy ??
    raw.studentDetails ??
    (raw.studentId && resolveUserFromFallback(raw.studentId)) ??
    (raw.createdById && resolveUserFromFallback(raw.createdById));
  const assignedRaw =
    raw.assignedStaff ??
    raw.assignedTo ??
    raw.assignee ??
    raw.assignedToDetails ??
    (raw.assignedToId && resolveUserFromFallback(raw.assignedToId));

  return {
    id,
    title: raw.title ?? raw.subject ?? "Untitled Complaint",
    description: raw.description ?? raw.body ?? "",
    status,
    anonymous,
    createdAt,
    updatedAt,
    student: studentRaw ? normalizePerson(studentRaw) : null,
    assignedStaff: assignedRaw ? normalizePerson(assignedRaw) : null,
    source,
  };
};

const applyMockFilters = (collection = [], { status, assignedToId } = {}) => {
  let filtered = [...collection];
  if (status) {
    const normalizedStatus = status.toString().toUpperCase();
    filtered = filtered.filter(
      (item) => (item.status ?? "").toUpperCase() === normalizedStatus
    );
  }
  if (assignedToId) {
    filtered = filtered.filter((item) => item.assignedTo === Number(assignedToId));
  }
  return filtered;
};

class Complaints {
  complaints_url;

  constructor() {
    this.complaints_url =
      process.env.NEXT_PUBLIC_BACKEND_URL + "/api/v1/complaints";
  }

  buildQuery(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      searchParams.append(key, value);
    });
    const query = searchParams.toString();
    return query ? `?${query}` : "";
  }

  async getResolvedCount() {
    try {
      const response = await fetch(
        `${this.complaints_url}/count-resolved-complaints`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch resolved complaints count");
      }

      const res = await response.json();
      const data = res.data ?? res;

      return data.complaintsCount ?? data.count ?? 0;
    } catch (error) {
      const fallbackCount = mockComplaints.filter(
        (item) => (item.status ?? "").toUpperCase() === "RESOLVED"
      ).length;
      return fallbackCount;
    }
  }

  async getCount() {
    try {
      const response = await fetch(`${this.complaints_url}/count-complaints`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to fetch complaints count");
      }

      const res = await response.json();
      const data = res.data ?? res;
      return data.complaintsCount ?? data.count ?? 0;
    } catch (error) {
      return mockComplaints.length;
    }
  }

  async listComplaints(params = {}) {
    try {
      const response = await fetch(
        `${this.complaints_url}${this.buildQuery(params)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch complaints");
      }

      const payload = await response.json();
      const data = payload.data ?? payload;
      const list = Array.isArray(data.complaints)
        ? data.complaints
        : Array.isArray(data.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];

      return list.map((item) => normalizeComplaint(item, "api"));
    } catch (error) {
      const filtered = applyMockFilters(mockComplaints, params);
      return filtered.map((item) => normalizeComplaint(item, "mock"));
    }
  }

  async getComplaint(id) {
    if (!id) {
      throw new Error("Complaint id is required");
    }

    try {
      const response = await fetch(
        `${this.complaints_url}/get-complaint/${id}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Cannot get complaint");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.complaint ?? payload;

      return normalizeComplaint(data, "api");
    } catch (error) {
      const fallback = mockComplaints.find(
        (complaint) => String(complaint.id) === String(id)
      );

      if (!fallback) {
        throw new Error(error.message ?? "Complaint not found");
      }

      return normalizeComplaint(fallback, "mock");
    }
  }

  async createComplaint({ title, description, isAnonymous }) {
    try {
      const response = await fetch(`${this.complaints_url}/create-complaint`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          description,
          isAnonymous,
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Complaint cannot be created");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.complaint ?? payload;

      return normalizeComplaint(data, "api");
    } catch (error) {
      const fallbackId = mockComplaints.length + 1;
      const mockEntry = normalizeComplaint(
        {
          id: fallbackId,
          title,
          description,
          status: "PENDING",
          isAnonymous,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        "mock"
      );

      return mockEntry;
    }
  }

  async updateStatus(complaintId, status) {
    if (!complaintId) {
      throw new Error("Complaint id is required");
    }

    const normalizedStatus = status.toString().toUpperCase();

    try {
      const response = await fetch(
        `${this.complaints_url}/${complaintId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: normalizedStatus }),
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to update complaint status");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.complaint ?? payload;
      return normalizeComplaint(data, "api");
    } catch (error) {
      const fallback = mockComplaints.find(
        (item) => String(item.id) === String(complaintId)
      );
      if (!fallback) {
        throw new Error(error.message ?? "Unable to update complaint status");
      }

      return normalizeComplaint(
        {
          ...fallback,
          status: normalizedStatus,
          updatedAt: new Date().toISOString(),
        },
        "mock"
      );
    }
  }

  async assignStaff(complaintId, staffId) {
    if (!complaintId) {
      throw new Error("Complaint id is required");
    }
    if (!staffId) {
      throw new Error("Staff id is required");
    }

    try {
      const response = await fetch(
        `${this.complaints_url}/${complaintId}/assign`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ staffId }),
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to assign staff to complaint");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.complaint ?? payload;
      return normalizeComplaint(data, "api");
    } catch (error) {
      const fallback = mockComplaints.find(
        (item) => String(item.id) === String(complaintId)
      );
      if (!fallback) {
        throw new Error(error.message ?? "Unable to assign staff");
      }

      const staffDetails = resolveUserFromFallback(staffId);

      return normalizeComplaint(
        {
          ...fallback,
          assignedTo: Number(staffId),
          assignedStaff: staffDetails,
          updatedAt: new Date().toISOString(),
        },
        "mock"
      );
    }
  }
}

const complaints = new Complaints();

export default complaints;
