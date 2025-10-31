import {
  interviewExperiences as mockExperiences,
  users as mockUsers,
  questions as mockQuestions,
  answers as mockAnswers,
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

  const role = (raw.role ?? raw.userRole ?? raw.type ?? "")
    .toString()
    .toLowerCase();
  const email = raw.email ?? raw.mail ?? null;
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
    role,
    email,
    department,
    initials: initials || (safeName ? safeName.charAt(0).toUpperCase() : "?"),
  };
};

const resolveUserFromFallback = (userId) => {
  if (!userId) return null;
  const fallbackUser = mockUsersMap.get(String(userId));
  return fallbackUser ? normalizePerson(fallbackUser) : null;
};

const normalizeExperience = (raw = {}, source = "api") => {
  if (!raw) return null;

  const id = raw.id ?? raw.experienceId ?? raw.uuid ?? raw._id ?? null;
  const createdAt = raw.createdAt ?? raw.created_at ?? raw.createdOn ?? null;

  const authorRaw =
    raw.student ??
    raw.createdBy ??
    raw.owner ??
    raw.user ??
    (raw.studentId && resolveUserFromFallback(raw.studentId)) ??
    (raw.userId && resolveUserFromFallback(raw.userId));

  return {
    id,
    companyName: raw.companyName ?? raw.company ?? "Unknown Company",
    roleApplied: raw.roleApplied ?? raw.role ?? raw.position ?? "",
    experience: raw.experience ?? raw.description ?? "",
    tips: raw.tips ?? raw.advice ?? "",
    createdAt,
    student: authorRaw ? normalizePerson(authorRaw) : null,
    source,
  };
};

const normalizeQuestion = (raw = {}, source = "api") => {
  if (!raw) return null;

  const id = raw.id ?? raw.questionId ?? raw.uuid ?? raw._id ?? null;
  const askedByRaw =
    raw.askedBy ??
    raw.user ??
    raw.author ??
    (raw.asked_by && resolveUserFromFallback(raw.asked_by)) ??
    (raw.askedById && resolveUserFromFallback(raw.askedById));

  return {
    id,
    interviewExperienceId: raw.interviewExperienceId ?? raw.experienceId ?? raw.parentId ?? null,
    title: raw.title ?? raw.subject ?? "",
    description: raw.description ?? raw.body ?? "",
    createdAt: raw.createdAt ?? raw.created_at ?? raw.createdOn ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? raw.updatedOn ?? null,
    askedBy: askedByRaw ? normalizePerson(askedByRaw) : null,
    source,
  };
};

const normalizeAnswer = (raw = {}, source = "api") => {
  if (!raw) return null;

  const id = raw.id ?? raw.answerId ?? raw.uuid ?? raw._id ?? null;
  const answeredByRaw =
    raw.answeredBy ??
    raw.user ??
    raw.author ??
    (raw.answered_by && resolveUserFromFallback(raw.answered_by)) ??
    (raw.answeredById && resolveUserFromFallback(raw.answeredById));

  return {
    id,
    questionId: raw.questionId ?? raw.parentId ?? raw.forQuestionId ?? null,
    answer: raw.answer ?? raw.body ?? "",
    createdAt: raw.createdAt ?? raw.created_at ?? raw.createdOn ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? raw.updatedOn ?? null,
    answeredBy: answeredByRaw ? normalizePerson(answeredByRaw) : null,
    source,
  };
};

class InterviewExperiences {
  interviewExperience_url;

  constructor() {
    this.interviewExperience_url =
      process.env.NEXT_PUBLIC_BACKEND_URL + "/api/v1/interview-experiences";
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

  async getCount() {
    try {
      const response = await fetch(
        `${this.interviewExperience_url}/count-interview-experiences`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch experiences count");
      }

      const res = await response.json();
      const data = res.data ?? res;

      return data.experiencesCount ?? data.count ?? 0;
    } catch (error) {
      return mockExperiences.length;
    }
  }

  async listExperiences(params = {}) {
    try {
      const response = await fetch(
        `${this.interviewExperience_url}${this.buildQuery(params)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch interview experiences");
      }

      const payload = await response.json();
      const data = payload.data ?? payload;
      const list = Array.isArray(data.experiences)
        ? data.experiences
        : Array.isArray(data.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];

      return list.map((item) => normalizeExperience(item, "api"));
    } catch (error) {
      return mockExperiences.map((item) => normalizeExperience(item, "mock"));
    }
  }

  async getExperience(id) {
    if (!id) {
      throw new Error("Experience id is required");
    }

    try {
      const response = await fetch(
        `${this.interviewExperience_url}/${id}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch interview experience");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.experience ?? payload;

      return normalizeExperience(data, "api");
    } catch (error) {
      const fallback = mockExperiences.find(
        (experience) => String(experience.id) === String(id)
      );
      if (!fallback) {
        throw new Error(error.message ?? "Experience not found");
      }

      return normalizeExperience(fallback, "mock");
    }
  }

  async getDiscussion(experienceId) {
    if (!experienceId) {
      throw new Error("Experience id is required to fetch discussion");
    }

    try {
      const response = await fetch(
        `${this.interviewExperience_url}/${experienceId}/discussion`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch interview discussion");
      }

      const payload = await response.json();
      const data = payload.data ?? payload;
      const questions = Array.isArray(data.questions)
        ? data.questions.map((item) => normalizeQuestion(item, "api"))
        : [];
      const answers = Array.isArray(data.answers)
        ? data.answers.map((item) => normalizeAnswer(item, "api"))
        : [];

      const answersByQuestion = answers.reduce((acc, answer) => {
        if (answer?.questionId) {
          acc[answer.questionId] = answer;
        }
        return acc;
      }, {});

      return { questions, answersByQuestion };
    } catch (error) {
      const questions = mockQuestions
        .filter(
          (question) =>
            String(question.interviewExperienceId) === String(experienceId)
        )
        .map((question) => normalizeQuestion(question, "mock"));

      const answers = mockAnswers
        .filter((answer) =>
          questions.some(
            (question) => String(question.id) === String(answer.question_id)
          )
        )
        .map((answer) =>
          normalizeAnswer(
            {
              ...answer,
              questionId: answer.question_id,
            },
            "mock"
          )
        );

      const answersByQuestion = answers.reduce((acc, answer) => {
        if (answer?.questionId) {
          acc[answer.questionId] = answer;
        }
        return acc;
      }, {});

      return { questions, answersByQuestion };
    }
  }

  async createInterviewExperience({
    companyName,
    roleApplied,
    experience,
    tips,
  }) {
    try {
      const response = await fetch(
        `${this.interviewExperience_url}/create-interview-experience`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            companyName,
            roleApplied,
            experience,
            tips,
          }),
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Interview experience cannot be created");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.experience ?? payload;

      return normalizeExperience(data, "api");
    } catch (error) {
      const fallbackId = mockExperiences.length + 1;
      return normalizeExperience(
        {
          id: fallbackId,
          companyName,
          roleApplied,
          experience,
          tips,
          createdAt: new Date().toISOString(),
        },
        "mock"
      );
    }
  }

  async createQuestion(experienceId, { title, description }) {
    if (!experienceId) {
      throw new Error("Experience id is required");
    }

    try {
      const response = await fetch(
        `${this.interviewExperience_url}/${experienceId}/questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title, description }),
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to create question");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.question ?? payload;

      return normalizeQuestion(data, "api");
    } catch (error) {
      const fallbackId = mockQuestions.length + 1;
      return normalizeQuestion(
        {
          id: fallbackId,
          interviewExperienceId: experienceId,
          title,
          description,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        "mock"
      );
    }
  }

  async answerQuestion(experienceId, questionId, { answer }) {
    if (!experienceId) {
      throw new Error("Experience id is required");
    }
    if (!questionId) {
      throw new Error("Question id is required");
    }

    try {
      const response = await fetch(
        `${this.interviewExperience_url}/${experienceId}/questions/${questionId}/answer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ answer }),
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to submit answer");
      }

      const payload = await response.json();
      const data = payload.data ?? payload.answer ?? payload;

      return normalizeAnswer(data, "api");
    } catch (error) {
      const fallbackId = mockAnswers.length + 1;
      return normalizeAnswer(
        {
          id: fallbackId,
          questionId,
          answer,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        "mock"
      );
    }
  }
}

const interviewExperiences = new InterviewExperiences();

export default interviewExperiences;
