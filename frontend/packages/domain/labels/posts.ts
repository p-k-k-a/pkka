import { PostAudience } from "@pkka/api";
import { VISIBLE_TO_EVERYONE, VISIBLE_TO_VERIFIED_ALUMNI } from "./common";

const POST_AUDIENCE_LABELS: Record<PostAudience, string> = {
  PUBLIC: VISIBLE_TO_EVERYONE,
  ALUMNI: VISIBLE_TO_VERIFIED_ALUMNI,
};

export const POST_AUDIENCE_OPTIONS = Object.values(PostAudience).map((value) => ({
  value,
  label: POST_AUDIENCE_LABELS[value],
}));
