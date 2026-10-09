const { execSync } = require('child_process');
const fs = require('fs');

try {
  // Get git diff of ModuleHub.jsx
  const diff = execSync('git diff react-app/src/pages/Dashboard/ModuleHub.jsx', { cwd: '..' }).toString();
  fs.writeFileSync('git_diff_result.txt', diff);
  console.log('Success: Git diff written to git_diff_result.txt');
} catch (error) {
  fs.writeFileSync('git_diff_error.txt', error.toString() + '\n' + (error.stderr ? error.stderr.toString() : ''));
  console.log('Error executing git diff:', error.message);
}
