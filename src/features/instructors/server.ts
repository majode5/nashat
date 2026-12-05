import "server-only";

/** Server-only API of the instructors feature. */
export { getInstructorContactOptions, getPublicInstructor } from "./services/instructor-profiles.service";
export {
  findInstructorContactOptions,
  findPublicInstructorBySlug,
} from "./repositories/instructor-profiles.repository";
