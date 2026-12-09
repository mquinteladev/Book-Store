/**
 * End-to-end tests only (`ng serve -c e2e`). Each worktree runs its own E2E stack on shifted ports
 * (web 4201 + offset, API 5081 + offset), so the API address is derived from the page's own port:
 * a build-time constant could not follow the offset.
 */
const apiPortDistance = 5081 - 4201;

export const environment = {
  apiBaseUrl: `http://localhost:${Number(location.port) + apiPortDistance}`,
};
