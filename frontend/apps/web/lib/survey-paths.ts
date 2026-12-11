import { ADMIN_SURVEYS_PATH } from "@/lib/admin-paths";

export const SURVEYS_PATH = "/dashboard/surveys";

export function surveyHref(id: string) {
  return `${SURVEYS_PATH}/${id}`;
}

export function adminSurveyHref(id: string) {
  return `${ADMIN_SURVEYS_PATH}/${id}`;
}

export function adminSurveyEditHref(id: string) {
  return `${ADMIN_SURVEYS_PATH}/${id}/edit`;
}
