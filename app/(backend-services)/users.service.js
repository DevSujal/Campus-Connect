import { users as mockUsers } from "../data/mockData";

const mockUsersMap = new Map(
  mockUsers.map((user) => [String(user.id ?? user.userId), user])
);

const normalizePerson = (raw = {}, source = "api") => {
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
    source,
  };
};

class UsersService {
  users_url;

  constructor() {
    this.users_url = process.env.NEXT_PUBLIC_BACKEND_URL + "/api/v1/users";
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

  async listUsers(params = {}) {
    try {
      const response = await fetch(
        `${this.users_url}${this.buildQuery(params)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch users");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.users ?? payload;

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.items)
        ? data.items
        : [];

      return list.map((user) => normalizePerson(user, "api"));
    } catch (error) {
      let filtered = [...mockUsers];
      if (params.role) {
        const desiredRole = params.role.toString().toLowerCase();
        filtered = filtered.filter(
          (user) => (user.role ?? "").toLowerCase() === desiredRole
        );
      }

      return filtered.map((user) => normalizePerson(user, "mock"));
    }
  }

  async listStaff() {
    return this.listUsers({ role: "staff" });
  }

  async listAdmins() {
    return this.listUsers({ role: "admin" });
  }

  async getUserById(userId) {
    if (!userId) {
      throw new Error("User id is required");
    }

    try {
      const response = await fetch(`${this.users_url}/get-user-details/${userId}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("User not found");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.user ?? payload;
      return normalizePerson(data, "api");
    } catch (error) {
      const fallback = mockUsersMap.get(String(userId));
      if (!fallback) {
        throw new Error(error.message ?? "User not found");
      }
      return normalizePerson(fallback, "mock");
    }
  }

  async promoteToAdmin(userId) {
    if (!userId) {
      throw new Error("User id is required to promote");
    }

    try {
      const response = await fetch(`${this.users_url}/${userId}/role`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ role: "admin" }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to promote user to admin");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.user ?? payload;
      return normalizePerson(data, "api");
    } catch (error) {
      const fallback = mockUsersMap.get(String(userId));
      if (!fallback) {
        throw new Error(error.message ?? "Unable to promote user");
      }

      return normalizePerson(
        {
          ...fallback,
          role: "admin",
        },
        "mock"
      );
    }
  }
}

const usersService = new UsersService();

export default usersService;
