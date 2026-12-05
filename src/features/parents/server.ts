import "server-only";

/** Server-only API of the parents feature. */
export {
  addChild,
  getMyChildren,
  getMyParentSettings,
  removeChild,
  updateChild,
  updateMyCity,
} from "./services/parents.service";
export * as parentsRepository from "./repositories/parents.repository";
