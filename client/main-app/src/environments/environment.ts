// Development: requests go to /api on the dev server, and proxy.conf.json
// forwards them to the Spring Boot server on http://localhost:8080.
export const environment = {
  apiUrl: '/api',
};
