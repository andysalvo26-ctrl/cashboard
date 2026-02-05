#!/usr/bin/env node

/**
 * Robot Report Generator - Proof-Based
 * Reads robot-run-latest.json and generates a markdown report
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const REPORTS_DIR = join(process.cwd(), 'reports');
const LATEST_DATA_PATH = join(REPORTS_DIR, 'robot-run-latest.json');

// Ensure reports directory exists
mkdirSync(REPORTS_DIR, { recursive: true });

function generateReport(data) {
  const timestamp = new Date().toISOString();
  
  // Count pass/fail steps
  const passedSteps = data.steps.filter(s => s.ok).length;
  const failedSteps = data.steps.filter(s => !s.ok).length;
  const totalSteps = data.steps.length;
  
  // Get failing routes
  const failingRoutes = data.network
    .filter(n => n.status && n.status >= 400)
    .map(n => `${n.method} ${n.url} (${n.status})`);
  
  // Get top 5 failures/friction points for Next Blitz
  const failures = data.steps
    .filter(s => !s.ok)
    .slice(0, 5)
    .map(s => s.name);
  
  const report = `# Robot Run Report

**Generated:** ${timestamp}
**Run ID:** ${data.runId}
**Started:** ${new Date(data.startedAt).toLocaleString()}

---

## 1. Assertions Summary

**Total Steps:** ${totalSteps}
**✅ Passed:** ${passedSteps}
**❌ Failed:** ${failedSteps}

### Step Results:

${data.steps.map((step, idx) => {
  const icon = step.ok ? '✅' : '❌';
  return `${icon} **${step.name}**\n   ${step.details}`;
}).join('\n\n')}

---

## 2. Environment

- **Base URL:** ${data.baseURL}
- **Presets Tried:** ${data.presetsTried.join(', ') || 'None'}
- **Network Requests:** ${data.network.length}

---

## 3. Transcript

${data.transcript.length > 0 
  ? data.transcript.map((entry, idx) => {
      const time = new Date(entry.timestamp).toLocaleTimeString();
      return `### Turn ${idx + 1} (${time})

**${entry.role.toUpperCase()}:** ${entry.text}
`;
    }).join('\n')
  : '**⚠️ No transcript captured.**'}

---

## 4. Page Creation Proof

${data.createdPage
  ? `- **Status:** ✅ Page Created
- **ID:** ${data.createdPage.id || 'N/A'}
- **Title:** ${data.createdPage.title || 'N/A'}
- **Body Length:** ${data.createdPage.bodyLen || 0} characters
- **Body Preview:** ${(data.createdPage.bodyText || '').substring(0, 500)}${(data.createdPage.bodyText || '').length > 500 ? '...' : ''}`
  : '**⚠️ No page was created during this run.**\n\nThis is expected if the page creation flow requires manual thread selection, preview generation, and commit steps that are not yet automated.'}

---

## 5. Attachment Proof

${data.attachmentCheck
  ? `- **Status:** ${data.attachmentCheck.ok ? '✅ Verified' : '❌ Failed'}
- **Snippet Used:** "${data.attachmentCheck.snippet || 'N/A'}"
- **Response Contains Snippet:** ${data.attachmentCheck.responseContainsSnippet ? '✅ Yes' : '❌ No'}

${data.attachmentCheck.ok 
  ? '**Proof:** Assistant response contains words from the attached page snippet, confirming page context was used.'
  : '**Proof Missing:** Assistant response does not contain words from the attached page snippet, or attachment flow did not complete.'}`
  : '**⚠️ Attachment check not performed.**\n\nThis is expected if no page was created in step 4.'}

---

## 6. Clear Conversation Behavior

${data.clearBehavior
  ? `- **Messages Cleared:** ${data.clearBehavior.messagesCleared ? '✅ Yes' : '❌ No'}
- **Pages Still Attached After Clear:** ${data.clearBehavior.pagesStillAttached ? '✅ Yes' : '❌ No'}
- **Notes:** ${data.clearBehavior.notes}`
  : '**⚠️ Clear conversation behavior not observed.**'}

---

## 7. Network Summary

**Total API Calls:** ${data.network.length}

### Routes Called:
${[...new Set(data.network.map(n => {
  const match = n.url.match(/\/api\/([^?]+)/);
  return match ? match[1] : 'unknown';
}))].map(route => `- \`${route}\``).join('\n')}

### Status Codes:
${Object.entries(
  data.network.reduce((acc, log) => {
    const status = log.status || 'unknown';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {})
).map(([status, count]) => `- ${status}: ${count}`).join('\n')}

${failingRoutes.length > 0 
  ? `### ⚠️ Failing Routes:\n${failingRoutes.map(r => `- ${r}`).join('\n')}`
  : ''}

---

## 8. Next Blitz (Top 5)

Based on **observed failures** only:

${failures.length > 0
  ? failures.map((failure, idx) => {
      const step = data.steps.find(s => s.name === failure);
      return `${idx + 1}. **Fix: ${failure}**\n   ${step ? step.details : 'Step details not available'}`;
    }).join('\n\n')
  : '✅ No failures observed. All steps passed.'}

${failures.length < 5 && data.createdPage === null
  ? `\n${failures.length + 1}. **Automate page creation flow:**\n   Currently requires manual interaction. Add testids and assertions to complete the full create → preview → commit flow.`
  : ''}

---

## 9. Screenshots

${data.screenshots && data.screenshots.length > 0
  ? data.screenshots.map(path => `- \`${path}\``).join('\n')
  : 'No screenshots captured.'}

---

**End of Report**

**Key Principle:** This report is proof-based. If a step shows ❌, the evidence is in the details. If page creation shows "not created", that's the truth—no assumptions made.
`;

  return report;
}

function main() {
  const dataPath = process.env.ROBOT_DATA_PATH || LATEST_DATA_PATH;

  if (!existsSync(dataPath)) {
    console.error(`[REPORT] ❌ Truth artifact not found: ${dataPath}`);
    console.error('[REPORT] Run the robot test first: npm run robot:run');
    process.exit(1);
  }

  console.log(`[REPORT] Reading truth artifact from: ${dataPath}`);

  try {
    const data = JSON.parse(readFileSync(dataPath, 'utf-8'));
    
    // Validate structure
    if (!data.steps || !Array.isArray(data.steps)) {
      console.error('[REPORT] ❌ Invalid truth artifact: missing steps array');
      process.exit(1);
    }
    
    const report = generateReport(data);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = join(REPORTS_DIR, `robot-run-${timestamp}.md`);
    writeFileSync(reportPath, report);

    console.log(`[REPORT] ✅ Report generated: ${reportPath}`);
    console.log(`\n${report}`);
  } catch (error) {
    console.error('[REPORT] ❌ Error generating report:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

main();
