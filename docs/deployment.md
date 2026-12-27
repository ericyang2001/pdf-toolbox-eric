# Deployment control
Repository: ericyang2001/pdf-toolbox-eric. Default main is initial baseline. Development only in develop/v1-foundation. No Pages, workflow execution, release, merge, credentials, paid service or external backend is authorized at this stage.
Production candidate: npm ci --ignore-scripts --omit=optional; npm test; npm run build. Only dist is a publishable static artifact. All paths are relative to the site root. The build does not deploy. F7 approves exact artifact, F8 requires explicit operator approval for Pages deployment.
No Actions workflow is installed, so a branch commit cannot trigger a project workflow. No project code is pushed to main.
