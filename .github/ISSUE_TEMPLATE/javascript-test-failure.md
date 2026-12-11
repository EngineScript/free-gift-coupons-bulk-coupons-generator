---
name: "JavaScript Test Failure"
about: "Automated issue created when the JavaScript tests fail"
title: "JavaScript Test Failure - {{ env.FAILURE_STAGE }}"
labels: bug, testing, javascript, automated
assignees: []
---

## JavaScript Test Failure

The JavaScript test job failed. A setup or installation failure does not mean the script is broken.

**Failure stage:** `{{ env.FAILURE_STAGE }}`

### Details

- **Node.js Version:** {{ env.NODE_VERSION }}
- **Test Date:** {{ date | date('YYYY-MM-DD HH:mm:ss') }}
- **Workflow Run:** [View detailed logs]({{ env.WORKFLOW_URL }})
- **Run ID:** {{ env.RUN_ID }}

### What the job runs

`npm test` runs `tests/js/*.test.mjs` with the Node.js test runner. The tests load the real `assets/js/admin.js` in jsdom, against markup and settings that `tests/js/render-admin-page.php` renders from the plugin's PHP classes.

`npm run test:coverage` then runs the same tests with coverage of `assets/js/admin.js`. It fails when line, branch, or function coverage is below the minimums in its `package.json` script, and the job keeps its `coverage/lcov.info` report as the `coverage-javascript` artifact for the Coverage Upload job.

### Next Steps

1. Find the failed stage above and read that step's log.
2. If a test failed, check whether the script, the page markup, or the script settings changed.
3. If the stage is `run_javascript_coverage` and every test passed, coverage fell below a minimum; the log names it. Add tests for the new or changed code, and run `npm run test:coverage` locally to check.
4. Fix the code or the test, then re-run the workflow.

This issue was automatically created by the CI/CD pipeline.
