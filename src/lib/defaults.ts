import type {
  EducationItem,
  InternshipDetail,
  StudentPreferences,
  StudentProfile,
} from "../types";

export function createDefaultPreferences(): StudentPreferences {
  return {
    preferred_work_modes: [],
    preferred_locations: [],
    willing_to_relocate: false,
    available_hours_per_week: null,
    preferred_duration_months: null,
    minimum_stipend: null,
    stipend_currency: "USD",
    stipend_period: "monthly",
    unpaid_acceptable: null,
  };
}

export function createEmptyEducation(): EducationItem {
  return {
    level: "",
    degree: "",
    discipline: "",
    institution: "",
    enrolment_status: "",
    current_year: null,
    current_semester: null,
    graduation_date: null,
    cgpa: null,
    cgpa_scale: null,
  };
}

export function createEmptyProfile(): StudentProfile {
  return {
    id: "student_1",
    education: [],
    skills: [],
    projects: [],
    experience: [],
    certifications: [],
    coursework: [],
    preferences: createDefaultPreferences(),
    raw_text: "",
  };
}

export function createEmptyInternship(id = "intern_draft"): InternshipDetail {
  return {
    id,
    userEditedFields: [],
    title: "",
    company: "",
    description: "",
    domain: "",
    responsibilities: [],
    work_mode: "any",
    location: "",
    duration_months: null,
    start_date: null,
    end_date: null,
    weekly_hours: null,
    stipend_amount: null,
    stipend_currency: "USD",
    stipend_period: "monthly",
    stipend_disclosed: true,
    is_unpaid: false,
    application_deadline: null,
    eligibility_conditions: [],
    required_skills: [],
    preferred_skills: [],
    tools_and_tech: [],
    has_contradictions: false,
    contradiction_details: [],
  };
}
